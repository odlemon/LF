# Lysp Ratebook and Preflight status

Build reference: [LYSP_RATEBOOK_PREFLIGHT_BUILD_PLAN.md](LYSP_RATEBOOK_PREFLIGHT_BUILD_PLAN.md). Historical checks are identified separately from the current isolated development runtime.

For live task progress, see [LYSP_RATEBOOK_PREFLIGHT_TODO.md](LYSP_RATEBOOK_PREFLIGHT_TODO.md).

<a id="latest-runtime-verification"></a>
## Latest runtime verification · 27 November 2026

The tracker/frontend serves on port 3001. The main backend on 8080 uses isolated local PostgreSQL 16.16 under Local AppData, bound to 127.0.0.1:5434 with SCRAM. Liquibase applied migration 017; 162 total changesets are present. The MinIO tunnel on 19000 is healthy and startup confirms the private bucket is ready. The shared `lysp` database and PostgreSQL 18 data remain untouched. Admin/partner live sign-in and read APIs return two reviewers and ten checks. The new manual-review QA check returns CLIENT_IDENTITY_MISSING; no disposition was persisted. Future browser acceptance uses Claude in-app browser, not Playwright.

## Latest guideline-request verification · 27 November 2026

R08 queues only e-billing clients with current guideline gaps, prevents duplicate open requests at client scope, locks received PDF evidence, aligns draft dates to the source, and requires separate publication. Closure requires an explicitly linked published guideline within its effective period; cancellation requires an audit reason. Migration 016 adds a firm/client unique index and a fail-closed legacy-duplicate guard. Focused service tests pass 26/26; the PostgreSQL migration/repository test passes 1/1, including the legacy-duplicate failure path; and tracker plus lifecycle Playwright checks pass 2/2. Independent PM re-review found no P1/P2 blocker; it notes that the test exercises the PostgreSQL guard rather than Liquibase's precondition parser. Authenticated PostgreSQL-to-browser acceptance, firm timezone policy, canonical matter IDs, exception linkage, overdue reminders and broader workflow parity remain open. Overall tracker: 19/68 done (28%). See the [database verification report](lysp-frontend/public/ratebook-preflight-evidence/guideline-request-database-2026-11-27.md).

## Latest follow-on verification · invoice identity · 27 November 2026

The backend requires explicit authenticated biller confirmation before an exact identity mapping can be labeled `CONFIRMED`, and permits a mapped entity that is an effective child of the selected client. The focused Maven suite passes 43 tests; the full backend package builds. Focused PostgreSQL mapping/coverage tests pass 13/13 and verify write-fence behavior, legacy recheck, correction immutability, firm isolation, hierarchy and effective dates. A live authenticated Playwright journey passes through the main UI, API and isolated PostgreSQL, including fresh confirmation after correction and reload of prior/latest snapshots. Independent PM accepted D14 on 27 November 2026. Automatic recognition from invoice contents remains under R01. No remote database was used.

## Current release boundary

The local pilot vertical slice is implemented and passed one complete synthetic browser journey in an earlier local PostgreSQL run. It covers acknowledged engagement import, governed rate terms, independent rate-load confirmation, source-linked client rules, CSV bill checks, corrected revisions, and manually recorded outcomes. Guideline PDF intake and page-level provenance are implemented in code with module and UI tests. The current local Liquibase migration and payment idempotency tests pass against PostgreSQL. The remote object-store service path passes upload/readback, metadata, firm-isolation and cleanup checks through the private tunnel; authenticated guideline-page rendering still needs its separate integrated acceptance.

This is not acceptance of every workflow shown in the advisor document or the Ratebook/Preflight prototypes. Those larger workflows are listed as follow-on acceptance gates below and in the build plan.

## Latest follow-on: manual payment facts

Preflight can now record dated payment amounts in the invoice currency, show individual events and their recorded total, and count distinct invoices with at least one payment event. Payment events have a client idempotency key: retrying the same key returns the same event, while a different key records a second equal installment. The UI preserves an interrupted attempt's key, date and amount across a same-tab refresh; the request type and database both require a key, and Liquibase 006 backfills legacy payment rows. Backend service tests and a Playwright lost-response/reload/retry scenario cover these behaviors. The PostgreSQL-backed summary query and Liquibase migration tests pass against local QA PostgreSQL (2 tests, 0 failures), including an isolated pre-existing keyless row. This remains manual capture; no bank/e-billing reconciliation, paid-in-full status or realized-rate analytics is claimed.

## Milestones

| ID | Owner | Status | Evidence or remaining gate |
| --- | --- | --- | --- |
| B0 | Tech lead and environment agents | Local PostgreSQL runtime verified; main backend connects to isolated local DB | Frontend/tracker responds on localhost:3001. Backend 8080 uses PostgreSQL 16.16 on 127.0.0.1:5434 with SCRAM; migration 017 and 162/162 changesets are applied. The private MinIO tunnel on 19000 is healthy and backend startup confirms the bucket is ready. The separate port 5433 tunnel is not the app database. Shared `lysp` and PostgreSQL 18 data remain untouched. |
| R1 | Ratebook backend | Complete for pilot | Manual and engagement-linked records, proposed/agreed/active lifecycle, independent activation, date/rate lookup, amendments and immutable lifecycle history. See the browser result and Maven tests. |
| R2 | Tech lead | Complete for pilot | The acknowledged pack imported once; retry returned the same agreement and left the source pack unchanged. |
| P1 | Preflight backend | Complete for pilot | Published versioned guidelines with clause/source references; CSV checks returned expected hold findings and line/currency exposure, then a clean pass after correction. |
| P2 | Preflight owner and tech lead | Complete for pilot | Prior revisions retained, stale rechecks rejected, replay-safe manual submission, acceptance and payment events stored, and agreement-linked check history visible in Lysp. Payment idempotency is covered by service, PostgreSQL migration and Playwright refresh/retry tests. |
| P3 | Preflight owner and frontend | Implemented; guideline UI integration acceptance open | Firm/client-scoped guideline PDF records; authenticated upload/list/download and rendered-page endpoints; page/clause/quote evidence in rules and findings; author and invoice review UI. 66 Commercial Billing tests and three mocked-API Playwright journeys pass. Remote storage upload/readback and metadata persistence pass through the application service; the complete guideline UI/page-preview journey remains open. |
| F1 | Frontend | Complete for pilot | Playwright signed in as two firm users and completed the Ratebook and Preflight journey using the normal workspace UI. |
| Q1 | QA and tech lead | Browser gate passed; production build caveat | Focused Maven, app package, TypeScript and Playwright evidence below. Keep the Windows Next worker issue open until a clean production build completes. |
| L1 | Follow-on | Deferred | Prototype parity work, external data feeds, wider bill formats, outcome analytics and private deployment remain future gates. See PM review. |

## Verification evidence

- Backend: `mvnw -pl commercial-billing -am test` passed the full reactor after payment idempotency changes; Commercial Billing reported 66 tests, 0 failures and 1 skipped. This includes PDF-to-PNG, scope, integrity and retention tests, plus payment replay/split-installment service behavior. The skipped PostgreSQL test still needs a configured DB. `mvnw -pl app -am -DskipTests '-Dspring-boot.repackage.skip=true' package` passed earlier with repackaging skipped because the running app held the output JAR. A normal package attempt failed at the Windows JAR rename step.
- Frontend: `npx tsc --noEmit` and targeted ESLint passed after the payment idempotency UI changes. The isolated Next webpack production build passed earlier; default Turbopack was not verified in the isolated copy.
- Browser: `node --env-file="$qaEnv" node_modules/@playwright/test/cli.js test --config tests/playwright.ratebook-preflight.config.ts --grep '@ratebook-preflight' --reporter=list` passed: 1 test, 0 failures. The seeder verifies both users, permissions and the acknowledged pack against the local backend before the run.
- Synthetic outcome: GBP 2,920 invoice → `HOLD`, GBP 1,010 potential exposure from an agreed-rate breach (£210) plus an unapproved timekeeper (£800), with a separate blocked-task finding. Corrected GBP 1,910 revision → `PASS`, zero exposure. The initial revision remains in history; manual `SUBMITTED` and `ACCEPTED` outcomes are persisted and replay-safe.
- Machine-readable evidence: [ratebook-preflight-outcomes.json](qa-artifacts/ratebook-preflight/workflow-local-Ratebook-an-86cfa-workflow-ratebook-preflight/ratebook-preflight-outcomes.json).
- Playwright screenshots: [published guideline](qa-artifacts/ratebook-preflight/workflow-local-Ratebook-an-86cfa-workflow-ratebook-preflight/guideline-published.png), [active Ratebook agreement](qa-artifacts/ratebook-preflight/workflow-local-Ratebook-an-86cfa-workflow-ratebook-preflight/ratebook-active.png), [Preflight hold](qa-artifacts/ratebook-preflight/workflow-local-Ratebook-an-86cfa-workflow-ratebook-preflight/preflight-hold.png), and [accepted corrected invoice](qa-artifacts/ratebook-preflight/workflow-local-Ratebook-an-86cfa-workflow-ratebook-preflight/preflight-accepted.png).
- Source UI screenshots: [author citation](qa-artifacts/ratebook-preflight/guideline-source-citation.png), [independent publisher review](qa-artifacts/ratebook-preflight/independent-publisher-source-review.png), [invoice finding review](qa-artifacts/ratebook-preflight/guideline-finding-source.png), and [two recorded payment installments](qa-artifacts/ratebook-preflight/payment-outcome-received.png). Three focused Playwright tests mock API responses and verify the author form, separate publisher review-before-publish, page images, finding download and two equal same-day payment entries. They do not prove backend persistence or storage upload.
- Runtime environment: local PostgreSQL summary verification passed, and Liquibase changesets 003–006 applied. Migration tests passed 2/2. Remote MinIO upload/readback and metadata persistence now pass through the private tunnel; authenticated guideline page-preview acceptance remains separate.

## Storage reachability investigation

**Read-only server diagnosis, 26 November 2026:** the backend configuration points MinIO to `http://207.180.234.151:9000/`. On the server, MinIO is healthy and its health check plus console return HTTP 200 on `127.0.0.1` (`9000` API, `9001` console). Both ports are bound to loopback, so requests to the server public IP fail; from the workstation TCP/22 connects while TCP/9000 times out. The endpoint is a literal IP, so DNS is not the cause. No OpenGate service/container and no Nginx storage route were found in the checked server configuration. No settings or services were changed.

**Meaning:** MinIO is running; the network path configured for the backend is not. For local development, use a private SSH tunnel and point only the local backend at that forwarded endpoint, or run the backend on the server's private Docker network. Do not expose the object store publicly merely to make the test pass. Once the approved private path is available, run real upload/download and retention acceptance. OpenGate may refer to something outside the checked server stack; it was not found among the checked services.

## PM acceptance review and remaining product scope

The PM review compared the current Lysp implementation with the advisor PDF and both shared prototypes. It accepts the local pilot as a coherent first vertical slice, but not as the advisor's complete pitch-to-paid-invoice workflow.

Prioritised gaps to close before claiming full prototype parity:

1. **Rates and client coverage:** client/group/sub-entity identity, standard-versus-agreed rates and discounts, covered e-billed clients, guideline requests, and any separate review gate for imported rate-feed changes.
2. **Guideline evidence:** PDF source-document intake and page/clause provenance are implemented and unit/UI tested. Storage-service upload/readback is accepted; authenticated guideline page review still requires its own integrated acceptance. Rule extraction remains manual, with no AI extraction claim.
3. **Preflight breadth:** platform/client policy checks, a wider rule library and billing formats, actionable exception disposition, partner approval requests and correction/fix-pack workflow.
4. **Paid-outcome loop:** manual payment facts are captured with amount, invoice currency, revision history and retry-safe event identity. Still connect verified submission/client response/reduction/payment facts to source transactions, reconcile proposed, billed and paid balances, and provide currency-safe actual-outcome analytics that inform pricing.
5. **Distribution and deployment:** PMS/e-billing read integrations and the eventual single Lysp deployment on firm-controlled infrastructure need their own access, security and operational acceptance gates.

The complete findings and evidence are recorded in [LYSP_RATEBOOK_PREFLIGHT_PM_REVIEW.md](LYSP_RATEBOOK_PREFLIGHT_PM_REVIEW.md). Treat all five items as open product work; do not imply that the current CSV pilot already performs them.

## Runtime recovery and latest verification · 27 November 2026

- The Next app/tracker is serving on localhost:3001. Playwright passed the live invoice-identity UI/API/database journey and the tracker filter journey; refreshed screenshots are in `lysp-frontend/public/ratebook-preflight-evidence`.
- The full Maven reactor package now succeeds after stopping the stale backend JVM that held the output JAR. The focused Commercial Billing identity suite previously passed 41 tests.
- Recovery brought the backend back on loopback 8080 with isolated PostgreSQL 16.16 on 5433; all 154 Liquibase changesets and focused PostgreSQL mapping/coverage tests (13/13) pass. The private tunnel on 19000 authenticates to MinIO. A real FileStorageService smoke test verifies temporary PDF upload, PostgreSQL metadata, firm isolation, byte-for-byte download and removal of both the object and metadata. No remote database is used.

## Identity acceptance correction · 27 November 2026

An independent PM follow-up correctly rejected the earlier mocked screenshot with zero invoice lines and manually typed identifiers. D14 was subsequently implemented and accepted after explicit authenticated biller confirmation, effective client/entity hierarchy checks, five PostgreSQL tests and a live UI/API/database Playwright journey passed. The reviewer accepted D14 on 27 November 2026; the decision and artifacts are in [the D14 acceptance record](lysp-frontend/public/ratebook-preflight-evidence/invoice-identity-pm-acceptance-2026-11-27.md). The CSV parser still does not derive client, entity or matter candidates from invoice contents; that remains tracked under R01.




## Latest follow-on: invoice identity preview · 27 November 2026

R01 is active. Preflight now accepts optional source columns for invoice reference, matter reference, currency, client ID and entity ID; it preserves identifier text (including leading zeroes), rejects conflicting values across rows, and offers an authenticated, firm-scoped, effective-date exact-mapping preview. The upload endpoint reparses the same file and rejects submitted identity values that differ from the source. A new or corrected file clears prior attestation; a mapped preview never confirms identity. The UI displays candidates and source values before the biller confirms. Focused Maven verification passes (29 tests), TypeScript passes, and one mocked Playwright UI journey passes. The initial preview screenshot is mocked API evidence; separate authenticated live UI/API/PostgreSQL evidence now verifies exact matter mapping, service-date resolution and all three reloaded revisions. Independent PM accepted this narrow live slice. The invoice detail separately displays the submitted matter reference and resolved canonical Ratebook target. Broader R01 source-of-truth, duplicate/merge, alias and design-partner decisions remain open.

## Remote storage verification · 27 November 2026

The earlier storage diagnosis found MinIO bound to server loopback, with the public endpoint unreachable. Local development now uses the existing SSH forward on 127.0.0.1:19000 and matching server credentials held only in the ignored local .env; no server-side settings or remote database were changed. The opt-in RemoteMinioSmokeTest passed 1/1 against the real FileStorageService: it uploaded a temporary PDF, verified PostgreSQL metadata and firm scoping, downloaded and compared the exact bytes, asserted the MinIO object was absent after deletion, and removed the metadata row. See the [smoke report](lysp-frontend/public/ratebook-preflight-evidence/remote-minio-smoke-2026-11-27.md). Authenticated guideline authoring and rendered-page preview acceptance remain open.
