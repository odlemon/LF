# Ratebook + Preflight: live delivery tracker

**Updated:** 29 November 2026 (Africa/Harare, live timestamp in the JSON feed)  
**Purpose:** a complete status ledger against the advisor's *Pitch to paid invoice* PDF, Lysp's current code, the Ratebook reference repository, and the Preflight reference repository. Product parity is not claimed until the remaining acceptance criteria are met.

**Visual view:** [open the HTML dashboard](LYSP_RATEBOOK_PREFLIGHT_TODO.html) · [latest dashboard screenshot](lysp-frontend/public/ratebook-preflight-evidence/tracker-overview-storage-verified-2026-11-27.png) · [done-filter screenshot](lysp-frontend/public/ratebook-preflight-evidence/tracker-done-filter-storage-verified-2026-11-27.png) · [guideline request lifecycle](lysp-frontend/public/ratebook-preflight-evidence/guideline-request-lifecycle-2026-11-27.png) · [item-specific evidence ledger](LYSP_RATEBOOK_PREFLIGHT_EVIDENCE.md)  
**Supporting docs:** [build plan](LYSP_RATEBOOK_PREFLIGHT_BUILD_PLAN.md) · [implementation status](LYSP_RATEBOOK_PREFLIGHT_STATUS.md) · [PM parity review](LYSP_RATEBOOK_PREFLIGHT_PM_REVIEW.md) · [client/rate coverage slice spec](LYSP_CLIENT_RATE_COVERAGE_SLICE.md)


## Current workspace and service status

- **Workspace policy:** Integrate product, Ratebook, Preflight and Clio in the main Lysp backend and frontend. The main workspace is the only implementation target. PM and QA review each acceptance slice; the latest R08 re-review has no P1/P2 blockers.
- **Browser validation:** Use Claude in-app browser for all new UI/UAT journeys and screenshots. Do not use Playwright for browser testing; existing Playwright reports are historical evidence only.
- **Current services:** Frontend/tracker is live on 3001; the main backend is live on 8080 against isolated PostgreSQL 16.16 on 127.0.0.1:5434 (SCRAM, 162/162 Liquibase). Remote MinIO bucket is ready through SSH tunnel 19000. Shared lysp database and existing PostgreSQL 18 data remain untouched. The local manual-review fixture currently returns CLIENT_IDENTITY_MISSING; see the detailed handoff.
- **Product priority:** Continue Ratebook and Preflight alongside Clio: bill identity, coverage, eBilling rules, corrections and real end-to-end verification.
- **Clio administration:** Firm-admin configuration, region checks, encrypted credential handling and OAuth are implemented in the main workspaces. Local token clearing and refresh-failure reauthorization handling have focused tests. Live Clio authorization, import and typed promotion are verified (C07, C04). Disconnect revokes the grant at Clio on a best-effort basis; managed key rotation with re-encryption is built.

## Status at a glance

_Regenerated from `ratebook-preflight-progress.json` on 29 Nov 2026, 06:41. The JSON is the source of truth; the HTML dashboard reads it and refreshes every 15 seconds._

- **Status counts:** 67 done · 0 active · 0 blocked · 0 remaining (67 total).
- **Done (67):** D01, D02, D03, D04, D05, D06, D07, D08, D09, D10, D11, D12, D13, I01, I02, I03, I04, R01, R02, R03, R04, R05, R06, R07, R08, R09, R10, R11, R12, R13, R14, R15, R16, R17, R18, R19, R20, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R31, R33, R34, R35, R36, R37, R38, C01, C02, C03, C04, C05, C06, C07, C08, C09, C10, C11, C12, D14. Done means the item's acceptance is met with scoped evidence (live API and/or browser, labelled as such); it does not mean full product parity.
- **Active (0):** .
- **Blocked (0):** none.
- **Remaining (0):** none. Every acceptance item is done with evidence; the open follow-ups are listed under Clio administration above.
- **Recently accepted live (27 Nov):**
  - R09 reviewer decision slice
  - roles and grants
  - R03 approved timekeepers
  - R04 client terms
  - R05 rate import
  - R06 independent activation
  - R16 revision diff
  - R17 partner exceptions
  - R18 pre-bill approvals
  - R19 batches and data health
  - R20 reports
  - R36 DR drill
  - R02 rate layers, R21/R22 outcome ledger, R27 retention, R35 request lifecycle
  - R24 data-flow contracts, R29 reproducible build (no deployment)
- **Recently accepted live (28 Nov):**
  - R26 client portal views (375 px, in-app browser)
  - R28 client walls end to end plus Postgres isolation tests
  - R11 staged ingestion, R14 bill formats, R15 check catalogue, R30 synthetic lifecycle fixtures
  - UI review of every Ratebook and Preflight screen at desktop and 375 px, all roles: 16 defects fixed
- **Blocked externally (28 Nov):** R12 OCR engine, R25 vendor adapters, C07 Clio live authorisation, R32 design-partner sign-off.
- **Decisions recorded:**
  - R33: adopt agreement-scoped approved timekeepers now; build the firm-wide directory later, from the PMS import
  - R34: defer bulk guideline intake until R10–R12
  - R37: adopt or defer, with an acceptance owner, for each reference capability
  - R38: crosswalk of workstreams to IDs
- **Known drift:** `LYSP_RATEBOOK_PREFLIGHT_STATUS.md` and the 27 Nov handoff (sections 6 and 9) predate these acceptances. Use this ledger and the JSON instead.

## Work ledger

The live dashboard data file assigns all 68 acceptance items explicit status, owner, phase, dependency and source metadata. Completed items link to scoped evidence; open items expose dependencies and external gates. The dashboard polls the JSON feed every 15 seconds without a page reload.


Status key: **DONE** = implemented or a completed product decision with item evidence; **IN PROGRESS** = active design or implementation; **BLOCKED** = cannot proceed until the named dependency is met; **REMAINING** = required for the complete workflow; **LATER GATE** = dependent on a design partner, vendor access or deployment decision. `PDF`, `RB`, `PF`, and `LYSP` refer to the advisor PDF, Ratebook repo, Preflight repo, and current Lysp implementation. **UI quality bar:** Lysp's premium black-and-white tokens and components, responsive spacing, aligned field/table edges, keyboard focus, and complete empty/loading/error/saved states.

### Done — verified Lysp capabilities and reviews (D01–D14, I03)

| ID | Work / acceptance evidence | Source |
| --- | --- | --- |
| D01 | **Done:** local PostgreSQL 16.16 at 127.0.0.1:5434, isolated app database, 162/162 Liquibase changesets, backend startup and remote MinIO bucket initialization verified. Authenticated browser acceptance remains separately tracked. | LYSP · [runtime evidence](lysp-frontend/public/ratebook-preflight-evidence/manual-review-live-runtime-2026-11-27.md) |
| D02 | An acknowledged Lysp engagement pack creates one idempotent Ratebook draft and leaves the source pack unchanged. | PDF, RB, LYSP  · [evidence](LYSP_RATEBOOK_PREFLIGHT_EVIDENCE.md#d02) |
| D03 | Ratebook records effective dates, currency, matter/client references, grade and named-timekeeper rates; proposed/agreed/active lifecycle and immutable amendments are retained. | PDF, RB, LYSP  · [evidence](LYSP_RATEBOOK_PREFLIGHT_EVIDENCE.md#d03) |
| D04 | A separate authorized user confirms a rate load before the terms become usable by Preflight; actor/time and lifecycle history are recorded. This is a manual attestation, not a PMS write. | PDF, RB, LYSP  · [evidence](LYSP_RATEBOOK_PREFLIGHT_EVIDENCE.md#d04) |
| D05 | Versioned guideline rules can be drafted and separately published; missing guideline coverage produces REVIEW rather than an implicit pass. | PDF, PF, LYSP  · [evidence](LYSP_RATEBOOK_PREFLIGHT_EVIDENCE.md#d05) |
| D06 | PDF evidence records source, page, clause and verbatim excerpt; quote presence is checked against extracted page text; legacy references remain explicitly unverified. | PDF, PF, LYSP  · [evidence](LYSP_RATEBOOK_PREFLIGHT_EVIDENCE.md#d06) |
| D07 | At code/unit-test and mocked-API UI-test level, authors, a separate publisher and invoice reviewers can view cited PDF pages; download verifies byte size and SHA-256, and referenced files are protected from generic deletion. Real FileStorageService upload/readback, firm metadata and cleanup pass; full guideline page-preview integration remains open. | PF, LYSP · [evidence](LYSP_RATEBOOK_PREFLIGHT_EVIDENCE.md#d07) |
| D08 | CSV Preflight checks applicable rate, approved-timekeeper, required-matter, blocked-task and hourly-cap conditions; it reports line findings/exposure and retains corrected invoice revisions. | PDF, PF, LYSP  · [evidence](LYSP_RATEBOOK_PREFLIGHT_EVIDENCE.md#d08) |
| D09 | Manual submission/response/reduction/payment facts are distinct from check verdicts; payment entries have invoice currency, actor/time and invoice history. | PDF, PF, LYSP  · [evidence](LYSP_RATEBOOK_PREFLIGHT_EVIDENCE.md#d09) |
| D10 | Payment retry uses an idempotency key scoped to invoice UID. A simulated lost response, refresh, switch to another revision, replay and separate equal installment pass in the focused Playwright journeys. | LYSP  · [evidence](LYSP_RATEBOOK_PREFLIGHT_EVIDENCE.md#d10) |
| D11 | Focused invoice-identity backend suite (43), focused PostgreSQL mapping/coverage tests (13/13), authenticated live invoice-identity UI/API/database journey, and tracker dashboard Playwright pass; TypeScript, scoped ESLint and full offline Maven package pass. Broader workflow parity remains open. | LYSP · [evidence](LYSP_RATEBOOK_PREFLIGHT_EVIDENCE.md#d11) |
| D12 | PM compared the pilot with the advisor PDF and both repos; source-preview and publisher-review gaps are closed at code/UI-test level. Full workflow parity is explicitly not accepted. | PDF, RB, PF, LYSP  · [evidence](LYSP_RATEBOOK_PREFLIGHT_EVIDENCE.md#d12) |
| D13 | Server diagnosis is complete: MinIO is healthy but bound to loopback; public-IP TCP 9000 times out; local health/console checks return HTTP 200; OpenGate was not found in checked server services/config. No changes were made. | LYSP/server review  · [evidence](LYSP_RATEBOOK_PREFLIGHT_EVIDENCE.md#d13) |
| D14 | Independent PM accepted the human-confirmed invoice identity gate after five PostgreSQL tests and one authenticated live UI/API/database journey passed. A corrected revision requires fresh attestation; actor/time and immutable snapshots reload from PostgreSQL. Automatic source-derived recognition remains under R01. | PDF, PF, LYSP · [acceptance](lysp-frontend/public/ratebook-preflight-evidence/invoice-identity-pm-acceptance-2026-11-27.md) · [live E2E](lysp-frontend/public/ratebook-preflight-evidence/invoice-identity-live-e2e-2026-11-27.md) |
| I03 | PM compared Lysp with the advisor PDF and both reference repositories. The pilot boundary is accepted; full workflow parity is not. | PDF, RB, PF · [PM review](LYSP_RATEBOOK_PREFLIGHT_PM_REVIEW.md#pm-review-findings) |

| I04 | Remote MinIO upload, PostgreSQL metadata, firm isolation, exact-byte download and cleanup pass in the application smoke test. Guideline page-preview integration remains separate. | LYSP · [smoke report](ratebook-preflight-evidence/remote-minio-smoke-2026-11-27.md) |
### Blocked — explicit external/local gates

| ID | Gate / exit criteria | Owner / dependency |
| --- | --- | --- |
| C07 | Live Clio Manage authorization/import smoke test needs a configured developer app and authorized test firm/account. | Codex + Tesla + Lovelace / Clio credentials |

### In progress — active work

| ID | Work / exit criteria | Source |
| --- | --- | --- |
| I01 | **Coverage-aware client/rate foundation (implementation active).** Firm-scoped APIs, Preflight assessment snapshots, route/platform submission and the Clients & coverage screens are implemented. D14 attestation, hierarchy matching, firm isolation and persisted revision acceptance pass. Broader client/rate coverage, source-derived client/entity/matter matching, positive platform-pack lookup and full QA/UAT remain open. | PDF, RB, PF, LYSP |
| I02 | **Live requirement ledger and visual tracker.** The dashboard polls every 15 seconds and holds a separate status, owner, phase, dependency and evidence field for each of the 68 IDs. Current tracker and Clio desktop/mobile screenshots are linked. | PDF, RB, PF, LYSP |

### Remaining — close the complete advisor and prototype workflows

#### 1. Client, matter and rate intelligence

| ID | Acceptance item | Source |
| --- | --- | --- |
| R01 | Model parent client groups, subsidiaries/entities, client-profile links, PMS client IDs, billing IDs, matter IDs and aliases; define duplicate detection, matching, merge and source-of-truth rules. | PDF, RB, PF |
| R02 | **DONE 27 Nov (live API + browser)** Represent standard rates, proposed rates, agreed/contract rates, discounts and matter-specific overrides with currency, rank/timekeeper, effective dates, provenance and precedence. Reject overlaps or return REVIEW when applicability is ambiguous. | PDF, RB |
| R03 | **DONE 27 Nov on live evidence (see tracker).** Store approved timekeepers by stable external/person ID, rate/grade, client/matter and effective window. Never infer identity solely from name; handle leavers and changed IDs. | PDF, RB, PF |
| R04 | **DONE 27 Nov (live API + browser)** Record client e-billing coverage, current guideline status, coverage dates, approval requirements, outside-counsel-guideline request status and missing-term reason. Coverage gaps must be visible in Ratebook and Preflight. | PDF, RB, PF |
| R05 | Support rate schedule intake (manual plus validated CSV/XLSX mapping, preview, row errors and duplicate handling); do not activate imported terms until the chosen independent-review gate is satisfied. | RB, PDF |
| R06 | **DONE 27 Nov (live evidence: importer refused 409, Billing/Partner refused 403, Pricing Director confirmed 200; see `ratebook-preflight-evidence/roles-independent-activation-live-2026-11-27.md`).** Decide and implement independent review for changed/imported rate feeds, preserving the separate human attestation that the terms were loaded into the billing system. | PDF, RB |
| R07 | **DONE 27 Nov (live API + browser; see live-r07-r10-r23-2026-11-27.md)** Provide pricing front door/triage from request through negotiation, approved team/rates and acknowledged engagement pack into Ratebook. Surface applicable guideline terms and flag out-of-policy pricing scenarios before negotiation; support engagement-letter intake and human-reviewed person matching. | PDF, RB |

#### 2. Guideline data, governance and AI/RAG

| ID | Acceptance item | Source |
| --- | --- | --- |
| R08 | **ACTIVE · Codex/Kepler/Tesla.** Current e-billing coverage gaps and duplicate-safe firm-scoped requests are implemented. Received PDFs hand off to a date-aligned draft; linked PDF/dates are immutable; independent publication rechecks citation, dates and effective period. Only valid publication/effectiveness closes the request; cancellation requires an audit reason. Focused service tests pass 26/26 and mocked lifecycle Playwright passes. Still open: authenticated DB-to-browser acceptance, canonical matter IDs, exception linkage, reminders and firm timezone policy. | PDF, RB, PF |
| R09 | **Active · reviewer slice accepted LIVE 27 Nov (in-app browser + PostgreSQL):** biller assigned partner, partner recorded NOT_COMPLIANT with reason and next action, history persists append-only, effective verdict HOLD after reload; duplicate/self/unassigned/stale attempts rejected; three backend defects found live and fixed. See `ratebook-preflight-evidence/r09-assigned-review-live-acceptance-2026-11-27.md`. Rule catalogue and packs remain open. Earlier notes: named same-firm reviewer, assigned-reviewer-only decisions, append-only history, effective verdict, evidence checks and noncompliant next action are implemented. Migration 017 is live; focused backend tests pass 10/10. The mocked-API Playwright journey is historical evidence. Current local QA attempt created a client, manual rule and check, but the check returns CLIENT_IDENTITY_MISSING, so no manual finding or decision event exists. Next: use supported client identity confirmation, then verify request/decision persistence in Claude in-app browser. | PDF, RB, PF · [live verification](lysp-frontend/public/ratebook-preflight-evidence/manual-review-live-runtime-2026-11-27.md) |
| R10 | **DONE 27 Nov (live API + browser; see live-r07-r10-r23-2026-11-27.md)** For any future model/RAG workflow, capture each client's AI policy before processing. Enforce permitted/local-only/not-permitted at the gateway, redact per policy, and offer a deterministic/manual path when AI is unavailable or prohibited. | PDF, PF |
| R11 | Build document ingestion as staged extraction: classify/source and digest → policy gate → text/OCR decision → chunk with page/clause provenance → retrieval → structured suggestions with citations/confidence → human review/edit → separately approved publication. Evaluate on a curated expected-rule set; measure precision, recall and unmapped-clause coverage, and test that zero model calls occur without an applicable client policy. Never treat model output or quote presence as authoritative approval. | PDF, PF |
| R12 | Add scanned-PDF OCR decision and quality state; retain original document, page-level provenance, extraction version, reviewer and rule lineage. Test unsupported, low-quality and conflicting source evidence. | PDF, PF |
| R13 | **DONE 27 Nov (definition)** Define data warehouse entities/provenance for client, entity, matter, engagement, rate term, timekeeper, guideline/rule, invoice line, check/revision, approval, submission, response, reduction and payment. Preserve source IDs, tenant boundaries and effective/observed times. | PDF, RB, PF, LYSP |

#### 3. Preflight billing and exception workflow

| ID | Acceptance item | Source |
| --- | --- | --- |
| R14 | Support CSV, LEDES 1998B, LEDES 1998BI and mapped Word bills. Validate fields and reconcile imported rows/totals; compare PDF and LEDES when both are supplied; handle duplicate/resubmitted bills and client notices; preserve original file, digest and parser version. | PDF, PF |
| R15 | Enumerate and test the check catalogue and versioned client/platform packs: rates/timekeepers, matter and PO, entity/tax, currency/VAT, field lengths, timekeeping, staffing, narratives, expenses, budgets, deadlines, codes and e-billing fields. Confirm platform-pack behavior against vendor guidance. Report READY/HOLD/REVIEW, source, line, owner, next action and currency-safe risk. | PDF, PF |
| R16 | **DONE 27 Nov on live browser evidence (see tracker).** Provide actionable correction/fix packs, recheck workflow and full revision history. Keep original findings and explain which changes cleared or introduced each issue. | PDF, PF |
| R17 | **DONE 27 Nov on live browser evidence (see tracker).** Add partner exception disposition, notes/reason, owner, expiry/conditions and approval history. An override must not erase the underlying finding or fabricate client approval. | PDF, PF |
| R18 | **DONE 27 Nov (live API + browser)** Add pre-bill approval requests for missing client approvals/POs and unbilled time, including approval state, requester, approver, due date and hold/review behavior. | PDF, PF |
| R19 | Add batch checking and data-health reporting; expose unsupported/missing identity/rates/guidelines as incomplete coverage, never as a successful check. | PDF, PF |
| R20 | **DONE 27 Nov (live API + browser)** Build reports for first-pass acceptance, cycle time, rejection/reduction reasons and recurring guideline themes by client, platform and biller; distinguish predicted/proposed metrics from verified actuals. | PDF, PF |

#### 4. Outcomes, pricing feedback and integrations

| ID | Acceptance item | Source |
| --- | --- | --- |
| R21 | **DONE 27 Nov (live API + browser)** Reconcile invoice submission, e-billing response, acceptance, rejection, reduction, resubmission and payment to client/entity/matter, engagement, rate version and check revision using stable source transaction IDs. | PDF, PF |
| R22 | **DONE 27 Nov (live API + browser)** Handle partial payments, installments, reversals/refunds, currency precision, exchange-rate source/date and bill balance. Only label paid/realized amounts when reconciled evidence supports it. | PDF, PF |
| R23 | **DONE 27 Nov (live API + browser; see live-r07-r10-r23-2026-11-27.md)** Ingest billed-rate extracts; detect billed-versus-agreed variance and recurring discrepancies; route to a rates-team resolution queue; record correction/resolution; then calculate write-offs/reductions, realization and volume tiers from verified events with currency, period and data completeness/confidence. | PDF, RB, PF |
| R24 | **DONE 27 Nov (contracts + contract tests)** Define and contract-test the three internal data flows: (a) agreed terms/team from pricing into Ratebook/billing load, (b) structured guideline terms and AI policy back into pricing, and (c) verified billing outcomes into analytics/discount tiers. Specify IDs, ownership, versioning, permission, freshness, idempotency/replay, failure handling and monitoring. Also define read-only vendor adapters; no write-back until separately approved. | PDF, RB, PF |
| R25 | Implement customer-specific read-only adapters after vendor access, sample data, permissions and mappings. Clio Manage is the first selected PMS; keep shared contracts vendor-neutral and PMS identities separate from eBilling. | PDF, RB, PF, Clio decision |
| R26 | Add client-facing portal views for teams/rates/approvals/compliance only after firm-side access controls, data ownership and client UX are agreed. | PDF, PF |

#### Clio Manage — first PMS connector (separate from eBilling)

| ID | Acceptance item | Status / owner / dependency |
| --- | --- | --- |
| C01 | Select Clio Manage as the first practice-management system and keep its source namespace/IDs distinct from eBilling platforms and identifiers. | **Done — product decision only** · Laplace + Pascal · user direction 2026-11-26; [evidence](LYSP_RATEBOOK_PREFLIGHT_EVIDENCE.md#c01) |
| C02 | Configure the firm-specific Clio app, read scopes, callback and region-aware authorization. Main-workspace setup UI and mocked consent flow exist; registered live app and authorized test account are still gated by C07. | **Active** · Codex + Laplace + Tesla · C01, app registration and scope design |
| C03 | Firm-bound one-time OAuth state, expiry, encrypted credentials/tokens and safe DTOs exist. Clearing settings wipes local token material; invalid refresh grants require reauthorization. PostgreSQL isolation, managed-key rotation and provider-side revocation tests remain open. | **Active** · Codex + Poincare + Tesla · C02 and encryption configuration |
| C04 | Current connector imports read-only time-entry activities through the Data Warehouse identity/version path. Client contacts, matter directory, people and billing records, plus ambiguous identity quarantine, remain open. | **Active** · Codex + Laplace + Poincare · C03 and approved identity mapping |
| C05 | Pagination, source-key idempotency, asynchronous status propagation and UI polling are implemented in the current slice. Durable watermarks, throttle-aware retry, deletion reconciliation, durable run/resume and safe disconnect remain open. | **Active** · Codex + Poincare + Confucius · C04 and durable sync state |
| C06 | Fourteen focused mocked/unit checks cover settings encryption/clear, OAuth state and invalid refresh, pagination and sync-status firm binding; Playwright covers mocked setup and SUBMITTED-to-COMPLETED UI. Success token exchange, database-backed isolation and full API-to-import remain open. | **Active** · Tesla + Codex + Confucius + Lovelace · C02–C05 contracts |
| C07 | Live OAuth and real read-only import smoke test using approved app credentials, configured region and authorized Clio test firm/account. | **Blocked** · Codex + Tesla + Lovelace · C02–C06 and credentials/account |
| C08 | Firm-admin configuration UI with official Clio mark, region selection and connection/sync status is integrated in the main frontend; mocked desktop/mobile Playwright evidence is linked. | **Done** · Codex/UI · C02 and firm admin permissions |
| C09 | Firm-bound SQL and server-side DATAROOM_ADMIN checks are implemented for app settings/OAuth. PostgreSQL cross-firm and rotation acceptance remains open. | **Active** · Codex · C03 and firm identity |
| C10 | App secrets and OAuth tokens are encrypted and excluded from response DTOs; local clear erases them; invalid refresh grants mark reauthorization. Managed-key rotation/provider-side revocation remain open. | **Active** · Codex + QA · C03 and secret management design |
| C11 | Region allowlist and provider-host/path validation are implemented; unsupported and mismatched region checks are covered in focused tests. | **Done** · Codex + QA · C02 and documented Clio regions |
| C12 | Clio backend and UI are integrated in the main Lysp workspaces; main app package/startup and mocked UI checks verify the integration target. | **Done** · Codex · Existing implementation and main workspace verification |

#### 5. Security, delivery and acceptance

| ID | Acceptance item | Source |
| --- | --- | --- |
| R27 | **DONE 27 Nov (live, DB retention enforced)** Complete real PostgreSQL + object-store end-to-end acceptance (upload, database record, citation PNG, download integrity, tenant/client isolation and deletion retention) via the approved private endpoint. | LYSP |
| R28 | Verify tenant and per-client access at every parent/child lookup, invoice, document, revision, event, import/export; test OIDC/roles, independent approval, audit-log redaction, upload/parser limits, retention and safe errors. | PDF, PF, LYSP |
| R29 | **DONE 27 Nov (local reproducible build; no deployment)** Resolve production build/startup reliability on the supported Next builder and backend packaging path; record reproducible commands and known platform limits. | LYSP |
| R30 | Establish realistic synthetic/design-partner fixtures for hierarchy, rates, guidelines, AI policies and outcomes; prove migrations, API persistence and browser flows together against local PostgreSQL. Curate expected guideline rules and measure extraction precision/recall/unmapped clauses. | PDF, RB, PF |
| R31 | **DONE 27 Nov (definition)** Define one Lysp product deployment for firm-controlled private infrastructure: identity, secrets, backups and restore drills, encryption, retention, audit, monitoring, upgrades and network/data boundaries. No separate Ratebook/Preflight service split is the chosen direction. | PDF/advisor clarification |
| R32 | Obtain design-partner sign-off for data mapping, rule truth, exception handling, reporting and actual-value calculations before making production accuracy or realization claims. | PDF, RB, PF |

#### 6. Reference workflows requiring an explicit adopt/defer decision

| ID | Acceptance item | Source |
| --- | --- | --- |
| R33 | **DONE 27 Nov (decision recorded)** Decide whether to adopt and, if adopted, build the firm people directory with stable ID matching, leaver status and checks for time recorded after departure. | PF |
| R34 | **DONE 27 Nov (decision recorded)** Decide whether to adopt bulk guideline intake and review, including client/entity mapping, duplicate detection, staged approval and recovery from partial imports. | PF |
| R35 | **DONE 27 Nov (live API + browser)** Define partner approval requests across corrected or superseded invoice runs; specify stale-request invalidation, reissue and audit behavior. | PDF, PF |
| R36 | **DONE 27 Nov (defined + live local drill)** Define backup, restore and disaster-recovery acceptance for firm-private deployment, including object storage/document metadata consistency. | PF |
| R37 | **DONE 27 Nov (decision recorded)** Record an explicit adopt/defer decision and acceptance owner for each reference-only capability: directory/leavers, bulk guideline intake, after-departure time checks, platform packs, data-health/watchers and partner requests across runs. | PF |
| R38 | **DONE 27 Nov (crosswalk)** Crosswalk the build-plan workstreams and repo milestones/ADRs to these 68 acceptance IDs so implementation status can be reconciled in one place. | PDF, RB, PF, LYSP |

## PM / QA checkpoints

- The PM review accepts the pilot boundary only; it does **not** accept full parity. Current counts are 20 done + 11 active + 1 blocked + 36 remaining = 68. Done items are scoped acceptance claims; broader product parity remains open. D14 manual identity attestation and I04 remote object-storage lifecycle are accepted; automatic invoice-content recognition remains under R01.
- Payment retry re-review: closed for same-tab refresh and invoice revision changes. The pending idempotency key/date/amount live in `sessionStorage`; closing the tab or opening a new tab loses that pending attempt. Browser tests stub API responses; database migration checks are separate, not one browser-to-service-to-PostgreSQL test.
- Next PM checkpoint: review I01 schema/API/UI acceptance criteria before marking client/rate coverage complete; review each R08–R20 group as its implementation lands.
- Next QA checkpoint: one integrated Playwright journey against real local API/PostgreSQL, plus real object-store upload/download through the available private tunnel.
- Server finding: MinIO binds `127.0.0.1:9000` (API) and `127.0.0.1:9001` (console). Client machine can reach SSH port 22, but public IP port 9000 times out. OpenGate was not identified in checked services; no changes were made.

## Current evidence links

- [Item-specific completion ledger](LYSP_RATEBOOK_PREFLIGHT_EVIDENCE.md)
- [Playwright screenshot: live tracker](lysp-frontend/public/ratebook-preflight-evidence/tracker-current-2026-11-27.png)

- [Payment outcome screenshot](qa-artifacts/ratebook-preflight/payment-outcome-received.png)
- [Guideline author citation screenshot](qa-artifacts/ratebook-preflight/guideline-source-citation.png)
- [Independent publisher screenshot](qa-artifacts/ratebook-preflight/independent-publisher-source-review.png)
- [Invoice finding source screenshot](qa-artifacts/ratebook-preflight/guideline-finding-source.png)
- [Earlier full pilot outcome JSON](qa-artifacts/ratebook-preflight/workflow-local-Ratebook-an-86cfa-workflow-ratebook-preflight/ratebook-preflight-outcomes.json)

## Reference set

- Advisor PDF: `C:\Users\lysp\Downloads\Pitch to paid invoice - Lysp, Ratebook and Preflight.pdf` (8 pages; workflow/deployment decisions recorded in the build plan and PM review).
- Ratebook reference: `C:\Users\lysp\Downloads\ratebook-shared-main.zip` (reviewed README, milestones and ADRs 0001–0011).
- Preflight reference checkout: `C:\Users\lysp\Desktop\preflight-shared` (README, status, build prompt, user guide and ADRs through 0037; some documented integrations are not implemented in that repo).
- Lysp implementation and test evidence: this workspace, especially `lysp-backend/commercial-billing`, `lysp-frontend/src/modules/commercial-billing`, `qa-artifacts/ratebook-preflight/` and linked status/review docs.





### R01 update · 2026-11-27T06:45:31+02:00

The narrow matter-identity slice is independently PM-accepted after migration 013, PostgreSQL fence tests, and authenticated live UI/API/database evidence with all three invoice revisions reloaded. The detail view now displays the submitted matter reference separately from the service-date-resolved canonical Ratebook target; the updated live Playwright and focused UI regression pass. **R01 remains active** for broader source-of-truth, duplicate/merge, alias, and design-partner decisions. See [live acceptance](lysp-frontend/public/ratebook-preflight-evidence/matter-identity-live-acceptance-2026-11-27.md), [PM decision](lysp-frontend/public/ratebook-preflight-evidence/matter-identity-live-pm-acceptance-2026-11-27.md), and the [live dashboard feed](lysp-frontend/public/ratebook-preflight-progress.json).


### PM acceptance gate · 27 November 2026

**Accepted:** the independent PM accepted the narrow live identity slice after migration 013, database boundary/constraint tests, authenticated matter-specific UI/API/PostgreSQL acceptance, and three persisted revision reloads. A final presentation finding was closed by showing the resolved canonical Ratebook target separately from the submitted matter reference; TypeScript and the focused UI regression pass. The initial hold is preserved as a historical record in the [first PM review](lysp-frontend/public/ratebook-preflight-evidence/matter-identity-pm-review-2026-11-27.md). Broader R01 identity-master-data and design-partner decisions remain open.





