# PM acceptance review: Ratebook and Preflight

**Review date:** 26 November 2026  
**Review scope:** Advisor's *Pitch to paid invoice* PDF, shared Ratebook and Preflight repositories, and the Lysp implementation. The prototype review was static; the Lysp pilot was also run through Playwright against local PostgreSQL.

## PM decision

**Accept the current work as a local pilot vertical slice. Do not describe it as full advisor-workflow or prototype parity.** The first connected journey runs in Lysp from an acknowledged engagement through a governed rate record, guideline check, correction and manually recorded invoice outcome. Major product workflows from the PDF and prototype docs remain open.

## What the product references require

- Carry accepted engagement terms into a versioned client and matter rate record, including effective dates, approved named timekeepers and rates.
- Keep proposed terms out of live checks until the firm confirms they are loaded; preserve a distinct, auditable second-user approval where the rate feed requires it.
- Store versioned client guidelines with verifiable clause evidence, review and separate publication.
- Check bills before submission; show line-level issue, source, owner and exposure; route missing or ambiguous evidence to review.
- Support correction, recheck, partner disposition or approval, and retain the initial decision.
- Capture submission, client response, reductions and payment facts, then reconcile actual billing against the engagement and use measured outcomes in reporting and future pricing.
- Provide client/group and e-billing coverage context, wider rules and bill formats, and eventual firm-controlled deployment.

The advisor PDF lays out the broader pitch-to-paid-invoice lifecycle. The [Preflight repo README](C:/Users/lysp/Desktop/preflight-shared/README.md) and [Ratebook archive](C:/Users/lysp/Downloads/ratebook-shared-main.zip) describe prototype workflows. Prototype behaviors are product references, not evidence that Lysp already has equivalent capability.

## Lysp implementation observed

| Workflow | Evidence in Lysp | Acceptance |
| --- | --- | --- |
| Acknowledged engagement to Ratebook proposal | `RatebookService` / engagement bridge; import is idempotent and preserves the pack | Playwright passed |
| Terms, independent agreement and activation | Effective dates, client/matter references, grade/named rates, approved timekeepers, separate actor and lifecycle snapshots | Playwright and focused Maven tests passed |
| Versioned, source-linked client rules | User-entered source reference and clause; another firm user publishes | Playwright passed |
| Invoice Preflight | One CSV format; active rates, named-timekeeper approval, required matter, blocked task and hourly cap rules; line findings and currency exposure | Playwright passed for hold and pass cases |
| Corrected revisions and outcomes | Revision history, stale replay protection, separate manual submission/acceptance events and agreement feedback | Playwright passed |

Detailed evidence and commands are in [LYSP_RATEBOOK_PREFLIGHT_STATUS.md](LYSP_RATEBOOK_PREFLIGHT_STATUS.md). Browser artifacts are under [qa-artifacts/ratebook-preflight](qa-artifacts/ratebook-preflight).

## Gaps before full workflow acceptance

1. **Rate and client model:** client groups/sub-entities, standard versus agreed rates, discounts, e-billed coverage, guideline requests and any Preflight-side approval for imported rate-feed changes.
2. **Guideline provenance:** PDF upload/retention and page-level quote matching are now implemented and unit tested. Real database/object-storage acceptance remains open; a human still needs to confirm that the quoted text supports the rule and is authoritative.
3. **Preflight breadth:** client AI policies, broader rule families, multiple bill formats, partner exception disposition, pre-bill approval routing and correction/fix-pack actions.
4. **Outcomes to paid:** automated or reconciled submission/response/reduction/payment facts, billed-versus-agreed analysis and actual-outcome analytics feeding later pricing or volume tiers.
5. **Enterprise operation:** PMS/e-billing read connectors and single-product firm-hosted deployment with design-partner security and operational acceptance.

## Recommended order

This was the ordering from the initial pilot review. The current prioritized work is listed in the follow-up PM audit below.

1. Agree the release contract: decide whether the immediate commitment is the verified local pilot or the entire advisor lifecycle; resolve the separate rate-feed approval question.
2. Close the pilot's environment gate: complete a production Next build and verify document storage before starting guideline uploads.
3. Add guideline source intake and human-verifiable evidence before any AI extraction; retain the original document and each accepted rule's provenance.
4. Design exception approval and the broader invoice-format/rule acceptance matrix with a design partner.
5. Specify source-of-truth integrations and the actual billing-to-payment measurement loop before making realization claims.

## Confidence and limitations

- **High confidence:** the specific Lysp pilot behavior and arithmetic; covered by the local PostgreSQL Playwright run and backend tests.
- **Medium confidence:** prototype parity gaps summarized from repository documentation and source review. The Ratebook archive was reviewed statically, and the shared Preflight checkout could not run independently because it lacks `app.reports`.
- **Known environment gap:** remote object storage did not connect from this workstation. The verified CSV pilot does not use it, but guideline upload cannot be accepted until storage works in the target environment.
- **No verified public revenue, adoption or paid-customer claims were used in this product acceptance review.**

## Follow-up PM audit: source evidence and next parity work

**Review date:** 26 November 2026  
**Verdict:** Conditionally accept the source-evidence feature at code and unit-test level. Do not treat it as operationally accepted or as full Ratebook/Preflight parity. This follow-up supersedes the earlier guideline-provenance status above.

### Source-evidence findings

- The backend requires a page and excerpt for uploaded-PDF citations, extracts text from the selected PDF viewer page, normalizes Unicode and whitespace, and rejects a quote that is not found there. Legacy manually entered references are stored as `REFERENCE_ONLY`; document citations retain page, excerpt and status in guideline and invoice finding snapshots.
- Source downloads are firm/client scoped and verify stored byte size and SHA-256. The generic FileStorage deletion flow calls a domain guard that blocks deleting a file still referenced by guideline evidence.
- Backend coverage now passes 66 Commercial Billing tests, 0 failures and 1 skipped. Three Playwright journeys cover authoring, independent publication and invoice findings using mocked API responses. They verify the UI and form flow, not database persistence or real object-storage behavior.
- **UI wording updated:** the status now says “Quote found in PDF text,” and uploads say “PDF validated · N pages.” This accurately describes text extraction, but does not prove the quote supports the rule, that the clause reference is correct, or that the PDF is authoritative. Scanned PDFs remain on the unverified manual-reference path because OCR is not applied.
- The PM review found that the invoice finding only exposed a download, and recommended an in-context cited-page review. The current implementation provides an authenticated PNG preview beside the quote in authoring, saved guideline review and invoice findings. A separate publisher-review journey passes in Playwright, and PM confirmed this gap is closed at UI-test level.
- **Operational acceptance is partial:** the local PostgreSQL-backed summary query and full Liquibase migration now pass, including the payment idempotency schema test. The configured object store cannot be reached from this workstation, so real guideline upload/download remains unverified. The earlier local database-backed CSV pilot does not verify these new endpoints.

### Prioritized workflow parity

1. Close the remaining operational gate: connect the authorized object store, then exercise upload, citation creation, persisted findings, download integrity and generic deletion protection. Local PostgreSQL migrations now pass.
2. Complete the client and rate model: PMS client IDs, groups/sub-entities, standard versus negotiated rates, discounts, e-billed coverage, guideline status/requests, missing-guideline exception reasons, and a decision on independent approval for imported rate-feed changes before Preflight uses them.
3. Complete guideline governance: cited-page preview is implemented for authors, independent publishers and invoice reviewers at UI-test level. Expand rule coverage for timekeeping, staffing, narrative, expenses, deadlines, budgets and codes. Capture each client's AI policy before any model reads their documents; keep any extraction suggestions reviewable.
4. Broaden billing operations: support LEDES 1998B/1998BI and mapped Word bills as well as CSV; reconcile imported bills, and add actionable fix packs, partner exception disposition and pre-bill approval requests.
5. Close the paid-invoice loop: reconcile submission, response, reduction and payment against the matter and agreed rates; distinguish projections from actuals; feed measured outcomes into pricing analytics. Finalize firm-private deployment and data-boundary requirements alongside this work.

The live TODO reflects the newer source-evidence implementation. This follow-up review is complete; migration/storage acceptance and broader workflow parity remain open. The earlier source-ingestion findings in the first review section are superseded by this audit.

## PM re-review: cited-page display and publication flow

**Review date:** 26 November 2026  
**Verdict:** Conditional acceptance of page display at code/UI-test level. Authors, a separate publisher and invoice reviewers can open the cited page beside its quote. This is not operational acceptance: browser tests mock the preview response, local PostgreSQL migration checks now pass, and configured remote object storage remains unreachable.

The PM confirmed that the endpoint is firm/client scoped, verifies size and SHA-256 before rendering, checks page bounds and returns a private no-store PNG. Quote matching proves text presence only, not semantic support. The backend suite includes PDF-to-PNG rendering coverage. The PM identified one additional acceptance test: a different authorized user must inspect a saved draft's cited page before publication. That journey now passes with the author and invoice-review journeys in a three-test Playwright suite; the PM follow-up confirmed this closes the publisher-review gap at UI-test level.

Remaining gates: run upload, persistence, page preview, download integrity and deletion protection against an authorized database/storage environment; add client/group/sub-entity and standard/negotiated rate coverage; broaden guideline rules and bill formats; add partner exception disposition and pre-bill approvals; capture payment events and reconcile actual outcomes; and complete design-partner acceptance for private deployment and read integrations. The current pilot is not full advisor or prototype parity.

## PM re-review: manual payment capture

**Review date:** 26 November 2026  
**Verdict:** Payment entry and history are implemented and pass the mocked-API UI journey plus backend service tests. Treat the capability as manual event capture only. It is not yet a verified payment reconciliation or “paid invoice” feature.

- The write path scopes the check to the authenticated firm, records its invoice/revision, user, date and invoice currency, and validates a positive amount to currency precision. Invoice history spans revisions and labels amounts “Payments recorded.” The summary counts distinct invoices with at least one payment event, with client filtering; the UI warns that a payment may be partial.
- Evidence: full Commercial Billing reactor passed (66 tests, 0 failures, 1 skipped); TypeScript and focused ESLint passed; the author/publisher/invoice Playwright journeys passed 3/3 with mocked APIs after the screenshot-order adjustment. The latest invoice screenshot shows two same-day installments totaling £200.50. The PostgreSQL summary test and Liquibase migrations pass against local QA PostgreSQL (migration tests 2/2), including a pre-existing keyless row in an isolated schema; real object-store acceptance remains open.
- **Correctness issue identified in this review:** tuple-based deduplication could collapse two legitimate installments with the same invoice, type, date and amount. The follow-up now requires a payment idempotency key in the discriminated TypeScript request type and database check, backfills legacy payment rows in Liquibase 006, and retains the pending key/date/amount in session storage across same-tab refresh. Service tests cover same-key replay, an equal same-day installment with a distinct key, and rejection when a key is reused with changed data. The Playwright journey simulates a persisted payment with a lost response, reloads, retries with the same key without duplicating the event, then records a second equal installment. TypeScript, targeted ESLint, migration tests (2/2) and all three focused Playwright tests pass. Independent PM re-review of these final updates is pending.
- Keep reconciliation open: no source transaction/remittance ID, automated feed, balance comparison, reversal/refund model or link to final billed amount exists. Do not call an invoice “paid” or use these manual entries as verified realized revenue. A later design should reconcile submission, client response, reductions and payment against matter and agreed terms, then feed measured outcomes to pricing analytics.

The live TODO records the implemented UI/backend scope, tested payment retry safeguards, completed payment PM re-review, loopback-only MinIO diagnosis, and remaining storage, reconciliation and broader workflow gates.

## PM re-review: cross-revision payment retry

**Review date:** 26 November 2026  
**Verdict:** The cross-revision retry gap is closed for the tested same-tab journey. The pending payment key is scoped to invoice UID, so a lost-response attempt from revision 1 reuses its original key after reload on revision 2. A second equal installment uses a different key and remains distinct. The updated focused Playwright journey passes; PostgreSQL migration tests separately verify same-key uniqueness and legacy-key backfill.

**Limit:** pending attempt data is stored in `sessionStorage`. It survives refresh and revision changes in the same tab, but is lost if that tab closes or a new tab is opened. The Playwright API is stubbed; browser-to-service-to-PostgreSQL acceptance has not yet been run as one integrated journey. Keep longer-lived/server-side attempt persistence and integrated acceptance open if recovery after tab closure is required.

## PM review: storage reachability diagnosis

**Review date:** 26 November 2026  
**Finding:** MinIO is healthy on the server but its API and console ports bind only to `127.0.0.1`; Lysp's configured endpoint uses the server public IP. SSH port 22 is reachable from the workstation and TCP/9000 times out. The local MinIO console responds HTTP 200. No OpenGate service/container or Nginx storage route was found in checked configuration. This is a network binding/path mismatch, not a failed MinIO process. The investigation was read-only; no setting or service was changed.

**Acceptance still open:** establish a private route (prefer an SSH tunnel for local development), then run the real upload, persisted citation, page preview, digest-checked download and deletion-retention checks. Do not expose MinIO publicly just to satisfy local testing.

## PM audit: full delivery checklist

**Review date:** 26 November 2026  
**Verdict:** The original 49-item ledger arithmetic reconciled (13 done, 4 active, 32 remaining), but it omitted important workflow requirements. The live tracker has been expanded to 55 items (13 done, 4 active, 38 remaining) and these omissions are now explicit.

### Added or clarified acceptance requirements

- Contract and test the three internal data flows separately: agreed terms/team from pricing into Ratebook/billing load; structured guideline terms and AI policy back into pricing; verified billing outcomes into analytics and discount tiers. Include identifiers, ownership, versioning, permissions, freshness, replay, failures and monitoring.
- Extend pricing handoff to surface guideline terms and out-of-policy scenarios before negotiation, retain approved team/rates in acknowledged engagement data, and handle engagement-letter intake plus human-reviewed person matching.
- Add a rates-team queue for billed-versus-agreed discrepancies: ingest extracts, find recurring variance, assign correction, record resolution and report closed/open items.
- Enumerate and test platform-specific Preflight rules: matter/PO, entity/tax, currency/VAT, field lengths, platform packs/vendor confirmation, PDF-to-LEDES comparison, duplicate/resubmission and client notices.
- Measure guideline extraction on curated expected rules: precision, recall and unmapped-clause coverage. Prove no model call occurs without applicable client AI policy.
- Decide explicitly whether to adopt or defer directory/leaver checks, after-departure time checks, bulk guideline intake, partner requests across superseded runs and other reference-only capabilities.
- Make security and operations gates testable: OIDC/roles, per-client access, audit-log redaction, upload/parser limits, retention, backup and restore.

### Status accuracy

- The first tracker labeled the client/rate foundation in progress without code evidence. It is now explicitly **in progress (design)**: the slice spec is drafted; backend/UI implementation has not started. PM review remains the next gate.
- The earlier build plan wording implied that the newest payment/source UI journeys ran end-to-end against PostgreSQL. It is now narrowed: the earlier synthetic pilot did use the local API/PostgreSQL; the newest focused journeys stub API calls, and migration tests run separately. One browser-to-service-to-database journey covering those newer changes is still open.
- Guideline page preview and digest/deletion behavior are code/unit and mocked-API UI verified; real MinIO upload/download remains open.

### Cross-document traceability

The TODO now includes R38 to crosswalk build-plan workstreams and prototype milestones/ADRs to the acceptance IDs. Keep this mapping current as implementation moves so the 67-item dashboard remains the single status view. The 49/55-item counts in this dated audit are historical snapshots, not current tracker totals.

## PM re-review: client coverage and Preflight route integration

**Review date:** 26 November 2026  
**Verdict:** Route/platform capture and per-service-date coverage assessment are implemented in the current Lysp code and have focused unit/UI-test evidence. This is not end-to-end or operational acceptance. Uploaded client/entity matching and a positive platform-pack path remain blockers to accepting an e-billing check as complete.

### Current evidence by status

| Area | Implemented in current Lysp code | Test evidence | Operationally verified |
| --- | --- | --- | --- |
| Route/platform path | `PreflightPanel` collects `UNKNOWN`, `MANUAL` or `EBILLING`; requires a platform for e-billing; `preflight.api` sends both multipart fields. `PreflightController` accepts them, `CheckService` validates the combination and retry identity, and `CheckRepository` persists/reads them. | `client-coverage-ui.spec.ts` asserts the form request fields and rendered snapshots using mocked APIs. `PreflightCoverageAssessmentTest` covers evaluator branches. The tracker reports the focused suite at 26/26; this review did not rerun it. | No browser-to-service-to-PostgreSQL route/coverage journey was found. Coverage schema execution against the target PostgreSQL environment remains open in the tracker. |
| Per-service-date evaluation | Evaluator calls `ClientCoverageService.assess` once for each distinct service date and serializes snapshots in check detail. Covered-ID uniqueness is checked across the requested coverage interval; hierarchy cycles are checked at effective-date boundaries. | Unit tests cover multiple dates for UNKNOWN route, covered and NOT_REQUIRED behavior, and HOLD precedence. They do not prove differing effective coverage versions at adjacent dates through persistence. | Not verified against persisted coverage history in PostgreSQL. |
| `NOT_REQUIRED` | Pending confirmation returns REVIEW; the second-user permission/actor check exists; confirmed status skips e-billing-specific checks while rate and guideline checks continue. | Evaluator tests cover pending and confirmed decisions; UI coverage journeys stub the API. No integrated confirm→persist→recheck journey was found. | Not verified end to end. |
| Tenant boundary and persistence | Coverage repository operations are firm-scoped and the schema uses firm/profile ownership constraints. | No dedicated coverage repository/service test suite proving cross-firm reads, writes and confirmation at the persistence boundary was found. | Not verified against the coverage schema in a real PostgreSQL journey. |

### Must-fix acceptance gaps

1. **Match the uploaded bill's client/entity identity.** The current upload form selects a Lysp `clientProfileUid`, but the supported CSV header is only `line_reference,service_date,timekeeper_id,grade,hours,unit_rate,task_code`. `InvoiceLine` and `CheckInput` carry no bill client number or billed-entity identifier. The evaluator therefore counts mappings for the selected profile and platform; it never compares an identifier read from the invoice with that mapping. A selected profile is not proof that the uploaded bill belongs to it. Add identity fields to each supported invoice format, resolve them against firm-scoped effective-dated identifiers while preserving opaque strings/leading zeroes, and require an explicit user confirmation for a proposed profile match. Missing, ambiguous or conflicting IDs must produce REVIEW before rate checks bind to a client. Persist the matched identifier reference and confirmation in the check snapshot without exposing raw identifiers to unauthorized users.

2. **Implement a positive platform-pack lookup and check path.** For every COVERED assessment, `PreflightEvaluator` currently sets `platformPackStatus` to `MISSING` and emits `EBILLING_PLATFORM_PACK_MISSING` REVIEW. No Lysp platform-pack registry, version lookup or platform-rule evaluation was found. This is fail-closed, but means no covered e-billing check can clear this prerequisite. Either keep e-billing checks explicitly REVIEW-only until packs are in scope, or implement a versioned/effective pack lookup with approved vendor confirmation, rule evaluation and a persisted pack version/confirmation snapshot. Missing, expired, conflicting or unconfirmed packs must remain REVIEW; a valid applicable pack must remove only the missing-pack finding and still run client, rate and guideline checks. Preflight reference ADR 0023 describes versioned packs and client overrides; ADR 0032 requires confirmation tied to a specific published version and resets it on a changed version. Those are reference capabilities, not Lysp implementation facts.

3. **Make snapshots independently auditable and findings stable.** `CoverageSnapshot` records date, client/parent, route/platform and status labels, but not the coverage-row/version, external-ID mapping reference, source, or `NOT_REQUIRED` confirmer and confirmation time. Add immutable references sufficient to reproduce which effective facts drove the verdict. Also, evaluator currently appends date-level coverage findings once per invoice line on that date; a multi-line invoice can duplicate the same invoice-level finding and its UI key. Emit each such finding once per date (with a stable identifier) and assert finding counts remain accurate.

4. **Close effective-date, tenant and durable-data tests.** Add PostgreSQL-backed service/repository tests with two firms, overlapping/adjacent coverage and ID periods, hierarchy changes at boundaries, and a check whose lines span dates with different coverage states. A specific validation edge remains: `ebillingIdentifierCount` used when creating COVERED counts mappings that span the whole requested interval, so it can miss a second mapping that overlaps only part of the interval. Runtime assessment counts IDs on each service date and returns REVIEW when that date is ambiguous, which is safe, but the conflicting COVERED record is still accepted. Reject coverage periods with any ambiguous date (or split them into unambiguous effective periods). Also assert one correct snapshot per distinct date, no cross-tenant data or confirmation, full-interval unique-ID enforcement, and persisted snapshots unchanged after source records are superseded. Keep the existing rule that REVIEW is additive and never downgrades HOLD.

5. **Constrain the platform input to known mappings.** The e-billing platform is currently free text. Offer the selected client's effective platform mappings as canonical choices (with a deliberate unresolved path); typo, unsupported platform or mismatch must fail closed to REVIEW rather than silently select a different mapping.

### Remaining parity beyond this slice

- The advisor PDF p.3 calls for a client master with identifiers and groups/sub-entities, platform packs and guideline coverage; pp.4–5 describe the broader pitch-to-paid-invoice workflow. The current route/coverage slice does not complete that end-to-end workflow.
- Preflight `docs/BUILD_PROMPT.md` specifies recognition and confirmation using client/matter numbers and entity aliases, plus Word, LEDES and Aderant CSV inputs. Lysp's current Preflight upload remains CSV-only and requires the operator to select the client profile; it has no bill-identity resolver or entity confirmation.
- Ratebook reference `docs/milestones.md` R1/R3/R4 describes group/sub-entity and discount/volume-tier records, billed-versus-agreed variance workflow, e-billed client register and guideline state. These are reference-repository capabilities; Lysp parity must be tracked separately in the live ledger and not inferred from the route/platform fields.

### Concrete acceptance gate

Accept this slice only when (a) UI-to-API route/platform fields survive a real persisted check and corrected-revision retry; (b) uploaded client/entity identifiers resolve to the correct effective-dated firm client, with mismatch/unknown/ambiguity returning REVIEW before client-specific rate evaluation; (c) each distinct service date is evaluated and snapshotted against the correct coverage, identifier, guideline and platform-pack versions, and COVERED creation rejects any date with ambiguous active IDs; (d) a confirmed NOT_REQUIRED decision is independently authorized and skips only e-billing checks; (e) a valid approved platform pack has a tested positive path while missing/stale/unconfirmed packs return REVIEW; (f) all additional REVIEW findings preserve existing HOLD; and (g) two-tenant PostgreSQL tests cover access, writes, history and replay. Until then, describe route/platform and coverage as implemented with partial focused tests, not as operationally verified or as a completed e-billing preflight.

## PM execution review: highest-impact next outcomes

**Review date:** 26 November 2026. This is a source and evidence review, not a new test run. The advisor's PDF pp. 3–6 and 8, Ratebook's `docs/demo/README.md` and `docs/milestones.md` inside the shared archive, and Preflight's `docs/BUILD_PROMPT.md`, ADRs 0023 and 0032 define the reference outcomes. The advisor subsequently confirmed the chosen direction is to incorporate both workflows in Lysp. The PDF's earlier hybrid deployment is background, not a new requirement for separate applications.

### Evidence vocabulary and release decision

**Implemented** means current source contains a path; **tested** means the specified recorded unit or mocked-browser check passed; **live validated** means a complete browser → real service → persisted local database/storage journey has been observed for the stated feature; **planned** means acceptance criteria exist but that capability has not been established. A previous synthetic pilot was live validated for its narrower CSV workflow. Newer coverage and PDF/payment journeys do not inherit that result. After the workstation restart, running services and their previous verification must be re-established; an old successful run is historical evidence, not proof of the current environment.

Do not accept the current coverage slice as production-ready e-billing Preflight. The highest-impact outcomes below are ordered by harm prevented and dependency, with acceptance conditions suitable for engineering and QA.

### P0 — Correct client, matter and service-date context (I01, R01, R03, R14, R28, R30)

**Current state (updated 27 November):** client hierarchy and effective-dated exact source mappings are implemented. Preflight parses optional source columns for client, billed entity and matter IDs, previews exact firm-scoped matches by service date, and keeps the bill in REVIEW until an authenticated biller confirms. Independent PM accepted the narrow live matter-mapping/invoice-identity slice after migration 013 and the authenticated three-revision UI/API/PostgreSQL journey. Broader parent/entity source-of-truth, duplicate/merge, aliases and multi-date design-partner validation remain open. The parser does not perform fuzzy or AI-based identity inference.

**Accept when:**

1. Each supported format parses client, billed entity and matter identifiers when available, preserves the original opaque values including leading zeroes, and reports missing or unreliable identifiers. A proposal is matched within the authenticated firm and applicable dates; the biller explicitly confirms the proposed client/entity and matter before client-specific checks are trusted.
2. Unknown, multiple, conflicting or cross-firm identifiers cannot silently resolve to another client or produce READY/PASS; they show REVIEW and a useful next action. A manual choice with incomplete evidence remains visibly unverified.
3. An effective-dated test fixture covers adjacent and partially overlapping client IDs, a different `ENTITY` ID on the same platform, two firms, a hierarchy change and two service dates. A covered period with any ambiguous date or an uncovered part is rejected or explicitly split; confirmed evidence for an earlier run stays unchanged after later updates.
4. A browser journey uses real API and PostgreSQL to check a multi-date bill, correct and recheck it, reload the history, and prove correct client/matter selection, persisted snapshots, isolation and HOLD precedence. Mocked UI tests alone do not satisfy this gate.

### P0 — Honest coverage state and stable findings (I01, R04, R15)

**Current state:** route/platform submission and date-level coverage snapshots are implemented. The summary query in `ClientCoverageRepository.list` excludes unconfirmed `NOT_REQUIRED`, while the frontend adapter currently marks every returned `NOT_REQUIRED` as pending because it lacks confirmation metadata. Thus a pending record can be hidden and a confirmed record can be mislabelled. `PreflightEvaluator` also appends date-level findings for every line on that date, even though it calculates the assessment once.

**Accept when:**

1. List and detail distinguish unknown, pending second-person confirmation and confirmed not-required using actual server data. A permitted second person can confirm; the author cannot self-confirm; list, detail and reloaded check agree on the recorded actor/time. Counts and filters reflect the persisted states, including mixed platform statuses.
2. Each invoice-level coverage finding appears once per applicable service date with stable identity, actionable text and accurate counts, even when many lines share that date. A REVIEW remains additive and never hides an existing HOLD.
3. A check snapshot records immutable references to the coverage version, client identifier version, guideline version, platform and confirmation actor/time that drove its verdict. Later edits must not rewrite historical decisions.
4. Unit tests, a contract test using the actual backend response shape, and a persisted UI journey cover the above. The existing frontend adapter and mocked fixtures are source/test work, not proof of real API persistence.

### P1 — A real positive e-billing platform path (R04, R09, R15, R37)

**Current state:** `PreflightEvaluator` deliberately emits `EBILLING_PLATFORM_PACK_MISSING` for each COVERED assessment; no approved positive pack lookup was established in this review. Therefore a covered e-billing bill cannot currently clear this prerequisite. Preflight ADR 0023 documents client-specific precedence and versioned overrides; ADR 0032 ties vendor confirmation to a published version. Those are reference behavior, not proof of Lysp implementation.

**Accept when:** an authorized owner drafts a platform pack, a different authorized person publishes it, and a named approver records the vendor specification, note, time and confirmed published version. A newer version invalidates prior confirmation unless explicitly re-confirmed. The bill selects a canonical applicable platform, resolves its effective confirmed version and client overrides, applies supported checks, and saves the exact pack/override versions and applied/overridden results. Missing, stale, conflicting, unsupported or unconfirmed evidence returns REVIEW; a valid pack removes only the missing-pack finding and still applies client/rate/guideline rules. Test one positive, one missing, one stale, one overridden and one HOLD case through the real service and persistence. Until then label e-billing validation incomplete rather than implying a clear bill passed the platform's rules.

### P1 — Govern the rate-to-bill handoff and correction loop (D03–D04, R02, R05–R06, R16–R18, R23–R24)

**Current state:** the earlier pilot demonstrated a governed agreed-to-live rate lifecycle, a rate/timekeeper finding, a corrected revision and manually recorded outcome. The reference demo additionally describes a rate-load queue, a warning and reason when activating without guidelines, independent approval of changed rate feeds, a finding owner/fix, and a billed-versus-agreed queue. Their existence in the reference is not Lysp parity.

**Accept when:** a rates user sees the pending agreement, named team, dates and standard/agreed/discount values; an authorized different user confirms the external billing load, with source, actor, time and a reasoned guideline-gap exception. Agree the separate changed-feed approval policy and apply it consistently; do not conflate the two approvals. A biller sees each finding's owner, source and practical fix, records a disposition without deleting the finding, uploads a correction and sees what changed. A pricing/rates user can assign, resolve and audit a billed-versus-agreed discrepancy. Show separate projected exposure, billed fact and verified outcome; no client submission or approval is implied by a local attestation.

### P1 — Source evidence, missing rules and manual checks (D05–D07, R08–R12, R15, R27–R28)

**Current state:** page/quote matching, protected evidence and independent publication exist in code, with focused tests and mocked browser journeys; the cited-page/real storage path has not been accepted end to end. Quote presence confirms textual presence, not legal interpretation or authority. The prototype specification requires a checklist for rules that cannot be automatically checked before a ready verdict.

**Accept when:** a permitted author uploads a PDF through a private storage path, an independent publisher inspects the retained original and page before publication, and an invoice reviewer sees the relevant citation; download integrity, tenant/client isolation and deletion protection survive a real database/storage run. Unsupported or scanned content is visibly unverified until handled. Unsupported applicable rules appear as explicit incomplete items; an authorized biller attests with actor/time/reason where appropriate, and no unsupported or unreviewed obligation silently becomes a PASS. Establish client AI policy before any model call, enforce it, and allow deterministic/manual operation with AI off.

### P2 — Complete the actual-outcome loop (R20–R24)

**Current state:** submission, response, reduction and payment can be manually recorded; payment retry safeguards have service, migration and mocked browser evidence. No end-to-end reconciliation to an authoritative invoice, remittance and final balance has been established. Manual payment total is not verified realized revenue.

**Accept when:** source and transaction IDs connect submission, acceptance/rejection, reduction, resubmission and payment to client/entity, matter, invoice and rate version; duplicate imports are replay-safe; partial payment, reversal and currency precision reconcile to a visible billed balance. Only verified settled amounts contribute to realized-rate and volume-tier calculations, with period/currency and completeness shown. A synthetic end-to-end scenario demonstrates distinct projected, billed, reduced and paid figures and preserves both original and corrected check history.

### Operational acceptance and product dependencies

- Restore local services and rerun migration plus one current browser → API → PostgreSQL journey. Separately prove the private object-storage route and upload/preview/download/retention flow; historical tests do not establish current runtime availability (D01, I04, R27, R29–R30).
- Support CSV first, then prioritize LEDES 1998B/1998BI and mapped Word import with parse reconciliation, original file digest and explicit unsupported-field warnings (R14). Avoid promising platform compatibility on a format the parser has not validated.
- Firm-private deployment, role/client permissions, audit redaction, retention, backup and restore remain explicit acceptance gates (R28, R31–R32, R36). Prototype claims and synthetic data do not establish enterprise security sign-off.
- Product manager reviews each gate against the advisor and prototype references; QA records the exact environment, real versus mocked dependencies, fixture, result and screenshot. The ledger's DONE label must identify the proven scope, not imply full end-to-end parity.


<a id="pm-review-findings"></a>
## Updated acceptance status · 27 November 2026

Earlier service unavailability after workstation restart was resolved on 27 November. Current services: tracker/frontend 3001, backend 8080, isolated PostgreSQL 16.16 on 5433, and private MinIO tunnel 19000. Migration 013 applied (154 total changesets); focused mapping/coverage database tests 13/13, commercial-billing reactor 105/105, live matter-identity Playwright 1/1 and real MinIO smoke 1/1 pass. Live Clio authorization and broader workflow parity remain open.

<a id="clio-manage-implementation-update"></a>
### Clio Manage implementation update

Clearing app settings now wipes local access/refresh-token ciphertext and marks the connection `DISCONNECTED`; this does not revoke the grant at Clio. Invalid refresh grants mark the connection `REAUTH_REQUIRED`. Warehouse processing now propagates terminal import state to the firm-bound Clio connector and the UI polls for the result. The integration still needs live Clio authorization, database-backed tenant isolation, provider-side revocation, broader client/matter/people mappings, durable watermarks/recovery, and storage E2E.

The PM review accepts the earlier local vertical slice as a pilot only. Explicit human identity confirmation was missing in the prior version and is now implemented. Current backend-focused tests pass 43/43 and the corrected UI Playwright journey passes 1/1 with a nonzero line and mocked API responses; this is UI-contract evidence only. PostgreSQL boundary/isolation acceptance and full persisted-data UAT remain open. Passing approved eBilling platform packs, wider Ratebook/Preflight workflow parity and reconciled billing outcomes remain priority gaps.

## Clio Manage QA review findings addressed · 27 November 2026

- OAuth token refresh now uses a conditional database update against the stored refresh-token ciphertext and connected state. If an administrator clears settings while refresh is in flight, the late result cannot restore the tokens.
- Clearing settings is idempotent, wipes local token material, marks the connection disconnected, deactivates the firm connector and consumes pending OAuth states.
- The PMS sync claim is an atomic PostgreSQL update. Documents carry a source run ID; asynchronous status updates are conditional on that same active run and cannot overwrite a later run.
- Only invalid_grant marks reauthorization required. invalid_client surfaces as a Clio application credential error; provider/network failures are not mislabeled as expired user authorization.
- Sixteen focused Maven tests, TypeScript and mocked Playwright pass. Live Clio authorization, PostgreSQL-backed cross-firm tests and full data-warehouse import acceptance remain open.

## Independent PM follow-up · identity acceptance reopened · 27 November 2026

**Verdict:** the previous identity slice is not accepted as a confirmed bill-identity workflow. Exact firm-scoped mapping is useful, but the code treated a match of manually typed IDs as `CONFIRMED` without a separate biller attestation. The prior UI fixture mocked the API and returned `PASS` with zero invoice lines, so its screenshot is evidence of rendered UI only and does not prove bill parsing, resolver behavior or persisted corrected revisions. It has been removed from the tracker evidence gallery.

### What the code currently proves

- Exact client mapping is scoped to the firm, source, namespace and service date; missing, ambiguous or mismatched mapping returns `REVIEW` before client-specific rate/guideline lookups.
- The identity fields are carried in the request and the mocked UI journey checks those multipart fields.
- The evaluator now needs explicit authenticated confirmation before a match can be labeled `CONFIRMED`, and stores the authenticated actor and timestamp in the identity snapshot. The current 43-test focused suite passes, but repository-level PostgreSQL behavior remains unverified.

### Required acceptance before closing D14

1. Keep an exact match at `REVIEW` until an authenticated biller confirms it against the uploaded invoice; persist that actor and confirmation time with the immutable check revision. Backend and mocked UI checks pass; persisted database acceptance remains.
2. Resolve an entity profile as the selected client or an effective descendant in the same firm's client hierarchy; do not equate the parent client UID with every billed-entity UID.
3. Test a realistic invoice with at least one bill line. Cover missing, ambiguous, conflicting, cross-firm and adjacent effective-date mappings, plus a legitimate child entity and a corrected revision that requires fresh attestation.
4. Run PostgreSQL-backed cross-firm/effective-date tests and reload the corrected revision to prove its identity snapshot and confirmation audit persisted.

### Remaining source-derived identity scope

The parser accepts timekeeper, date, grade, hours, rate and task-code fields plus optional client, entity and matter source columns. When identifiers are present, it previews exact mapped candidates by service date; billers still review and confirm them. It does not infer identifiers from names or narrative text. Broader client/entity source-of-truth, parent/child rules, duplicate/merge and cross-system aliases remain under R01; do not describe the current exact-ID workflow as automatic identity recognition.

## Invoice identity verification work · 27 November 2026 · implementation history

- The backend now accepts the invoice identity namespace, source system, client identifier and optional billed-entity identifier. It resolves exact identifier values inside the authenticated firm and checks each distinct service date against effective mappings.
- Missing, ambiguous or mismatched identity returns `REVIEW`; the evaluator does not query client-specific agreements or guidelines in that case. The recorded check detail retains the supplied identifiers and per-date resolution decision, and retry matching includes those values.
- The earlier 41-test run predates the required explicit confirmation and child-hierarchy changes. The current focused Maven suite passes 43 tests, 0 failures, 0 errors, 0 skipped.
- The corrected Playwright flow passes 1 mocked UI test with a nonzero line, unconfirmed corrected revision and separately attested revision. The mocked API does not prove PostgreSQL tenant isolation, effective-date mapping, persisted corrected revision or live API/database UAT. An entity identifier remains optional; when supplied it must resolve to the selected client or an effective child profile.

## Historical independent PM re-review after identity fixes · 27 November 2026

**Historical verdict, superseded by the later D14 and narrow R01 acceptances below: partial; D14 stayed active at this review point.** The explicit attestation gate, authenticated actor/time snapshot and hierarchy-aware child matching are implemented. The 43-test focused Maven suite, full backend package, TypeScript, scoped ESLint and one mocked nonzero-line Playwright journey pass. The Playwright journey proves UI behavior only: all API responses are mocked.

At that review point, the PM reviewer could not accept PostgreSQL firm isolation, effective-date SQL, or persisted corrected-revision audit because the local database service was offline. Subsequent service recovery and the live UAT evidence below supersede that limitation. The IDs are still manually entered; invoice-derived client/entity/matter candidate recognition belongs to R01. The attestation now says “when supplied” for optional billed-entity IDs.

**Historical D14 close gate (subsequently satisfied):** PostgreSQL integration coverage proved cross-firm isolation and effective-date behavior; authenticated API/browser evidence persists actor/time; corrected revisions require fresh confirmation; and the live Playwright frontend→API→PostgreSQL journey reloads all revisions. See the accepted [D14 record](lysp-frontend/public/ratebook-preflight-evidence/invoice-identity-pm-acceptance-2026-11-27.md). See the [independent PM acceptance record](qa-artifacts/invoice-identity-pm-followup-2026-11-27.md).


## PM acceptance addendum: remote storage · 27 November 2026

**Decision: ACCEPT — I04 scope.** The independent review found the gated integration test meets I04: temporary PDF upload through FileStorageService, persisted metadata, firm isolation, byte-exact download, object removal and database-row cleanup. The tightened test explicitly verifies that the MinIO object is absent after deletion. One test passed against remote MinIO through the private tunnel and isolated local PostgreSQL. This does not close the wider authenticated guideline-authoring or rendered-page-preview workflow. See the [run report](lysp-frontend/public/ratebook-preflight-evidence/remote-minio-smoke-2026-11-27.md).

## Independent PM follow-up · narrow live identity slice · 27 November 2026

**Decision:** accept the narrow live matter-mapping/invoice-identity slice; keep R01 overall active. Erdos reviewed migration 013, the PostgreSQL fence/legacy-recheck tests and the authenticated UI/API/PostgreSQL journey with three persisted revisions. A final UI discrepancy was corrected: detail now shows submitted matter reference separately from the resolved canonical Ratebook target. TypeScript and the focused UI test pass, and the refreshed authenticated live screenshot shows the target.

The private MinIO tunnel was restored after restart and real upload, firm-scoped metadata, cross-firm denial, exact-byte readback and cleanup pass 1/1. Guideline authoring/page preview, wider Ratebook/Preflight parity, broader R01 source-of-truth/merge/alias decisions and design-partner validation remain open. See [PM acceptance](ratebook-preflight-evidence/matter-identity-live-pm-acceptance-2026-11-27.md).

## Independent PM re-review · R08 client scope and migration 016 · 27 November 2026

**Decision:** accept the client-level v1 request scope and migration 016's duplicate-safety behavior; no P1/P2 blocker remains for this change. The migration halts when legacy data has multiple open requests for the same firm and client, regardless of entity. After the duplicate is removed, it creates the unique firm/client index for non-terminal requests. The PostgreSQL integration test verifies the guard raises SQLSTATE `23514`, verifies cross-entity duplicate insertion fails with `23505`, and verifies a closed request can be followed by a new request. The isolated development database applied all 158 changesets successfully.

**Verification limitation:** the PostgreSQL test executes the migration SQL through JDBC and therefore tests the database guard, not Liquibase's precondition parser itself. The migration also declares `onFail:HALT` and `onError:HALT`; that parser path was not separately invoked in the test. The actual Liquibase migration and the database safety guard both passed.

The app run uses an isolated private-server database through a loopback-only SSH tunnel because this workstation has no PostgreSQL service, `pg_ctl` executable or Docker CLI. The shared `lysp` database and existing PostgreSQL 18 data were not modified. Local PostgreSQL setup remains active as D01; authenticated browser-to-database acceptance, firm timezone policy and broader advisor workflow remain open.
