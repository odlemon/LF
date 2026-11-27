# Live matter identity journey · 27 November 2026

## Result

**Passed: 1/1 Playwright journey** against the main Lysp frontend (`localhost:3001`), main backend (`127.0.0.1:8080`) and isolated local PostgreSQL (`127.0.0.1:5433`), after migration 013 was applied. No remote customer database or provider account was used.

The authenticated firm administrator created a disposable client through the UI/API, recorded Brightflag client and entity IDs, and added an exact matter-ID-to-Ratebook-reference mapping with effective dates and provenance. Preflight resolved the client, entity and matter as `MATCHED` for the service date. It persisted three linked invoice revisions: revisions 1 and 2 remained `CONFIRMATION_REQUIRED`; revision 3 became `CONFIRMED` only after the biller re-entered identifiers for the corrected file and explicitly confirmed. Fresh authenticated GET requests reloaded **all three** revisions and verified their persisted state, predecessor links and latest-revision flags. The UI now displays the resolved canonical Ratebook target under service-date evidence and labels the separately submitted matter reference, avoiding a false “Not provided” when the user supplied a mapped source matter ID.

Selecting a corrected file intentionally clears manually entered client/entity IDs and the confirmation checkbox. The test re-enters the identifiers and confirms again for the final revision, exercising the safeguard against carrying identity attestation across file changes.

## Evidence

- Playwright: `tests/e2e/ratebook-preflight/invoice-identity-live.spec.ts` · 1 passed after migration 013, including persisted GET checks for revisions 1, 2 and 3.
- Live UI screenshot: `invoice-identity-live-confirmed-2026-11-27.png`.
- Focused UI regression: `invoice-identity-ui.spec.ts` passes with the resolved Ratebook-target display assertion; `npx tsc --noEmit` passes.
- PostgreSQL check rows: three revisions linked by `previous_check_uid`; identity states were `CONFIRMATION_REQUIRED`, `CONFIRMATION_REQUIRED`, `CONFIRMED`. The final service-date result recorded client, entity and matter as `MATCHED`, with the exact matter mapping UID and confirming actor/time.
- The test account and temporary client profile were created only in the isolated local QA database. The login and role are disabled, the profile is soft-deleted and the temporary password file is cleared; matter mapping and invoice revision history remain attached to the hidden QA client for auditability.

## Acceptance boundary

The independent PM accepted the narrow live identity slice on 27 November 2026 after migration 013, database lock/legacy-anomaly tests and three-revision persistence checks. The PM also identified a presentation mismatch in the first captured screenshot; the detail panel now separates the submitted reference from the resolved Ratebook target, and the mocked UI regression verifies that display. Broader R01 identity-master-data decisions, including authoritative source selection, duplicate detection, merge/alias policy and design-partner validation, remain open. This is not acceptance of full workflow parity.
