# Ratebook, Preflight and Clio workflow acceptance review

**Review date:** 26 November 2026  
**Reviewer:** Parfit, Product Manager / workflow acceptance reviewer  
**Scope:** Main Lysp backend and frontend, advisor workflow plan/review, the Preflight and Ratebook reference repositories, and the current Clio Manage implementation. This is a source review, not a live customer acceptance.

## Decision

**Do not describe the complete Ratebook/Preflight workflow or Clio integration as finished.** The implementation is a useful pilot slice. Core pricing and preflight paths have focused code/test evidence, while significant identity, platform-rule, operational and source-reconciliation gates remain open.

## Findings that block a complete claim

1. **Invoice identity must be proven.** The current upload path does not prove that the client/entity/matter identifiers on an invoice match the selected Lysp profile and its effective dates. Missing, conflicting or ambiguous identity must result in review, never a clean pass.
2. **E-billing rules cannot currently produce a verified pass.** The evaluator emits `EBILLING_PLATFORM_PACK_MISSING`. A covered assessment needs an approved, versioned platform rule pack and persisted per-date coverage evidence before it can claim those rules were checked.
3. **The pilot is narrower than the reference workflows.** The build plan scopes a CSV pilot and a small rule set. The Preflight reference includes materially broader rules, file formats, partner decisions, correction flows and reporting. Ratebook also demonstrates coverage requests, rate-feed approval and billed-versus-agreed discrepancy handling. Agree which capabilities are in pilot scope before claiming parity.
4. **Payment entry is not payment reconciliation.** Manually recorded payment events do not establish source transaction identity, invoice balance, settlement, reversal handling or realized revenue. Actual-outcome metrics require reconciled evidence.
5. **Clio currently imports time entries only.** The main connector reads paged `TimeEntry` activities and submits them to asynchronous ingestion. A follow-up implementation now propagates submitted/processing/terminal import states to the connector and has the UI poll for the result. It still does not import client contacts, matter directory, bills or payment allocations; durable sync-run state, deletion reconciliation, retry/resume and live end-to-end ingestion remain open.
6. **Clio configuration and OAuth need persistent-security acceptance.** Firm settings, region validation, encrypted secrets, admin authorization and OAuth state checks are implemented in the main workspaces. Focused tests do not yet prove PostgreSQL tenant isolation, persisted encryption/rotation, disconnect/revoke behavior or callback behavior under failure. A follow-up implementation now erases local access/refresh token ciphertext and marks connections DISCONNECTED when app settings are cleared. This does not revoke the grant at Clio; provider-side revocation remains an explicit acceptance gap.
7. **Live acceptance remains a separate gate.** A consenting Clio test account and registered redirect URI are required for live OAuth. The configured local callback defaults to port 8090; confirm that it matches the Clio developer application before live authorization. Mocked Playwright/API results are not live Clio evidence.

## Verified evidence inspected

- Plan, current status and earlier PM review: `LYSP_RATEBOOK_PREFLIGHT_BUILD_PLAN.md`, `LYSP_RATEBOOK_PREFLIGHT_STATUS.md`, `LYSP_RATEBOOK_PREFLIGHT_PM_REVIEW.md`, and `CLIO_MANAGE_INTEGRATION_HANDOFF.md`.
- Main backend: `commercial-billing/.../PreflightEvaluator.java`, `data-room/.../ClioManageAppSettingsController.java`, `ClioManageAppSettingsService.java`, `ClioManageOAuthService.java`, `ClioManagePmsConnector.java`, and `PmsSyncService.java`.
- Main frontend: `ClioManageSettings.tsx`, `ClioManageConnector.tsx`, and `clio-settings-ui.spec.ts`.
- References: `preflight-shared/README.md`, `preflight-shared/docs/user-guide.md`, and the Ratebook demo README/milestones in `ratebook-shared-main.zip`.
- Prior focused Clio tests cover mocked OAuth state/region checks and time-entry connector behavior. They are not a database-backed security or live-provider acceptance.

## Acceptance checklist

- [ ] Invoice client/entity/matter identity is matched to the selected client and effective date; unknown or conflicting identity is held for review.
- [ ] Approved e-billing platform packs can pass, with versioned rules and persisted per-service-date coverage evidence; absent/stale/ambiguous packs cannot pass.
- [ ] The firm agrees the pilot scope for rule coverage, file formats, partner approval/corrections, Ratebook rate changes and discrepancy workflow; each included path has user acceptance evidence.
- [ ] Payments, reductions and reversals reconcile to stable source transactions and invoice balances before actual realization reporting.
- [ ] Clio imports the agreed resources, persists stable source identities, reports asynchronous ingestion truthfully, and supports safe retry/replay/recovery and disconnect.
- [ ] Clio settings and token persistence pass database-backed tenant-isolation, encryption, rotation, OAuth failure and revocation tests.
- [ ] The main backend, local PostgreSQL and authorized object storage pass upload, ingest, download, integrity and firm/client isolation checks.
- [ ] A consenting Clio test account completes live read-only authorization and import using the redirect registered in that developer application.
- [ ] The live HTML tracker and its summary counts reflect the same current source of truth and link to current evidence.

## Source references

- [Preflight reference repository](https://github.com/lukeeevans-coder/preflight-shared)
- [Ratebook reference repository](https://github.com/lukeeevans-coder/ratebook-shared)
- Local implementation references listed above are linked in the delivery tracker and the repository build plan.


## Follow-up implementation verification · 27 November 2026

- Firm settings clear now replaces locally stored access and refresh token values with a non-decryptable cleared marker and records the connection as `DISCONNECTED`. Pending OAuth attempts are consumed. This is local token erasure; it is not a Clio provider-side revoke.
- Invalid refresh-grant responses (HTTP 400/401/403) mark the connection `REAUTH_REQUIRED`; transient server/network failures do not automatically revoke the connection state.
- `PmsSyncService` persists `SUBMITTED` before ingestion dispatch. The asynchronous warehouse processor updates the matching Clio connector through the firm-bound PMS source identity to `PROCESSING`, `COMPLETED`, `REVIEW_REQUIRED` or `FAILED`; duplicate already-processed imports can return their existing terminal state. The UI polls connector status for up to 30 seconds and shows the final result. Each import carries a sourceRunUid; an atomic single-run claim and conditional async status update prevent overlapping or stale runs from overwriting current status.
- Focused Maven tests pass: 16 tests across Clio app settings, OAuth, connector pagination and PMS sync status. Playwright passes the mocked admin configuration, consent redirect, SUBMITTED-to-COMPLETED UI flow and evidence capture. TypeScript `tsc --noEmit` passes.
- This verification still does not prove a live Clio token exchange/import, PostgreSQL-backed tenant isolation, MinIO file lifecycle, or complete Ratebook/Preflight parity.
