# Ratebook + Preflight delivery playbook

## Product outcome

Deliver one Lysp Commercial Billing experience that connects the existing engagement and Ratebook lifecycle to invoice Preflight. Client identity, effective-dated billing coverage and guideline evidence must be explicit. Incomplete or conflicting data routes the invoice to `REVIEW`; an existing `HOLD` always remains a `HOLD`. This delivery does not copy code from the two prototypes or start customer-specific vendor integrations.

## Source material and decision order

1. Advisor's pitch-to-paid-invoice document and the recorded product walkthrough define the intended business workflow.
2. `ratebook-shared` and `preflight-shared` provide observed workflow examples, not source code or architecture to copy.
3. Lysp's current backend, frontend, Postgres schema, permissions, components and existing test setup determine implementation patterns.
4. The PM-approved client coverage slice and this ledger translate those inputs into acceptance checks. When evidence is missing, show `UNKNOWN` and require review instead of assuming a pass.

## Agent roster and ownership

| Agent | Title | Owns | Deliverable |
|---|---|---|---|
| Laplace | Product Manager | Check workflow fit against advisor material and both repos; keep product rules and acceptance criteria explicit. | Written product decisions, acceptance criteria and product review. |
| Pascal | Project Manager | Dependencies, owners, status, blockers, sequence and evidence links. | Live 68-item tracker and concise delivery updates. |
| Confucius | Product UI/UX Engineer | Lysp black-and-white design system, navigation, responsive layout, accessibility and interaction states. | Clients & coverage UI and desktop/mobile rendered screenshots. |
| Codex | Technical Lead / Backend Engineer | Tenant-safe APIs, Preflight decisions/snapshots, integration and application build. | Working Java endpoints and persisted Preflight behavior. |
| Poincare | Database Engineer | PostgreSQL/Liquibase constraints, effective-date model and migration tests. | Reviewed schema and reproducible migration evidence. |
| Tesla | QA Engineer | Regression, authorization, boundary, data integrity, date, and HOLD/REVIEW test coverage. | Focused automated QA results and defect list. |
| Lovelace | User Acceptance Tester | End-user journeys in Claude's in-app browser. | Pass/fail report and rendered in-app-browser screenshots tied to acceptance checks. |

Codex coordinates the cross-layer work and makes final integration decisions. A task is not marked done because code exists; it needs the corresponding check and evidence. Product and project agents review independently from implementation.

## Execution order

### 1. Protect the baseline

- Keep existing user changes and the current local PostgreSQL database intact.
- Verify the local app/build commands and migration path; fix startup/build issues that block the feature.
- Do not expose the loopback-bound object store publicly. Use a private tunnel/network route for real storage checks.

### 2. Build client coverage foundation

- Add firm-scoped, effective-dated client hierarchy, external platform identifiers and billing coverage.
- Enforce same-firm references and prohibit cycles, duplicate effective mappings and overlapping coverage periods.
- Keep history append-only. Require source evidence for known gaps and a different authorized user for `NOT_REQUIRED`.
- Provide Ratebook-read list/detail and Ratebook-write append APIs; confirmation requires `CLIENT_COVERAGE_CONFIRM`.

### 3. Connect Preflight safely

- Record the invoice route (`UNKNOWN`, `MANUAL`, `EBILLING`) and platform where applicable.
- Resolve coverage and identity by each invoice line's service date and store the result with that check revision.
- Unknown, contradictory, not-covered, missing-ID, pending-exception or missing/unapproved platform-pack conditions produce `REVIEW`.
- A confirmed `NOT_REQUIRED` skips only e-billing-specific checks. Continue rates, guideline and other rule evaluation.
- Derive the verdict with `HOLD` precedence so review findings never mask a hold.

### 4. Ship the premium UI

- Add Clients & coverage next to Ratebook and Preflight, using existing Lysp tokens and common controls.
- Show hierarchy, IDs by system/platform, coverage status, evidence, effective dates, audit owners and guideline status.
- Include loading, empty, validation, permission, conflict and save states; keyboard access and responsive behavior.
- Align all card/table edges and verify no clipped content or page overflow at desktop/mobile sizes.

### 5. Verify and accept

- Apply migrations to local Postgres without resetting user data.
- Run focused backend/database tests for tenant isolation, effective dates, duplicate mappings, two-person confirmation and status behavior.
- Run frontend lint/type checks and use Claude's in-app browser for local UI/UAT journeys. Capture screenshots at desktop and mobile sizes. Do not use Playwright for browser testing.
- QA checks false-PASS, route/status, snapshots, retries, existing HOLD preservation and access boundaries.
- UAT checks list → edit → save → reload/history, pending independent confirmation and realistic Preflight results.
- PM confirms the implementation maps to the product workflow and reference examples; update the ledger only with actual evidence.

## Deliverables

1. Firm-scoped client coverage schema and API with effective-date history.
2. Preflight route capture, per-service-date snapshots and safe REVIEW findings.
3. Clients & coverage UI in the Lysp monochrome design system.
4. Focused backend, migration and frontend checks, plus UI/UAT acceptance evidence captured and rendered from Claude's in-app browser. Do not use Playwright for browser testing; existing Playwright reports are historical evidence only.
5. Live HTML status view with role owners, open/done/active work, blockers and screenshot evidence; it polls progress JSON automatically.
6. Updated PM/QA/UAT reports and a remaining-gap ledger for the rest of the advisor/repository workflows.

## Status and evidence cadence

`lysp-frontend/public/ratebook-preflight-progress.json` is the live board's data source. The HTML view polls it every 15 seconds, so the browser does not need a manual reload after its first load. Update the source JSON and public copy after meaningful changes, and at least once every five minutes while implementation is active. Each verified visual acceptance item should link to its rendered screenshot. Keep `blocked` items explicit with cause and next dependency.

## Current known boundary

The implementation underway is the first client identity/coverage + Preflight integration slice, not completion of all 67 ledger items. Platform rule packs, broad pricing precedence, guideline extraction/RAG, full billing outcome reconciliation, customer-specific integrations, production private deployment and full real-object-storage acceptance remain in the ledger. MinIO was found healthy but loopback-bound on the checked server; its network path needs a private tunnel or server-side private networking before a real storage E2E can pass.


## Current priority: Clio Manage as first PMS connector

Clio Manage is the selected first practice-management integration. Treat it as a PMS source only: preserve its source namespace and IDs separately from eBilling provider identities, mappings and coverage. The integration is read-only. Deliver OAuth app configuration, tenant-scoped state/token protection, client/matter/activity/time-entry mapping, resilient sync lifecycle and mocked verification before a live smoke test. The live test is blocked until an authorized Clio Manage developer app and test account are available. See the [67-item live tracker](ratebook-preflight-todo.html) and [evidence ledger](ratebook-preflight-evidence.md).

## Main workspaces and firm-admin Clio setup

Integrate product work into the main Lysp backend and frontend. Meitner owns Clio backend integration and the Clio frontend owner integrates the UI; assignment does not establish active agent status. The isolated backend on 8080 is temporary.

Firm system administrators configure per-firm Clio client credentials in the UI. Client secrets are encrypted at rest and never returned to the UI; rotation invalidates old authorizations. The administrator selects a supported Clio region, and the backend derives its canonical OAuth/API hosts from an allowlist. Do not accept arbitrary endpoint URLs: they can enable server-side request forgery or send OAuth credentials to an untrusted host. The redirect URI remains server-controlled and is shown in the setup UI. Focused tests and mocked Playwright coverage verify these behaviors; the live OAuth exchange and import remain blocked until a registered app and consenting test account are available. Ratebook and Preflight workflow acceptance continues in parallel.
