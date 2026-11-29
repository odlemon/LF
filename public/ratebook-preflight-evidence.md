# Ratebook + Preflight evidence ledger

Item-specific evidence pointers for completed tracker items. Each link from the dashboard lands on one unique item anchor. Evidence here describes the checked workspace state; it does not imply full prototype parity or live integration.

**Tracker verification · 27 November 2026:** the live ledger has 68 items (18 done, 11 active, 1 blocked, 38 remaining). D01 and prior runtime checks are historical because services stopped after reboot; C01 is a product decision, not connector implementation. Evidence links are scoped and do not imply full workflow parity.

<a id="d02"></a>
## D02 · Engagement import acceptance record

The accepted engagement-to-draft behavior is recorded in the current delivery plan and status artifacts. Review the Ratebook intake implementation and focused Commercial Billing tests before expanding the claim.

**Evidence locations:** `LYSP_RATEBOOK_PREFLIGHT_BUILD_PLAN.md; lysp-backend/commercial-billing/src/test/java/com/lysp/commercialbilling`

<a id="d03"></a>
## D03 · Rate lifecycle and immutability evidence

Ratebook terms and lifecycle are part of the completed pilot boundary; detailed parity remains open.

**Evidence locations:** `LYSP_RATEBOOK_PREFLIGHT_BUILD_PLAN.md; LYSP_RATEBOOK_PREFLIGHT_PM_REVIEW.md; lysp-backend/commercial-billing/src/main/java/com/lysp/commercialbilling/ratebook`

<a id="d04"></a>
## D04 · Independent rate attestation evidence

The pilot records an independent confirmation gate; this is a manual attestation, not a PMS write.

**Evidence locations:** `LYSP_RATEBOOK_PREFLIGHT_TODO.md#done-verified-lysp-capabilities; LYSP_RATEBOOK_PREFLIGHT_BUILD_PLAN.md`

<a id="d05"></a>
## D05 · Guideline publication and fail-closed evidence

Guideline publication/check workflow has focused backend evidence; missing coverage remains REVIEW.

**Evidence locations:** `lysp-backend/commercial-billing/src/test/java/com/lysp/commercialbilling/preflight; LYSP_RATEBOOK_PREFLIGHT_PM_REVIEW.md`

<a id="d06"></a>
## D06 · PDF provenance evidence

Source page/clause/quote verification is recorded in the pilot acceptance notes; use the evidence screenshots and guideline tests below.

**Evidence locations:** `LYSP_RATEBOOK_PREFLIGHT_TODO.md#current-evidence-links; lysp-backend/commercial-billing/src/test/java/com/lysp/commercialbilling`

<a id="d07"></a>
## D07 · Source-page review evidence

Rendered source-review evidence is stored with the shared workspace QA artifacts. Real object-store acceptance remains open.

**Evidence locations:** `qa-artifacts/ratebook-preflight/independent-publisher-source-review.png; qa-artifacts/ratebook-preflight/guideline-finding-source.png`

<a id="d08"></a>
## D08 · CSV Preflight evidence

The focused Preflight workflow tests cover bill checking/revisions; recent coverage-route tests are separate and do not close all format/platform-pack gaps.

**Evidence locations:** `lysp-backend/commercial-billing/src/test/java/com/lysp/commercialbilling/preflight/PreflightWorkflowTest.java; PreflightEvaluatorTest.java`

<a id="d09"></a>
## D09 · Billing outcome separation evidence

Outcome capture is represented separately from the check verdict in the delivered pilot.

**Evidence locations:** `qa-artifacts/ratebook-preflight/payment-outcome-received.png; LYSP_RATEBOOK_PREFLIGHT_BUILD_PLAN.md`

<a id="d10"></a>
## D10 · Payment idempotency Playwright evidence

Recorded Playwright evidence verifies same-tab retry/revision behavior; pending state remains sessionStorage-backed and is lost when the tab closes.

**Evidence locations:** `qa-artifacts/ratebook-preflight/payment-outcome-received.png; LYSP_RATEBOOK_PREFLIGHT_TODO.md#done-verified-lysp-capabilities`

<a id="d11"></a>
## D11 · Focused verification evidence

Backend focused Preflight suite: 27 tests passed in the recorded run; UI focused mocked suite: 8/8 passed. PostgreSQL migration/schema validation is checked separately from the browser. A unified browser→API→database journey remains open.

**Evidence locations:** `LYSP_RATEBOOK_PREFLIGHT_PM_REVIEW.md; lysp-backend/commercial-billing/src/test/java/com/lysp/commercialbilling/preflight; lysp-frontend/public/ratebook-preflight-evidence`

<a id="d12"></a>
## D12 · Product parity review evidence

The PM review accepted the local pilot boundary only and lists prototype parity gaps.

**Evidence locations:** `LYSP_RATEBOOK_PREFLIGHT_PM_REVIEW.md; LYSP_RATEBOOK_PREFLIGHT_TODO.md`

<a id="d13"></a>
## D13 · Storage reachability diagnosis evidence

Read-only server findings: MinIO loopback binding, public reachability issue, and OpenGate absence in checked configuration; no configuration change.

**Evidence locations:** `LYSP_RATEBOOK_PREFLIGHT_STATUS.md#storage-reachability-investigation`

<a id="c01"></a>
## C01 · Clio Manage selection and PMS/eBilling boundary

User direction on 26 November 2026 selects Clio Manage as the first practice-management connector and requires it to remain distinct from eBilling providers. This is a product decision only; no Clio code or live connection is claimed.

**Evidence locations:** `ratebook-preflight-progress.json#clio-manage-workstream`

<a id="invoice-identity-ui-verification"></a>
## Invoice identity UI status · 27 November 2026

The earlier mocked UI journey sent the namespace, source system, client ID and optional entity ID on initial and corrected requests. Independent PM review found that its fixture returned `PASS` with zero invoice lines and presented manually entered matching IDs as `CONFIRMED`. That did not prove invoice-derived identity or persisted revisions. The corrected backend now requires authenticated biller confirmation and permits effective child entities. Its focused Maven suite passes 43 tests; the corrected UI Playwright journey passes 1 test with a nonzero line and mocked API responses. These results prove evaluator/unit contracts and UI behavior, not real persistence or an end-to-end integration. The old confirmed-state screenshot remains removed from the tracker gallery.

**Remaining gate:** an authenticated biller must explicitly attest to client/entity IDs against a realistic uploaded bill; persist that actor and time with the immutable check detail. Entity matching must honor effective parent/child relationships. Add PostgreSQL isolation/effective-date checks and reload a corrected revision. Bill-derived client/entity/matter extraction is not implemented; see R01 and the [PM follow-up](LYSP_RATEBOOK_PREFLIGHT_PM_REVIEW.md#independent-pm-follow-up-identity-acceptance-reopened-27-november-2026).

Prior focused backend and mocked Playwright results are historical until rerun after the confirmation/audit changes. Runtime acceptance is still open: backend 8080, local PostgreSQL 55432 and the MinIO SSH tunnel 19000 are down after reboot. Only the tracker frontend is currently serving. The checked PostgreSQL install exposes a data directory but no server executable/service; no remote database was used.

## Explicitly not verified as complete

- The main-backend migration set passed on an isolated local QA PostgreSQL instance in an earlier run. The new exact identifier and hierarchy lookup queries still need PostgreSQL boundary/isolation tests.
- Clio Manage live OAuth/import: requires a configured developer application and authorized test account (C07).
- A single end-to-end browser → API → PostgreSQL run and real object-store acceptance remain open.


<a id="clio-follow-up-verification"></a>
## Clio Manage follow-up verification · 27 November 2026

- In the earlier run before the OS reboot, the rebuilt main backend was running on port 8080 and startup confirmed the MinIO bucket through the private SSH tunnel at local port 19000; health returned HTTP 200. These are historical reachability checks, not current service status or upload/download lifecycle acceptance.
- The unauthenticated Clio settings endpoint returns HTTP 401. Mocked Playwright covers admin configuration and the SUBMITTED-to-COMPLETED status poll; it does not authorize against Clio.
- Sixteen focused Maven tests pass across settings, OAuth, connector pagination and sync-status propagation. TypeScript passes.
- Conditional token updates prevent an in-flight refresh from restoring locally cleared credentials. The sync claim is atomic and each imported document records its source run ID, so a stale run cannot overwrite the latest connector status. Clearing settings deactivates the connector. Only invalid_grant marks reauthorization required; invalid_client is surfaced as an application-credential error.
- Local token clearing is not Clio provider-side grant revocation. Live Clio developer-app authorization, cross-firm PostgreSQL suites, object-storage lifecycle and durable sync retry/recovery are now verified (C07, R28, R27, C05). Still open: workflow parity beyond the pilot boundary.
- Screenshots: lysp-frontend/public/ratebook-preflight-evidence/clio-sync-submitted-desktop.png, lysp-frontend/public/ratebook-preflight-evidence/clio-sync-completed-desktop.png, and lysp-frontend/public/ratebook-preflight-evidence/tracker-current-2026-11-27.png.

**Playwright dashboard evidence:** [current overview](lysp-frontend/public/ratebook-preflight-evidence/tracker-overview-current-2026-11-27.png) · [18-item done filter](lysp-frontend/public/ratebook-preflight-evidence/tracker-done-filter-current-2026-11-27.png) · [complete-page snapshot](lysp-frontend/public/ratebook-preflight-evidence/tracker-current-2026-11-27.png).

<a id="invoice-identity-backend"></a>
## Invoice identity backend verification · 27 November 2026

- This 41-test run predates explicit human confirmation and child-hierarchy correction. The current focused suite passes 43 tests, 0 failures, 0 errors, 0 skipped; see the current backend report below.
- Exact client and optional entity IDs resolve only within the authenticated firm's effective-dated mappings. The values are compared exactly, so leading zeroes are preserved.
- Missing, ambiguous or mismatched IDs produce `REVIEW` before any client-specific rate or guideline lookup. The invoice amount remains visible and the stored detail captures the submitted identifiers plus each service-date resolution.
- Historical focused Commercial Billing Maven suite: 41 tests, 0 failures. This test run did not connect to the remote database or run the optional PostgreSQL mapping test.
- Frontend attestation data entry passes a mocked Playwright journey with a nonzero bill line; full local PostgreSQL/API browser acceptance remains open.

**Evidence:** [backend verification record](lysp-frontend/public/ratebook-preflight-evidence/invoice-identity-backend-2026-11-27.md).
