# R13: Data Warehouse entities and provenance

Date: 27 Nov 2026. Tracker item **R13**: "Define data warehouse entities/provenance for client, entity, matter, engagement, rate term, timekeeper, guideline/rule, invoice line, check/revision, approval, submission, response, reduction and payment. Preserve source IDs, tenant boundaries and effective/observed times."

This document sets the target model and maps each of the 14 entities to the tables that exist today. It was produced by reading the Liquibase changelogs only; nothing was changed. The sources were:

- `lysp-backend/app/src/main/resources/db/changelog/modules/commercial-billing/001–027` (CB)
- `.../modules/data-room/001–011` (DR)
- `.../modules/firm/001–012` (FIRM)
- `.../modules/negotiation/005-engagement-packs.sql` and `.../modules/pricing/011-scenario-stage-decisions.sql`
- `lysp-backend/.lysp-docs/features/` (`source-import-identity.md`, `preflight.md`, `invoice-identity-attestation.md`, `preflight-reports.md`)
- `DATA_WAREHOUSE_BUILD_PLAN.md` and `r38-crosswalk-2026-11-27.md`
- the commercial-billing Java model, used only to confirm what is stored inside the `preflight_check.detail` JSONB

**Result: 3 of the 14 entities are covered, 10 are partial and 1 is missing.**

| Status | Entities |
|---|---|
| Covered | rate term, guideline/rule (at guideline-version grain), approval |
| Partial | client, entity, matter, engagement, timekeeper, check/revision, submission, response, reduction, payment |
| Missing | invoice line (it exists only as JSONB inside a check revision) |

---

## 1. Principles (decided)

These rules apply to every warehouse table, both new tables and changes to existing ones. Where an existing table already follows a rule, its column names stay as they are and the mapping is recorded in §1.7. Nothing gets renamed.

### 1.1 Tenant boundary: `firm_uid` on every row

- Every dimension, fact and event row carries its own `firm_uid NOT NULL`. A row is not allowed to inherit its tenant only through a parent join. Today `preflight_check` and `preflight_outcome` do inherit it that way; see gap G1.
- Each table declares `UNIQUE (firm_uid, uid)`. Every foreign key between tenant tables is composite and includes `firm_uid`. CB 007 (`fk_rb_hierarchy_client`), CB 010, CB 024 and DR 006 (`fk_source_row_identity_firm`) already follow this pattern, so cross-firm links are impossible at the storage layer.
- Indexes, uniqueness and idempotency keys lead with `firm_uid`.
- Logical type: `firms.uid` is `VARCHAR(30)`, so new tables use `VARCHAR(30)`. Existing wider columns are compatible and stay as they are: `VARCHAR(128)` in the preflight tables and `VARCHAR(255)` in the ratebook tables.
- Matter-level access (`matter_access_restrictions`) is applied on read on top of the tenant boundary, including to aggregates and exports (BP DW07).

### 1.2 Source identity: `(source_system, source_namespace, source_id)`, kept verbatim

- `source_namespace` is the class of system. Values: `PMS`, `EBILLING`, `FILE` (manual upload), `LYSP` (a fact created natively in Lysp) and `CLIENT` (a client-supplied document such as a guideline PDF). The existing CHECKs allow `PMS` and `EBILLING`. The other three values are additions.
- `source_system` is the product or instance, such as `clio-manage`, a connector UID or an e-billing platform name. Matching may case-fold `source_system`, as the CB 009/010 triggers do with `lower(source_system)`. The stored value is never rewritten.
- `source_id` is the source's own immutable identifier: matter ID, contact ID, time entry ID, invoice number, line reference, transaction ID. It is stored exactly as received. It is never trimmed, re-cased or zero-padded. The CB 007/010 CHECKs only reject blank values, and that stays the rule. DR 005 sets the precedent: firm data is not rewritten to Lysp's vocabulary.
- Add `source_id_type` where one system issues several ID kinds. `ratebook_client_external_id.identifier_type` (`CLIENT`/`ENTITY`) is the existing example.
- Facts created natively in Lysp use `('lysp', 'LYSP', <uid>)`. This keeps the triple total, so every row can be traced.
- Alias resolution goes from the source triple to the canonical Lysp UID. It is itself a dated, append-only fact, following the pattern of `ratebook_matter_identity_mapping` and `ratebook_client_external_id`. Name similarity can only create a review candidate (BP DW04).
- Row position (`row_locator`) identifies a row within one import version only (BP §2 Records). It is never used as a source ID.

### 1.3 Bitemporal time

| Column | Meaning | Type |
|---|---|---|
| `effective_from` / `effective_to` | **Business validity.** The period when the fact is true in the world, such as a rate window, a hierarchy period or an approval window. Inclusive at both ends, matching the existing `daterange(..., '[]')` guards. | `DATE` |
| `occurred_on` / `occurred_at` | **Business event time** for point events: submission date, response date, payment value date. | `DATE`, or `TIMESTAMPTZ` when known |
| `observed_at` | When the source emitted the fact or Lysp received it: file `received_at`, `uploaded_at`, sync pull time, e-billing callback time. | `TIMESTAMPTZ` |
| `recorded_at` | When Lysp committed the row. This is the start of transaction time. | `TIMESTAMPTZ`, UTC |
| `superseded_at` / `superseded_by` | When Lysp stopped believing the row, and which row replaced it. This is the end of transaction time. | `TIMESTAMPTZ` plus a self FK |

Point-in-time rule: "what did Lysp know at time T about business date D?" returns the rows where `D ∈ [effective_from, effective_to]` and `recorded_at <= T` and (`superseded_at IS NULL OR superseded_at > T`). The quote-time freeze (BP §6, "Does pricing improve?") and the DW09 as-of reporting both depend on this rule.

All new timestamps are `TIMESTAMPTZ`. The data-room and firm tables use `TIMESTAMP` without a time zone; see gap G13.

### 1.4 Append-only, versioned facts

- A fact row is inserted once. Its business columns are then immutable.
- A correction is a new row. The old row gets only `superseded_by`, `superseded_at` and, where the table has one, `correction_reason`.
- Enforcement is by database trigger, as in the existing guards: `lysp_ratebook_matter_identity_guard` (CB 012/013, including no-DELETE and no-TRUNCATE), `lysp_ratebook_client_terms_guard` (CB 023), `lysp_preflight_manual_review_event_append_only` (CB 017), `lysp_preflight_prebill_approval_event_append_only` (CB 024) and `lysp_preflight_guideline_source_document_retained` (CB 027).
- Workflow state is a chain of events, not an updated status column. The request, outcome and request-reference chains in CB 017/024 work this way.
- Versioned aggregates use either a `version` integer with a `previous_*_uid` chain (`ratebook_agreements`, `preflight_check.revision`, `preflight_guideline.version`) or the DR 006 `active_version_uid` pointer. They do not use in-place updates.
- `is_deleted` soft delete is not a correction mechanism for warehouse facts. DR 006 source rows are acceptable because a replaced row stays retained and `is_active` is only a pointer.
- Missing is distinct from zero. `NULL` means unknown, and a zero amount is a recorded zero (BP §2 Records).
- Money is stored as `NUMERIC(19,4)` with `currency CHAR(3)` on the same row. Currency is never inferred through a join. Conversion between currencies is a separate fact that names its FX rate, source and date.

### 1.5 Provenance columns

Every fact carries the following columns, or a documented equivalent (see §1.7).

| Column | Content |
|---|---|
| `source_type` | How the fact arrived: `MANUAL`, `FILE_IMPORT`, `RATE_IMPORT`, `PMS_SYNC`, `EBILLING_FEED`, `ENGAGEMENT_PACK`, `NEGOTIATION`, `STANDARD_CARD`, `SYSTEM`. This extends the `ratebook_rate_term.source_type` vocabulary. |
| `source_reference` | A human-readable locator: file name with sheet/row or page/clause, LEDES line, or API resource path. It never contains secrets or tokens. |
| `import_run_id` | The ingest batch or run that produced the row: `data_room_import_versions.uid`, `preflight_batch.uid`, or a PMS sync run (`pms_connector_configs.last_sync_run_uid` / `data_room_documents.source_run_uid`). `NULL` for interactive manual entry. |
| `digest` | SHA-256 of the original bytes for file-born facts (`data_room_import_versions.checksum_sha256`, `preflight_check.document_digest`, `preflight_guideline_source_document.sha256`), or of the canonical payload for API-born facts. Row-level facts also carry `content_hash` (DR 006). |
| `parser_version` | Parser or mapping version for parsed facts. This is required by R14 and BP DW03. |
| `recorded_by` | User UID, or `system:<job>` for automated writers. Four-eyes facts also carry a distinct second actor, as the existing CHECKs do: `agreed_by`/`activated_by`, `published_by <> created_by`, `confirmed_by <> recorded_by`. |

### 1.6 Ownership

Only validated application services write accepted links, adjustments, totals and approvals. Agents can propose; they never write accepted facts (BP §2). An agent proposal is its own fact type, carrying model/provider version and review state (BP DW06). It is never stored as an overwrite of the reviewed value.

### 1.7 Existing column-name equivalents

These names are accepted as-is.

| Principle column | Accepted existing names |
|---|---|
| `observed_at` | `received_at` (`preflight_check`), `uploaded_at` (`preflight_guideline_source_document`), `created_at` (`preflight_batch_item`, DR tables) |
| `recorded_at` | `recorded_at`, `created_at` (append-only tables only), `changed_at` (`preflight_guideline_request_event`), `occurred_at` (`ratebook_lifecycle_events`, which records system time) |
| `recorded_by` | `recorded_by`, `created_by`, `checked_by`, `uploaded_by`, `changed_by`, `actor_uid` |
| `source_namespace` / `source_system` / `source_id` | `system_namespace` / `source_system` / `identifier_value` (CB 007, 010); `category` / `source_key` / `source_record_id` (DR 006); `identity_namespace` / `identity_source_system` (CB 022) |
| `digest` | `checksum_sha256`, `document_digest`, `sha256`, `digest`, `content_hash` |
| `import_run_id` | `import_version_uid`, `batch_uid`, `source_run_uid` |

---

## 2. Entity catalogue

### 2.1 Target definition per entity

| # | Entity | Grain | Key | Tenant key | Source IDs | Effective time | Observed / recorded time | Provenance fields |
|---|---|---|---|---|---|---|---|---|
| 1 | **Client** | One firm-local client relationship. Attributes and external IDs are versioned separately. | `client_profile_uid` | `firm_uid` | (PMS or e-billing system, namespace, client ID) via external-ID alias rows | Alias, hierarchy and terms rows: `effective_from/to` | `recorded_at`, `superseded_at` | `source_type`, `source_reference`, `recorded_by`, `import_run_id` |
| 2 | **Entity** | One legal or billing entity under a client group. Parentage is dated. | `client_profile_uid` (role `ENTITY`) | `firm_uid` | (system, namespace, entity ID); `source_id_type='ENTITY'` | Hierarchy period `effective_from/to` | `recorded_at`, `superseded_at` | as above, plus registered name and tax ID with their source |
| 3 | **Matter** | One canonical firm-local matter, with many source aliases | `matter_uid` (target) | `firm_uid` | (PMS, namespace, matter ID); (e-billing, namespace, matter number) | Alias validity `effective_from/to`; matter open/close dates | `recorded_at`, `superseded_at` | `source_reference` (required), `correction_reason`, `recorded_by` |
| 4 | **Engagement** | One agreed engagement terms instance (letter or pack) for a matter, or for a client under a master agreement | `engagement_uid` | `firm_uid` | (`lysp`, `LYSP`, `engagement_pack_uid`) or (DMS/PMS, namespace, letter ID) | `effective_from/to` of the engagement | `observed_at` (sent/acknowledged), `recorded_at` | `source_type`, `digest` of the signed letter, `recorded_by` |
| 5 | **Rate term** | One rate layer for one subject (timekeeper/grade/all) under one agreement version, over one window | `ratebook_rate_term.uid` within `agreement_uid` + `agreement_version` | `firm_uid` | (`lysp`, `LYSP`, uid); rate file digest; client contract or panel ID | `effective_from/to` | `recorded_at`; agreement `agreed_at`, `activated_at`, `superseded_from` | `source_type`, `source_reference`, `carried_from_uid`, `recorded_by` |
| 6 | **Timekeeper** | One person as known to the firm, with dated grade, office and status, plus aliases per source | `timekeeper_uid` (target) | `firm_uid` | (PMS user ID, e-billing timekeeper ID, invoice `timekeeper_id`) | Grade and employment `effective_from/to`; approval window per agreement | `recorded_at`, `superseded_at` | `source_type`, `source_reference`, `recorded_by` |
| 7 | **Guideline / rule** | Guideline version per client, and rule per version | `preflight_guideline.uid` + rule key | `firm_uid` | Client source document (`sha256`), page and clause; platform pack ID | `effective_from/to` | `created_at`, `published_at` | `source_document_uid`, clause, `created_by`/`published_by` |
| 8 | **Invoice line** | One billed line on one invoice revision | (`check_uid`, `line_number`) | `firm_uid` | `line_reference` verbatim; LEDES `LINE_ITEM_NUMBER`; source time-entry ID | `service_date` | Revision `received_at`, `recorded_at` | `digest` of the revision file, `parser_version`, `source_reference` (row) |
| 9 | **Check / revision** | One evaluation of one invoice file revision | `preflight_check.uid`; (`invoice_uid`, `revision`) | `firm_uid` | (`invoice_reference`, `client_profile_uid`); submitted identity triple | Service dates in lines; evidence as-of | `received_at`, `recorded_at` | `source`, `document_digest`, `batch_uid`, `parser_version`, `checked_by` |
| 10 | **Approval** | One approval-workflow event (request or outcome) | Event `uid` plus `request_event_uid` chain | `firm_uid` | External PO or approval reference | `due_on`; when the external approval was given | `recorded_at`, `event_sequence` | `reference`, `evidence_note` (plus an evidence document digest), `recorded_by` |
| 11 | **Submission** | One submission of one invoice revision to the client or platform | Event `uid` | `firm_uid` | Platform submission or confirmation ID | `occurred_on` / `occurred_at` | `observed_at`, `recorded_at` | `source_type` (`MANUAL`/`EBILLING_FEED`), `source_reference`, `recorded_by` |
| 12 | **Response** | One client or platform decision (first response, accepted, rejected, appealed) on a submission | Event `uid` | `firm_uid` | Platform response or transaction ID | `occurred_on` | `observed_at`, `recorded_at` | `source_type`, reason code and text, `source_reference` |
| 13 | **Reduction** | One reduction amount, at invoice level or attributed to lines | Event `uid` (plus line allocations) | `firm_uid` | Platform adjustment ID | `occurred_on` | `observed_at`, `recorded_at` | `currency`, `reason_code`, `source_reference` |
| 14 | **Payment** | One cash movement: receipt, partial, reversal or refund, allocated to invoices | Event `uid` | `firm_uid` | Bank, PMS or receipt transaction ID; remittance reference | Value date `occurred_on` | `observed_at`, `recorded_at` | `currency`, FX rate, source and date, `idempotency_key`, `source_reference` |

### 2.2 Where each entity lives today, and the gap

| # | Entity | Status | Where it lives today (exact tables and columns) | Gap |
|---|---|---|---|---|
| 1 | Client | **Partial** | `client_profiles` (FIRM 003): `uid`, `firm_uid`, `name`, `type`, `tier`, `country`, `created_at/updated_at`, `version`, `is_deleted`; `UNIQUE (firm_uid, uid)` added in CB 007. `ratebook_client_external_id` (CB 007/009): `system_namespace` ∈ {PMS, EBILLING}, `source_system`, `identifier_type='CLIENT'`, `identifier_value`, `effective_from/to`, `source_reference`, `recorded_by/at`, `superseded_by/at`, with an overlap trigger. Dated terms: `ratebook_client_billing_coverage`, `ratebook_client_approval_requirement`, `ratebook_client_missing_term_reason` (CB 007/023; append-only). Import side: free-text `client_name` in `past_matter_records`, `billing_history_records`, `rate_card_history_records` (DR 001). | `client_profiles` is mutable: name, type and tier are overwritten with no history, and the table has no `source_type` or import run. Imported `client_name` strings are not resolved to `client_profile_uid`. Clio contacts are not imported (C04). `matter_access_restrictions.restricted_client_name` is keyed by name, not UID. |
| 2 | Entity | **Partial** | Modelled as a `client_profiles` row. `ratebook_client_hierarchy.parent_client_profile_uid` holds dated parentage (`effective_from/to`, `source_reference`, `change_reason`, `superseded_*`). `ratebook_client_external_id.identifier_type='ENTITY'`. `preflight_guideline_request.entity_profile_uid` (CB 014). The per-revision resolved entity is in `preflight_check.detail` JSONB (`identity.resolvedEntityProfileUid`, `entityIdentifier`). | No role discriminator (group or legal entity) on `client_profiles`. No registered name, tax/VAT ID or jurisdiction, which R15 entity/tax checks need. Entity is absent from `ratebook_agreements`, `preflight_invoice` and outcomes; it appears only in check JSON. |
| 3 | Matter | **Partial** | No canonical matter table. Identity is the string triple (`firm_uid`, `client_profile_uid`, `matter_reference`). `ratebook_matter_identity_mapping` (CB 010–013): (`system_namespace`, `source_system`, `identifier_value`) → (`client_profile_uid`, `matter_reference`), with `effective_from/to`, `source_reference NOT NULL`, `recorded_by/at`, `superseded_by/at`, `correction_reason`, immutability, no DELETE or TRUNCATE, and a write fence. The submitted and resolved matter is stored per revision in `preflight_check.detail` (`matterIdentifier`, `matterMappingUid`, `resolvedMatterReference`). Data-room: `past_matter_records` (`matter_reference`, practice, `matter_start_date`/`matter_end_date`, `outcome`, `raw_row_data`); `matter_reference` on `time_entry_records` and `billing_history_records`. Free-text `matter_reference` on `ratebook_agreements`, `preflight_check` and `preflight_guideline_request`. | Missing: a canonical `matter_uid` with aliases, split, merge and undo (DW04, R01). `matter_reference` is not a foreign key anywhere. Open and close dates exist only in unversioned imports. `past_matter_records` and `billing_history_records` lack `source_row_uid` (DR 006 wired only `time_entry_records`). The Clio matter directory is not imported (C04). |
| 4 | Engagement | **Partial (weak)** | `engagement_packs` (negotiation 005): `uid`, `firm_uid`, `negotiation_uid`, `client_profile_uid`, `matter_title` (text), `currency`, `agreed_gross_fees`, `rate_schedule_json`, `generated_at/by_email`, `sent_at/by_email`, `acknowledged_at/by_email`, mutable (`updated_at`, `version`, `is_deleted`). Linked from `ratebook_agreements.engagement_pack_uid` + `negotiation_uid` when `source='ENGAGEMENT_PACK'`, and from lifecycle action `IMPORTED_FROM_ENGAGEMENT`. | No engagement record exists for `MANUAL`/`RATE_IMPORT` agreements or for letters signed outside Lysp. There is no external letter ID, no `effective_from/to`, no signed-document digest and no matter link (only `matter_title` text). The rows are mutable. |
| 5 | Rate term | **Covered** | `ratebook_agreements` (CB 001): `agreement_version` + `previous_agreement_uid` chain, `currency`, `effective_from/to`, `superseded_from`, `status`, four-eyes `agreed_by/at` ≠ `activated_by/at`, `source` ∈ {MANUAL, ENGAGEMENT_PACK, RATE_IMPORT}, `external_client_number`, `matter_reference`. `ratebook_rate_term` (CB 025): `term_type`, `subject_type`, `subject`, `rate`/`discount_percent`, `currency`, `effective_from/to`, `source_type` ∈ {MANUAL, RATE_IMPORT, NEGOTIATION, STANDARD_CARD}, `source_reference`, `carried_from_uid`, `recorded_by/at`; overlap and freeze trigger. `ratebook_lifecycle_events` (CB 003/019/025): `terms_snapshot` on AGREED/ACTIVATED, and `source_reference` holding the rate-file digest, scope and name for `IMPORTED_FROM_RATE_FILE`. | Minor. Base `timekeeper_rates`/`grade_rates` are JSONB on the agreement, not rows, so they have no per-rate provenance. The rate-file digest is embedded in `source_reference` text, not a typed `digest` column. The standard rate card (`rate_cards`/`rate_card_entries`, FIRM 003) is mutable with no history. There is no client-side contract or panel source ID. |
| 6 | Timekeeper | **Partial** | No timekeeper master. Dated approval per agreement: `ratebook_approved_timekeeper` (CB 021): `timekeeper_id` (verbatim external ID), `display_name` (never matched), `grade`, `agreed_rate`, `effective_from/to`, `end_reason`, `supersedes_timekeeper_id`, `source_reference`, `created_by/at`, `ended_by/at`. Legacy JSONB: `ratebook_agreements.approved_timekeeper_ids`, `timekeeper_rates` keys. `ratebook_rate_term.subject` when `subject_type='TIMEKEEPER'`. Invoice lines: `timekeeperId` in `preflight_check.detail`. Grade dimension: `fee_earner_levels` (FIRM 003/008, `cost_rate`). | Missing: a timekeeper dimension with source aliases (PMS user ID, e-billing timekeeper ID), dated grade and office history, and employment dates. `time_entry_records` has only `fee_earner_name` and `fee_earner_level_code`, with no timekeeper ID; the Clio user ID survives only in `raw_row_data`. The same person cannot be joined across Ratebook, Preflight and time history. |
| 7 | Guideline / rule | **Covered** (version grain) | `preflight_guideline` (CB 002/015): `version`, `effective_from/to`, `rules` JSONB array (each rule cites a document and clause), `created_by/at`, `published_by/at` (≠ creator), `UNIQUE (firm_uid, uid)`. `preflight_guideline_source_document` (CB 004/027): `file_uid`, `original_file_name`, `sha256`, `page_count`, `uploaded_by/at`; retention trigger. Request workflow: `preflight_guideline_request` + `preflight_guideline_request_event` (CB 014–016), including `client_response_at`, `coverage_from/to` and `linked_guideline_uid`. `preflight_guideline_client`. | Rules live inside JSONB. `rule_uid` (used by `preflight_manual_review_event.rule_uid`) has no foreign key and no per-rule effective window. Scope is the client only, with no entity, matter or platform scope. There is no source identity for platform packs (R15), and no extraction/parser or AI-policy version (R10–R12). |
| 8 | Invoice line | **Missing** (JSONB only) | Lines exist only inside `preflight_check.detail` JSONB as `CheckLine`: `lineNumber`, `lineReference`, `serviceDate`, `timekeeperId`, `grade`, `hours`, `unitRate`, `taskCode`, `amount`, agreement reference, `agreedRate`, `rateSource`, `timekeeperApproved`. The invoice header is `preflight_invoice` (`firm_uid`, `client_profile_uid`, `invoice_reference`, `currency`, `last_revision`). Import-side headers: `billing_history_records` (`invoice_number`, `invoice_date`, `total_amount`, `paid_amount`, `outstanding_amount`) and `time_entry_records` (time/WIP, `is_billed`). | No relational line fact. Missing: a table keyed by `firm_uid` + (`check_uid`, `line_number`), with `line_reference` verbatim, foreign keys to matter, timekeeper and rate term, tax/disbursement/fee type, and LEDES fields (R14). Line-level reductions cannot be attributed. The original invoice bytes are not retained; only the digest is, and `preflight_batch` says file bytes are never stored. |
| 9 | Check / revision | **Partial** | `preflight_check` (CB 002/008): `uid`, `invoice_uid`, `previous_check_uid`, `revision` (chain unique), `matter_reference`, `source` (default `CSV`), `document_digest`, `checked_by`, `received_at`, `summary`/`detail` JSONB (lines, findings, `coverageSnapshots`, identity snapshot with `confirmedBy/At`), `billing_route`, `billing_platform`. Run provenance: `preflight_batch` and `preflight_batch_item` (CB 022: `firm_uid`, `file_name`, `digest`, `size_bytes`, `status`, `reason_code`, `check_uid`). Revision carry-forward: `preflight_manual_review_event.revision_check_uid` (CB 026). | No `firm_uid` column: the tenant comes only through `preflight_invoice`, and `preflight_check_recent_idx` is not firm-scoped. No `parser_version`. The `batch_uid` link is one-way (from the item to the check). The evidence as-of time is implicit (`received_at`). |
| 10 | Approval | **Covered** | `preflight_prebill_approval_event` (CB 024): append-only, `firm_uid`, `invoice_uid`, `check_uid`, `request_event_uid` chain (one outcome per request), `approval_type` ∈ {PO, CLIENT_APPROVAL, UNBILLED_TIME}, `approver_uid`/`approver_contact`, `due_on`, `amount` + `currency`, `reference`, `evidence_note`, `reason`, `recorded_by/at`, `event_sequence`. Related: `preflight_manual_review_event` (CB 017/018/020/026: reviews, partner exceptions with `conditions`/`expires_on`, carry or invalidate across revisions); `ratebook_lifecycle_events` (AGREED/ACTIVATED); `ratebook_client_billing_coverage.confirmed_by/at`; `scenario_stage_decisions` (pricing 011). | Minor. External client approvals record only `recorded_at`, with no business `occurred_on` for when the client actually approved. Evidence is free text, with no document UID or digest. `scenario_stage_decisions` is mutable (`updated_at`, `is_deleted`, `TIMESTAMP` without TZ). |
| 11 | Submission | **Partial** | `preflight_outcome` with `event_type='SUBMITTED'` (CB 002): `invoice_uid`, `check_uid` (the revision submitted), `occurred_on` DATE, `source` (default `MANUAL`), `recorded_by/at`; deduplicated by `uq_preflight_non_payment_event_deduplication` (CB 005). The route and platform are on the check (`billing_route`, `billing_platform`). | No `firm_uid`. No platform submission or confirmation ID, no `observed_at` and no `source_reference`. A resubmission is not a distinct type: two `SUBMITTED` events on the same day for the same invoice collide on the dedupe index. Date-only precision. |
| 12 | Response | **Partial** | `preflight_outcome` `event_type` ∈ {FIRST_RESPONSE, ACCEPTED, REJECTED}, with the same columns as Submission. `preflight-reports.md` states that "preflight_outcome stores no client reason". | No `firm_uid`, no reason code or response text, no platform response ID and no line-level response or adjustment. Appeal and partial acceptance are not modelled. |
| 13 | Reduction | **Partial** | `preflight_outcome` `event_type='REDUCED'`, `reduction_amount NUMERIC(14,4) > 0` (CB 002/003). Currency is implicit via `preflight_invoice.currency`. | No `firm_uid` and no `currency` column. No line attribution, reason code or platform adjustment ID. A client reduction is not distinguished from an internal write-down or write-off (R23). The precision differs from the rest of the model: `NUMERIC(14,4)` versus `(19,4)`. |
| 14 | Payment | **Partial** | `preflight_outcome` `event_type='PAYMENT_RECEIVED'`, `payment_amount > 0` (CB 003), `idempotency_key` required with a partial unique index per invoice (CB 005/006), `occurred_on`. Import side: `billing_history_records.paid_amount`, `outstanding_amount`, `payment_status`, `days_to_payment` (no source-row identity). FX: `exchange_rates` (FIRM 005/011: `base_currency`, `quote_currency`, `rate`, `as_of_date`, `source` ∈ MANUAL/ECB sync), not linked to any payment. | For R22: no `firm_uid`. No payment `currency`; it is implicitly the invoice currency, so a cross-currency receipt cannot be recorded. No FX rate, source or date applied. No reversal or refund event, no allocation across invoices, and no external transaction or remittance ID: `idempotency_key` is retry identity, not source identity. No `observed_at`. Paid and outstanding imports are not reconciled to Preflight payments. |

### 2.3 Shared infrastructure (all entities)

| Concern | Lives today | Gap |
|---|---|---|
| Import run, file version, row provenance | DR 006: `data_room_source_identities` (`UNIQUE (firm_uid, dataset_uid, category, source_key)`, `active_version_uid`); `data_room_import_versions` (`checksum_sha256`, `version_number`, `import_mode`, `status`, `requested_by`/`published_by`/`rolled_back_by`, `previous_version_uid`, row counters, `published_at`, `rolled_back_at`); `data_room_source_rows` (`row_locator`, `source_record_id`, `content_hash`, `decision`, `is_active`, `supersedes_source_row_uid`, `target_record_uid`, `raw_row_data`); `time_entry_records.source_row_uid`; `processing_logs.import_version_uid`. | The identity path is wired for `TIME_ENTRIES` only (`source-import-identity.md`). `past_matter_records`, `billing_history_records` and `rate_card_history_records` have no `source_row_uid`. No `parser_version`. The feature doc says PostgreSQL verification is still pending. |
| PMS connector runs | `pms_connector_configs` (DR 003/011: `system_type`, `last_sync_run_uid`); `clio_manage_connections` (DR 007: `firm_uid`, `dataset_uid`, `region`, `clio_user_id`); `data_room_documents.source_run_uid` (DR 011). | No durable sync-run table: there is one `last_sync_run_uid` and no history (C05). Clio imports only time-entry activities (C04). |
| Access | `matter_access_restrictions` (DR 004) | Keyed by `restricted_client_name`, not `client_profile_uid`/`matter_uid`. |

---

## 3. Relationships

Tables marked `*_TARGET` do not exist yet. They are named for the gap list in §4.

```mermaid
erDiagram
    FIRM ||--o{ CLIENT_PROFILE : "firm_uid"
    CLIENT_PROFILE ||--o{ CLIENT_EXTERNAL_ID : "source aliases (CLIENT/ENTITY)"
    CLIENT_PROFILE ||--o{ CLIENT_HIERARCHY : "child"
    CLIENT_PROFILE ||--o{ CLIENT_HIERARCHY : "parent (entity -> group)"
    CLIENT_PROFILE ||--o{ CLIENT_TERMS : "coverage / approval req / missing reason"
    CLIENT_PROFILE ||--o{ MATTER_TARGET : "owns"
    MATTER_TARGET ||--o{ MATTER_IDENTITY_MAPPING : "source aliases"
    CLIENT_PROFILE ||--o{ MATTER_IDENTITY_MAPPING : "client_profile_uid"
    MATTER_TARGET ||--o{ ENGAGEMENT : "engaged under"
    ENGAGEMENT ||--o{ RATEBOOK_AGREEMENT : "engagement_pack_uid"
    CLIENT_PROFILE ||--o{ RATEBOOK_AGREEMENT : "client_profile_uid + matter_reference"
    RATEBOOK_AGREEMENT ||--o| RATEBOOK_AGREEMENT : "previous_agreement_uid"
    RATEBOOK_AGREEMENT ||--o{ RATE_TERM : "agreement_uid"
    RATEBOOK_AGREEMENT ||--o{ APPROVED_TIMEKEEPER : "agreement_uid"
    RATEBOOK_AGREEMENT ||--o{ LIFECYCLE_EVENT : "agreement_uid"
    TIMEKEEPER_TARGET ||--o{ APPROVED_TIMEKEEPER : "timekeeper_id alias"
    TIMEKEEPER_TARGET ||--o{ TIME_ENTRY : "fee earner"
    CLIENT_PROFILE ||--o{ GUIDELINE : "client_profile_uid"
    GUIDELINE ||--o{ GUIDELINE_RULE_TARGET : "rules JSONB today"
    GUIDELINE_SOURCE_DOC ||--o{ GUIDELINE_RULE_TARGET : "page + clause"
    CLIENT_PROFILE ||--o{ INVOICE : "client_profile_uid"
    INVOICE ||--|{ CHECK_REVISION : "invoice_uid, revision"
    CHECK_REVISION ||--o| CHECK_REVISION : "previous_check_uid"
    BATCH ||--o{ BATCH_ITEM : "batch_uid"
    BATCH_ITEM }o--o| CHECK_REVISION : "check_uid"
    CHECK_REVISION ||--o{ INVOICE_LINE_TARGET : "detail.lines today"
    INVOICE_LINE_TARGET }o--o| RATE_TERM : "agreedRate source"
    INVOICE_LINE_TARGET }o--o| TIMEKEEPER_TARGET : "timekeeperId"
    INVOICE_LINE_TARGET }o--o| MATTER_TARGET : "resolved matter"
    CHECK_REVISION ||--o{ MANUAL_REVIEW_EVENT : "check_uid (rule_uid)"
    CHECK_REVISION ||--o{ PREBILL_APPROVAL_EVENT : "invoice_uid + check_uid"
    CHECK_REVISION ||--o{ OUTCOME_EVENT : "SUBMITTED / RESPONSE / REDUCED / PAYMENT"
    OUTCOME_EVENT }o--o| FX_RATE : "conversion (target)"
    SOURCE_IDENTITY ||--o{ IMPORT_VERSION : "source_identity_uid"
    IMPORT_VERSION ||--o{ SOURCE_ROW : "import_version_uid"
    SOURCE_ROW ||--o| TIME_ENTRY : "source_row_uid"
    SOURCE_ROW ||--o| SOURCE_ROW : "supersedes_source_row_uid"

    CLIENT_PROFILE {
        string firm_uid
        string uid PK
        string name
    }
    CLIENT_EXTERNAL_ID {
        string firm_uid
        string system_namespace
        string source_system
        string identifier_value
        date effective_from
        timestamptz recorded_at
        timestamptz superseded_at
    }
    MATTER_IDENTITY_MAPPING {
        string firm_uid
        string system_namespace
        string source_system
        string identifier_value
        string matter_reference
        date effective_from
        string source_reference
        timestamptz superseded_at
    }
    RATE_TERM {
        string firm_uid
        string agreement_uid FK
        string term_type
        string subject
        decimal rate
        string currency
        date effective_from
        string source_type
        string source_reference
        timestamptz recorded_at
    }
    CHECK_REVISION {
        string uid PK
        string invoice_uid FK
        int revision
        string document_digest
        timestamptz received_at
        jsonb detail
    }
    OUTCOME_EVENT {
        string uid PK
        string invoice_uid FK
        string check_uid FK
        string event_type
        date occurred_on
        decimal reduction_amount
        decimal payment_amount
        string idempotency_key
        timestamptz recorded_at
    }
    PREBILL_APPROVAL_EVENT {
        string firm_uid
        string uid PK
        string request_event_uid
        string approval_type
        string reference
        timestamptz recorded_at
    }
    SOURCE_ROW {
        string firm_uid
        string row_locator
        string source_record_id
        string content_hash
        boolean is_active
    }
```

---

## 4. Gap list (prioritised)

**P0** blocks the G4 outcome gate (R21–R23) or breaks a stated R13 principle. **P1** is needed for reconciled history (DW03–DW05) and the internal flows (R24). **P2** is hardening.

| # | Pri | Gap | Entities | Proposed change (additive Liquibase only) | Tracker |
|---|---|---|---|---|---|
| G1 | P0 | `preflight_check` and `preflight_outcome` have no `firm_uid`; their tenant comes only through `preflight_invoice` | Check/revision; submission, response, reduction, payment | Add `firm_uid`. Backfill it from `preflight_invoice`, set `NOT NULL`, add `UNIQUE (firm_uid, uid)` and composite FKs, and make `preflight_check_recent_idx` firm-led. | R13, R28 (cross-firm tests), R21 |
| G2 | P0 | Outcome events have no source identity or observed time: no platform submission, response or adjustment ID; `source` is only `MANUAL` | Submission, response, reduction, payment | Add to `preflight_outcome`: `source_namespace`, `source_system`, `source_transaction_id` (verbatim; unique per firm and system when present), `source_reference`, `observed_at`, `import_run_id`. `idempotency_key` stays as retry identity. | **R21**, R25 (e-billing feeds), DW05 |
| G3 | P0 | A payment has no currency of its own, no FX, no reversal or refund, no allocation and no remittance ID | Payment | Add to `preflight_outcome`: `currency CHAR(3)` (backfilled from the invoice); new event types `PAYMENT_REVERSED` and `REFUND_ISSUED`; `fx_rate`, `fx_rate_source` (ECB, MANUAL, BANK), `fx_rate_date`, `settled_amount_invoice_ccy`, or an FK to `exchange_rates.uid`. Add a `payment_allocation` table for one receipt across many invoices. Label paid or realized amounts only from reconciled events. | **R22**, DW05, DW09 |
| G4 | P0 | Invoice lines exist only as `preflight_check.detail` JSONB | Invoice line; reduction (line attribution) | New append-only `preflight_invoice_line` (`firm_uid`, `check_uid`, `line_number`, `line_reference` verbatim, `service_date`, `timekeeper_id` verbatim, `grade`, `hours`, `unit_rate`, `amount`, `currency`, `task_code`, `line_type` fee/expense/tax, resolved `agreement_uid`/`rate_term_uid`, `parser_version`, `source_reference`). Write it on check creation, and backfill from JSONB in resumable batches. | **R14**, R21, R23, R15 |
| G5 | P0 | Responses carry no reason; reductions carry no currency, reason or write-down distinction | Response, reduction | Add `reason_code`, `reason_text` and `currency` to `preflight_outcome`, plus `reduction_kind` (CLIENT_REDUCTION, WRITE_DOWN, WRITE_OFF). Add a `preflight_outcome_line` allocation table that references G4. Widen `reduction_amount`/`payment_amount` to `NUMERIC(19,4)`. | **R23**, R21, R20 (reports currently "ESTIMATE" association only) |
| G6 | P0 | Resubmission cannot be recorded: a second `SUBMITTED` event on the same day for the same invoice collides on `uq_preflight_non_payment_event_deduplication` | Submission | Make the dedupe key `(firm_uid, invoice_uid, event_type, check_uid, source_transaction_id or occurred_on)`, or add `RESUBMITTED` and key it on `check_uid`. | R21, R14 (resubmitted bills) |
| G7 | P1 | No canonical matter; `matter_reference` is free text everywhere | Matter | New `warehouse_matter` (`firm_uid`, `matter_uid`, `client_profile_uid`, practice, `opened_on`, `closed_on`, versioned) plus a `matter_uid` column on `ratebook_matter_identity_mapping` and the source tables. Split, merge and undo with history; auto-link only unique exact identities. | **DW04**, R01, C04 |
| G8 | P1 | No timekeeper dimension; time entries carry no timekeeper ID | Timekeeper | New `warehouse_timekeeper` plus `warehouse_timekeeper_alias` (source triple, effective-dated, append-only) and dated grade history. Add `timekeeper_source_id` (verbatim) to `time_entry_records`. Resolve `ratebook_approved_timekeeper.timekeeper_id` through the alias table without rewriting it. | R02, R03, R23, C04, DW06 |
| G9 | P1 | DR 006 identity is wired for `TIME_ENTRIES` only | Matter, client, payment (imports) | Add `source_row_uid` to `past_matter_records`, `billing_history_records` and `rate_card_history_records`, and route those processors and the Clio sync through the same identity/version path. Add `parser_version` to `data_room_import_versions`. | **DW03**, DW05, C04, C05, R25 |
| G10 | P1 | Engagement is not a first-class, dated fact | Engagement | New append-only `warehouse_engagement` (`firm_uid`, `engagement_uid`, `matter_uid`, `client_profile_uid`, source triple, where an engagement pack is the `LYSP` source, `effective_from/to`, `acknowledged_at`, signed-letter `digest`). Link `ratebook_agreements.engagement_uid` for every agreement source. | **R24 (a)**, DW08, DW09 |
| G11 | P1 | No durable PMS sync-run history | All imported entities | New `pms_sync_run` (`firm_uid`, `run_uid`, `connector_uid`, `started_at`, `finished_at`, `status`, counts, cursor). `source_run_uid` and `last_sync_run_uid` become foreign keys to it. | C05, R25, DW03 |
| G12 | P2 | Client and entity attributes are mutable, and entity lacks legal attributes | Client, entity | Add `client_profile_version` (append-only snapshots of name, type and tier with `recorded_at`/`superseded_at`) and `entity_role`, `registered_name`, `tax_id`, `jurisdiction` with source. | R01, I01, R15 (entity/tax checks) |
| G13 | P2 | Mixed time types and `firm_uid` widths: DR/FIRM use `TIMESTAMP` without a time zone, and `firm_uid` is 30, 128 or 255 characters | All | New tables use `TIMESTAMPTZ` and `VARCHAR(30)`. Document existing DR timestamps as UTC, and add `*_tz` columns where they feed facts. | R13, R28 |
| G14 | P2 | Guideline rules are not row-level, have no platform-pack source and no extraction version | Guideline/rule | New `preflight_guideline_rule` (`firm_uid`, `guideline_uid`, `rule_key`, `source_document_uid`, page, clause, rule effective window, `extraction_version`). FK `preflight_manual_review_event.rule_uid` to it (finding-key events excepted). | R15, R10, R11, R12, R27 |
| G15 | P2 | Approval evidence is free text; external approvals have no business time; pricing stage decisions are mutable | Approval | Add `occurred_on` and `evidence_document_uid`/`digest` to `preflight_prebill_approval_event` (as new columns; the append-only trigger is unaffected). Make `scenario_stage_decisions` append-only. | R18, R35, DW08 |
| G16 | P2 | Base rates are in JSONB, the rate-file digest is in text, and the standard rate card is mutable | Rate term | Typed `digest` and `import_run_id` on `ratebook_lifecycle_events`. Version `rate_cards` (effective-dated, append-only). | R02, R05 |
| G17 | P2 | Access restrictions are keyed by client name | Client, matter | Add `client_profile_uid` and `matter_uid` to `matter_access_restrictions`, keeping the name for audit. | DW07, R26 |

### Top gaps in one line each

1. **G1/G2.** The outcome and check tables break the tenant rule, and submissions, responses and payments have no source transaction ID or observed time. R21 cannot reconcile using stable source IDs.
2. **G3.** Payments have no currency of their own, no FX source or date, and no reversal or refund. R22 is blocked.
3. **G4/G5.** Invoice lines exist only as JSONB, and reductions have no reason, currency or line attribution. R23 realization and write-off measures cannot be derived from verified events.
4. **G7/G8.** There is no canonical matter and no timekeeper dimension. Cross-module joins (Ratebook ↔ Preflight ↔ time history) rely on free-text `matter_reference` and `timekeeper_id` (DW04, R01, R03).
5. **G9/G10.** The DW03 identity path covers time entries only, and engagement is not a dated fact (DW03/DW05, R24 (a)).

### Notes for the tracker

- R13 now has evidence: this file. The r38 crosswalk (finding 13) noted that DR 006 exists but was not linked to R13. This catalogue links it under §2.3.
- None of the proposed changes rewrites existing rows or columns. Each one is additive and can be shipped as its own ticket, using the next unused CB or DR changeset number (CB 028+, DR 012+).
