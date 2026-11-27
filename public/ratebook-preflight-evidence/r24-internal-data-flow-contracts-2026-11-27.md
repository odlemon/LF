# R24: Internal data-flow contracts and read-only vendor adapters

Date: 27 Nov 2026. Tracker item **R24**: "Define and contract-test the three internal data flows: (a) agreed terms/team from pricing into Ratebook/billing load, (b) structured guideline terms and AI policy back into pricing, and (c) verified billing outcomes into analytics/discount tiers. Specify IDs, ownership, versioning, permission, freshness, idempotency/replay, failure handling and monitoring. Also define read-only vendor adapters; no write-back until separately approved."

Inputs: R13 (`r13-warehouse-entities-provenance-2026-11-27.md`) for tenant, source identity, time and provenance rules; R38 (`r38-crosswalk-2026-11-27.md`), which maps R24 (a, b) to DW08 and R24 (c) to DW09 and Gate G5. Code was read in `lysp-backend` at the date above.

## Summary

| Flow | Producer → consumer | Status today | Contract | Contract tests |
|---|---|---|---|---|
| (a) Agreed terms → Ratebook | negotiation `EngagementPack` → commercial-billing `RatebookService` | **Built** (human-triggered sync call). Rates only; the named team isn't carried | `engagement-pack-ratebook` v1 (REST + service signature, pinned) | `RatebookNegotiationImportContractTest` (6), `EngagementPackRatebookPayloadContractTest` (3) |
| (b) Guideline terms + AI policy → pricing | commercial-billing guideline register → pricing | **Contract defined, transport not built.** Pricing sees guidelines only as unstructured prompt text | `guideline-pricing-terms/1.0` (`GuidelinePricingTermsV1` + `GuidelinePricingTermsMapper`) | `GuidelinePricingTermsContractTest` (7), `GuidelinePricingTermsProducerContractTest` (3) |
| (c) Verified outcomes → discount tiers / analytics | commercial-billing `preflight_outcome` → discount `VolumeDiscountService`, analytics | **Producer and consumer exist; transport not built.** Spend is keyed in by hand | `verified-billing-outcome/1.0` (`VerifiedBillingOutcomeV1` + `VerifiedOutcomeSpendMapper`) | `VerifiedBillingOutcomeContractTest` (6), `PreflightOutcomeProducerContractTest` (3) |
| Vendor adapters | Clio Manage / generic REST PMS → data-room | **Read-only today** (GET only) | §5 rules | `VendorAdapterReadOnlyContractTest` (2) |

Unsafe behaviour found and fixed: the volume-discount spend ingest (`VolumeDiscountService.addSpendRecord`) had no replay protection and no currency check. A retried or double-submitted invoice was counted twice, which could cross a tier early and issue a retroactive credit. Spend in a different currency was summed into the programme total without FX. See §3.4.

## 0. Rules common to all flows

These apply to every internal flow. They follow R13 §1.

- **Tenant.** Every payload carries `firmUid`. The consumer also re-derives the firm from its own authenticated context or stored record, and refuses a mismatch. A payload firm is never trusted on its own.
- **Identity.** IDs are Lysp UIDs (`clientProfileUid`, `negotiationUid`, `engagementPackUid`, `guidelineUid`, `outcomeUid`, ...). External identifiers travel as R13's verbatim `(sourceSystem, sourceNamespace, sourceId)` triple. Native Lysp facts use `('lysp', 'LYSP', <uid>)`.
- **Versioning.** Each payload has a `contractVersion` of the form `<name>/<major>.<minor>`. Readers accept the same major and ignore unknown fields (`@JsonIgnoreProperties(ignoreUnknown = true)`). Producers may only add optional fields within a major. Removing a field, re-typing it, or changing what a value means requires a new major. Producer and consumer then run both majors until all consumers have moved.
- **Ownership.** The producer owns the facts and the payload. The consumer owns its copy and every decision made on it. A consumer never writes back to the producer's tables, and agents propose but never accept (R13 §1.6).
- **Idempotency.** Each flow names one idempotency key. A replay under the same key returns the original result and changes nothing. If a replay under the same key carries different content, it is refused with a visible error and never merged.
- **Failure.** Validation failures reject the whole payload. Partial loads are not allowed. Until an asynchronous transport exists, failures surface synchronously to the user who triggered the flow. When a transport is built, it must provide bounded retries with backoff, a dead-letter record visible in the UI (`FAILED`, with the reason and the payload digest), and manual replay.
- **Monitoring.** Each flow emits a structured log line on success, keyed by firm and idempotency key, and an audit or lifecycle row where one exists. Target metrics are listed per flow.

## 1. Flow (a): agreed terms and team from pricing into Ratebook / billing load

### 1.1 Current state (built)

| Aspect | Today (code) |
|---|---|
| Producer | `negotiation` module. `EngagementPackService.generate` snapshots the latest agreed commercial round (`NegotiationStatus.CLIENT_APPROVED`) into an `EngagementPack` (`rate_schedule_json`, currency, client, gross fees). `send` → `SENT`. Then the client portal's `acknowledge` → `ACKNOWLEDGED`. A pack can only be regenerated while it is `DRAFT`, so an acknowledged pack is immutable. |
| Consumer | `commercial-billing`. `EngagementPackRatebookController.importAcknowledged` (`POST /api/v1/ratebook/agreements/from-engagement/{negotiationUid}`) → `EngagementRateSchedule.candidates` → `RatebookService.createFromEngagement(negotiationUid, engagementPackUid, clientProfileUid, currency, gradeRateCandidates)`. |
| Trigger | Synchronous call by a firm user, from the "Create from negotiation" path in `RatebookPanel` (`negotiationUid`). There is no event or pull. `RatebookService.requireFirm` rejects the `system` principal, so it cannot run as a background job. |
| Payload | `negotiationUid`; `engagementPackUid` (= `EngagementPackResponse.id` = pack `uid`); `clientProfileUid`; `currency` (ISO 4217, upper-cased); `gradeRateCandidates: Map<GRADE, List<BigDecimal>>`. Grade is `feeEarnerLevelCode` stripped and upper-cased. Candidates are numerically distinct and ascending. `firmUid` comes from the security context. |
| What lands | A `ratebook_agreements` row: `status=PROPOSED`, `version=1`, `source=ENGAGEMENT_PACK`, `negotiation_uid`, `engagement_pack_uid`. `gradeRates` holds only the grades with a single candidate. Grades with several candidates remain in `gradeRateCandidates` for review. There is one `IMPORTED_FROM_ENGAGEMENT` lifecycle event, with `sourceReference = engagementPackUid`. |
| Not carried | The **named team** (approved timekeepers), billing references (`externalClientNumber`, `matterReference`), effective dates and `agreedGrossFees`. The pack has no timekeeper identities, so the team is entered in Ratebook (`ApprovedTimekeeper`). Agreement (`agree`) and the rate-load attestation (`activate`, by a different user) remain human steps. The flow never loads rates into a billing system. |
| Permissions | Controller: `RATEBOOK_WRITE` **and** `NEGOTIATION_READ`, and not `CLIENT_USER`, plus an explicit `isClientUser()` denial. Service: `RATEBOOK_WRITE` and not `CLIENT_USER`, plus an authenticated active firm user. The client must belong to the firm (`requireClient`), and `EngagementPackService.getForFirm` enforces negotiation access. |
| Idempotency | Key: `(firm_uid, engagement_pack_uid)` on the original version (`previous_agreement_uid IS NULL`). It is enforced by the partial unique index in CB 001 (`ON ratebook_agreements (firm_uid, engagement_pack_uid) WHERE engagement_pack_uid IS NOT NULL AND previous_agreement_uid IS NULL`) and serialised by the per-firm lock (`ensureFirmLock` + `lockFirm`) before the lookup. A replay with the same negotiation, client and currency returns the original agreement **without replacing its snapshot**. A replay under a different scope fails with `IllegalOperationException` ("already linked to a different Ratebook scope"). |
| Failure handling | Synchronous. An unacknowledged pack gives `IllegalOperationException`. An inaccessible pack gives `RecordNotFoundException`. A schedule line with a null rate, a blank grade or a negative rate, or an empty schedule, gives `InvalidRequestException` and **no draft is created**. |
| Monitoring | The lifecycle event `IMPORTED_FROM_ENGAGEMENT` (visible in agreement history), `logTransition`, and `@Auditable` on agree/activate. There is no metric. |

### 1.2 Target contract `engagement-pack-ratebook/1.0`

| Field | Type | Rule |
|---|---|---|
| `contractVersion` | string | `engagement-pack-ratebook/1.0`. It is implicit today because the REST path is the version, and becomes explicit if an event transport is added |
| `firmUid` | string(30) | From the security context; never from the request body |
| `negotiationUid` | string | Producer ID. Path variable |
| `engagementPackUid` | string | Producer ID; idempotency key with `firmUid` |
| `clientProfileUid` | string | Must belong to `firmUid` |
| `currency` | char(3) | ISO 4217 |
| `gradeRateCandidates` | map<string, list<decimal(19,4)>> | Deterministic: grade normalised; candidates distinct and ascending |
| `acknowledgedAt` / `acknowledgedBy` | timestamp / string | **Target addition**: carry the client acknowledgement into the lifecycle event as provenance |
| `team[]` | list of `{timekeeperSourceId, grade, agreedRate, effectiveFrom}` | **Target addition, gated on producer data**: only once negotiation rounds carry real timekeeper IDs. Until then the team is entered in Ratebook |

- **Ownership:** negotiation owns the pack and its acknowledgement. Ratebook owns the agreement, review, agreement decision and activation.
- **Versioning:** the REST path is v1. A breaking change would get a new path, `/from-engagement/v2/...`.
- **Freshness SLO:** on demand. Because the pack is immutable once acknowledged, there is nothing to go stale. Target: the UI flags acknowledged packs with no linked agreement older than 2 business days.
- **Replay:** safe at any time (see 1.1).
- **Failure handling (target):** unchanged synchronous refusal. There is no queue, by design: a person must review the draft anyway.
- **Monitoring (target):** a counter `ratebook.engagement_import{result=created|replayed|refused_scope|refused_invalid}`, and a "packs acknowledged but not imported" count on the Ratebook coverage view.

### 1.3 Contract tests

- `commercial-billing/.../ratebook/RatebookNegotiationImportContractTest`: payload-to-draft mapping (PROPOSED, v1, ENGAGEMENT_PACK, no team, dates or billing references); one lifecycle event citing the pack; replay is idempotent and keeps the original snapshot; replay into a different negotiation, client or currency is refused; the lookup is firm-scoped and runs after the firm lock; a foreign client or a `system` principal is refused before any write.
- `commercial-billing/.../bridge/EngagementPackRatebookPayloadContractTest`: the payload is deterministic across line order; grade normalisation and numeric de-duplication; incomplete schedules are rejected whole.

## 2. Flow (b): structured guideline terms and AI policy into pricing

### 2.1 Current state (not built)

- **Producer exists.** The Preflight guideline register (`GuidelineService`, `PreflightModels.Guideline` / `Rule`) stores versioned guidelines, `DRAFT` → `PUBLISHED` (`POST /api/v1/preflight/guidelines/{uid}/publish`, `PREFLIGHT_PUBLISH`, publisher ≠ creator). Rule kinds are `HOURLY_RATE_CAP` (`rateCap`, `currency`), `BLOCKED_TASK_CODE` (`taskCode`), `REQUIRED_MATTER_REFERENCE` and `MANUAL_REVIEW_REQUIRED`, each with a citation (`sourceDocumentReference`, `sourceClause`, page and excerpt). Ratebook already reads existence through `PublishedGuidelineLookup.exists(firmUid, clientProfileUid, date)`, but only for coverage.
- **Consumer does not read it.** Pricing (`PricingGenerationService`) mentions outside counsel guidelines only inside the generation prompt, as free text from uploaded client documents. Pricing has no structured rate caps, blocked tasks or AI-use policy.
- **AI-use policy is not captured anywhere.** There is no rule kind for it. The contract therefore defines `aiUsePolicy`, and the producer emits `NOT_STATED` rather than inferring a policy from prose.

Status: **contract defined, transport not built.**

### 2.2 Contract `guideline-pricing-terms/1.0`

Type: `com.lysp.pricing.contract.GuidelinePricingTermsV1` (pricing owns the consumer contract). Producer mapper: `com.lysp.commercialbilling.bridge.GuidelinePricingTermsMapper.toContract(firmUid, Guideline)`. It lives in commercial-billing, which already depends on pricing through negotiation, so no new module edge is added.

| Field | Type | Rule |
|---|---|---|
| `contractVersion` | string | `guideline-pricing-terms/1.0`; readers accept `1.x` |
| `firmUid` | string | Required |
| `clientProfileUid` | string | Required |
| `guidelineUid`, `guidelineVersion` | string, int ≥ 1 | Producer IDs; one payload per published version |
| `effectiveFrom`, `effectiveTo` | date, date? | Inclusive window; `to ≥ from` |
| `publishedBy`, `publishedAt` | string, instant | Required. A draft has neither and cannot cross the boundary |
| `rateCaps[]` | `{ruleUid, maxHourlyRate > 0, currency ISO, sourceReference (required), sourceClause}` | `bindingRateCap(currency)` is the lowest cap in that currency, never converted |
| `blockedTasks[]` | `{ruleUid, taskCode, sourceReference}` | Matched verbatim |
| `matterReferenceRequired` | boolean | |
| `manualReviewRuleUids[]` | string[] | |
| `aiUsePolicy` | enum `NOT_STATED, PERMITTED, PERMITTED_WITH_DISCLOSURE, REQUIRES_CLIENT_APPROVAL, PROHIBITED` | Defaults to `NOT_STATED`. Any other value requires `aiUsePolicySourceReference` |
| `aiUsePolicySourceReference` | string? | The citation for a stated policy |

- **Trigger (target):** pull. When pricing builds or re-prices a scenario for a client, it asks for the guideline version in force on the quote date through a read-only port (`GuidelinePricingTermsSource.forClient(firmUid, clientProfileUid, quoteDate)`), implemented in commercial-billing over `GuidelineService`. A pull is chosen over an event so that each quote freezes the version it used (R13 §1.3 quote-time freeze) and the producer has no fan-out state.
- **Ownership:** the guideline register owns the terms. Pricing owns how it applies them: warnings, guardrails and prompt context. Pricing never edits a guideline.
- **Permissions:** the caller needs pricing's own authority (`SCENARIO_CREATE` / `SCENARIO_UPDATE`) plus `PREFLIGHT_READ`, not `CLIENT_USER`, and a firm match against the security context.
- **Freshness SLO:** read-through at quote time, so it is as fresh as the last publish. The scenario stores `guidelineUid` and `guidelineVersion` as the frozen reference. A newer publish raises a "guideline changed since quote" flag and does not silently re-price.
- **Idempotency key:** `{firmUid}:{guidelineUid}:v{guidelineVersion}`. The mapping is deterministic, so a replay of the same key is value-identical (tested).
- **Failure handling:** if the mapper or record validation fails (unpublished guideline, uncited cap, bad currency, or an **unmapped new rule kind**), the payload is refused and pricing shows "client guideline could not be applied". Pricing does not proceed silently without constraints. If no guideline is in force, the result is an explicit empty result, which is not an error.
- **Monitoring (target):** a counter `pricing.guideline_terms{result=applied|none_in_force|refused}`, and a count of scenarios priced above a binding cap.

### 2.3 Contract tests

- `pricing/.../contract/GuidelinePricingTermsContractTest`: pins the v1 field set and version string; the idempotency key; immutable copies and currency normalisation; the binding cap is the lowest in the same currency and never converted; the inclusive window; refusal of unpublished, unscoped, unsupported-major, uncited-AI-policy and invalid-cap payloads; readers accept `1.x` with unknown fields (Jackson round trip).
- `commercial-billing/.../bridge/GuidelinePricingTermsProducerContractTest`: every rule kind maps with its citation; the mapping is deterministic; drafts, a missing `firmUid` and uncited caps are refused.

## 3. Flow (c): verified billing outcomes into analytics and discount tiers

### 3.1 Current state (producer and consumer exist; transport not built)

- **Producer.** `CheckService.recordOutcome` (`POST /api/v1/preflight/checks/{uid}/outcomes`, `PREFLIGHT_WRITE`, not `CLIENT_USER`) appends `preflight_outcome` rows (`SUBMITTED, FIRST_RESPONSE, REJECTED, ACCEPTED, REDUCED, PAYMENT_RECEIVED`) with `occurred_on`, `reduction_amount` / `payment_amount`, `source='MANUAL'`, `recorded_by` and `recorded_at`. Idempotency: `PAYMENT_RECEIVED` requires a client-supplied `idempotencyKey`, and reusing a key with a different date or amount is refused. Other types use the unique key `(invoice_uid, event_type, occurred_on, reduction_amount, payment_amount)` (CB 003). Writes are serialised by `lockInvoice`. A replay returns `created=false`. The table inherits its tenant through `preflight_invoice` (R13 gap G1).
- **Consumers.** `VolumeDiscountService.addSpendRecord` (`POST /volume-discount-programs/{uid}/spend-records`, `VOLUME_DISCOUNT_SPEND_CREATE`, class-level `ADMIN`/`SUPER_ADMIN`) takes manual spend, then `evaluateTier` (upgrade-only, with retroactive `DiscountAdjustment`, notification and credit). `SpendSource.AUTOMATED` exists but nothing produces it. Analytics (`analytics` module) does not read `preflight_outcome`. Outcome reporting today lives in commercial-billing (`PreflightReportService`, R20).
- **Gap.** No code moves an outcome into spend or analytics. Discount spend is re-keyed by hand from the invoice.

Status: **contract defined, transport not built** for the outcome-to-consumer hop. The consumer ingest now has replay protection (§3.4).

### 3.2 Contract `verified-billing-outcome/1.0`

Type: `com.lysp.discount.contract.VerifiedBillingOutcomeV1`. It uses primitive types only, so the producer adapter can live in `app`, which sees both modules, without a commercial-billing ↔ discount dependency. Consumer mapping: `VerifiedOutcomeSpendMapper.toSpendRecord(outcome, program)`.

| Field | Type | Rule |
|---|---|---|
| `contractVersion` | string | `verified-billing-outcome/1.0` |
| `firmUid`, `clientProfileUid` | string | Required. They must equal the programme's firm and client, otherwise the payload is refused |
| `outcomeUid` | string | `preflight_outcome.uid`; with `firmUid` it is the idempotency key |
| `checkUid`, `invoiceUid` | string | Producer IDs |
| `invoiceReference` | string | Verbatim (R13 §1.2); becomes `client_spend_records.invoice_reference` |
| `matterReference` | string? | |
| `type` | enum (mirrors `PreflightModels.OutcomeType` by name) | |
| `occurredOn` | date | Business date; for payments, the value date |
| `amount` | decimal? | Required and > 0 for `PAYMENT_RECEIVED` / `REDUCED`; must be null otherwise |
| `currency` | char(3) | ISO 4217 |
| `sourceSystem`, `sourceNamespace`, `sourceId` | string | R13 triple. A native outcome is `('lysp','LYSP',outcomeUid)`. A vendor-read outcome carries the e-billing or PMS ID |
| `verificationBasis` | enum `FIRM_RECORDED`, `VENDOR_READ` | "Verified" means a named firm user recorded it in Preflight, or it was read from a connected system through a read-only adapter. AI-extracted outcomes are proposals and are never sent |
| `recordedBy`, `recordedAt` | string, instant | Provenance |

Consumer rules (`VerifiedOutcomeSpendMapper`):

- Only `PAYMENT_RECEIVED` becomes spend (`SpendSource.AUTOMATED`). `ACCEPTED` is not proof of payment, and `REDUCED` / `REJECTED` are not spend. Those types go to analytics only.
- The currency must equal the programme currency. There is no FX; a mismatch is refused.
- The programme must be `ACTIVE`, otherwise the payload is refused. A payment dated outside the programme period is skipped (returns empty), not refused.

Target transport:

- **Trigger:** transactional outbox. `recordOutcome` writes an outbox row in the same transaction when `created=true`. A dispatcher delivers to the discount and analytics handlers, at least once.
- **Idempotency:** consumers key on `{firmUid}:{outcomeUid}`. **Target schema addition:** `client_spend_records.source_event_key` with `UNIQUE (program_uid, source_event_key)`. Until that column exists, the consumer's exact-replay rule (§3.4) is the protection.
- **Ownership:** Preflight owns outcomes. Discount owns spend, tiers and credits. Analytics owns its aggregates. Corrections are new outcome rows (append-only); the consumer never edits or deletes spend for them automatically.
- **Permissions:** the dispatcher runs as `system:outcome-dispatch` with a firm-scoped context. The handler re-checks the firm and client against the programme. Manual replay requires `VOLUME_DISCOUNT_SPEND_CREATE`.
- **Freshness SLO:** discount tiers within 15 minutes of the outcome being recorded; analytics within 24 hours (daily digest).
- **Failure handling:** 5 retries with exponential backoff, then a `FAILED` dead-letter row with the reason, the idempotency key and the payload digest. It is shown on the programme dashboard and can be replayed by hand. Refusals for scope, currency or inactive programme go straight to dead-letter, with no retry.
- **Monitoring:** `outcome_dispatch.lag_seconds`, `outcome_dispatch{result=applied|replayed|skipped|refused|failed}`, dead-letter count per firm, and a reconciliation check comparing Σ `PAYMENT_RECEIVED` per client and period against Σ AUTOMATED spend.

### 3.3 Contract tests

- `discount/.../contract/VerifiedBillingOutcomeContractTest`: pins the v1 field set and idempotency key; malformed payloads are refused (amount, currency, major, source triple); readers ignore unknown fields within `1.x`; only `PAYMENT_RECEIVED` becomes AUTOMATED spend; currency, scope and inactive-programme refusals and out-of-period skips; **consumer ingest is idempotent for an exact replay, accepts a different payment against the same invoice, and refuses foreign-currency spend** (this exercises `VolumeDiscountService.addSpendRecord`).
- `commercial-billing/.../bridge/PreflightOutcomeProducerContractTest`: pins the producer `OutcomeType` vocabulary and the `Outcome` / `CreateOutcome` shapes the contract maps from. Producer idempotency is already covered by `PreflightWorkflowTest`.

### 3.4 Unsafe behaviour found and fixed (discount module)

`VolumeDiscountService.addSpendRecord` had two problems:

1. **No replay protection.** Posting the same invoice spend twice (a retry, a double click, or a re-delivered outcome) stored two rows. Both counted toward cumulative spend, could cross a tier early and triggered a retroactive credit. Fix: after the programme row lock, an exact replay with the same `programUid`, verbatim `invoiceReference`, amount (numerically equal) and `spendDate` returns the stored record and does not re-evaluate. A different amount or date against the same invoice is still accepted (instalments). The new repository method is `ClientSpendRecordRepository.findByProgramUidAndInvoiceReferenceAndDeletedFalse`.
2. **No currency check.** Spend in any currency was summed into a programme whose tier thresholds are in one currency. Fix: spend in a currency other than the programme currency is refused (`InvalidRequestException`).

There are no schema changes. The existing `VolumeDiscountServiceTest` (22) and `VolumeDiscountControllerTest` (11) still pass.

Remaining (not changed): spend dates outside the programme period are accepted through the API. The API also lets callers set `source=AUTOMATED` on manual spend, so `AUTOMATED` is not trustworthy until the dispatcher exists and the API forces `MANUAL`. There is no `source_event_key` column yet.

## 4. Freshness, idempotency and monitoring at a glance

| Flow | Trigger | Freshness SLO | Idempotency key | Replay | Failure surface | Monitoring |
|---|---|---|---|---|---|---|
| (a) | Sync REST, human | On demand (immutable source) | `(firm_uid, engagement_pack_uid)`, original version | Returns the original; a different scope is refused | Synchronous 4xx; no partial draft | Lifecycle `IMPORTED_FROM_ENGAGEMENT`; target import counter and an un-imported-pack count |
| (b) | Pull at quote time (target) | Read-through; frozen per quote | `firm:guideline:vN` | Value-identical | "Guideline could not be applied" banner; no silent pricing | Target `pricing.guideline_terms` counter |
| (c) | Outbox → handlers (target) | Discount ≤ 15 min; analytics ≤ 24 h | `firm:outcomeUid` (target column); exact-replay rule today | Returns stored spend | Retry ×5 → visible `FAILED` dead-letter, manual replay | Lag, result counters, dead-letter count, payment-vs-spend reconciliation |

## 5. Read-only vendor adapters (Clio Manage and others)

Current state: `PmsConnector` exposes only `systemType`, `testConnection` and `fetchAsCsv`. `ClioManagePmsConnector` issues only `HttpMethod.GET` to `/api/v4/users/who_am_i.json` and `/api/v4/activities.json`, and pagination is pinned to the region's Clio host over HTTPS. `GenericRestPmsConnector` issues only GET. The only non-GET calls are the OAuth token exchange and refresh (`ClioManageOAuthService.tokenRequest`), which go to Clio's own token endpoint and write no firm data.

Rules (decided):

1. **Read-only scope.** Adapters request the narrowest read scopes the vendor offers. For Clio Manage, the app registration grants read access to users, activities and, when C04 lands, matters and contacts. It grants no write permission. Tokens are stored encrypted and are never logged.
2. **No write-back.** No adapter may create, update or delete anything in a vendor system: no time entries, bills, notes, matters or contacts, and no status callbacks. `PmsConnector` has no write operation, and `VendorAdapterReadOnlyContractTest` fails if one is added.
3. **Approval gate for write-back.** Write-back needs its own tracker item, approved by the founder. It requires a separate adapter interface (never an added method on `PmsConnector`), a separate permission (e.g. `PMS_WRITEBACK`) that no role holds by default, per-firm opt-in, a dry-run preview, the four-eyes rule (requester ≠ approver), an audit row for every external write, and an updated contract test.
4. **Vendor data is a source, not truth.** Vendor rows enter through the data-room snapshot path with source identity and run correlation (DR 006/011). A vendor-read billing outcome may enter flow (c) only as `verificationBasis=VENDOR_READ`, carrying its source triple.
5. **Failure.** Incomplete, redacted, duplicate or off-host pages abort the sync, and nothing is published. This is the existing behaviour, pinned in `ClioManagePmsConnectorTest`.

Contract test: `data-room/.../connector/VendorAdapterReadOnlyContractTest` checks that the adapter interface has read operations only, and that the Clio adapter issues only HTTPS GET requests to `/api/v4/` during test and fetch.

## 6. Verification

Run with `JAVA_HOME=C:\Program Files\Java\jdk-21`:

```powershell
.\mvnw.cmd -pl pricing -am "-Dtest=*ContractTest" "-Dsurefire.failIfNoSpecifiedTests=false" test
.\mvnw.cmd -pl discount -am "-Dtest=*ContractTest,VolumeDiscountServiceTest,VolumeDiscountControllerTest" "-Dsurefire.failIfNoSpecifiedTests=false" test
.\mvnw.cmd -pl data-room -am "-Dtest=*ContractTest" "-Dsurefire.failIfNoSpecifiedTests=false" test
.\mvnw.cmd -pl commercial-billing -am "-Dtest=*ContractTest" "-Dsurefire.failIfNoSpecifiedTests=false" test
```

These are unit and contract tests with mocks. They do not establish concurrent PostgreSQL behaviour, real HTTP authentication, or an end-to-end transport, because none exists for (b) or (c).
