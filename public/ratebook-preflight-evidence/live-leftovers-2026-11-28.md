# Live check: leftover gaps (2026-11-28)

**Evidence type:** mixed. The local backend was restarted (not a deploy) at lysp-backend `0ad2759` on branch `ratebook-preflight-e2e`.

## Boot
- `Started LyspApplication` in 49 s.
- The log has 0 ERROR lines.
- Migration commercial-billing 060 (letter grade mapping) applied.

## LIVE (real API, seeded logins)
- **Summary consistency (D-68).**
  - `/v1/preflight/summary` reports holds 5, reviews 10, ready 0.
  - The latest-only check list, paged at 100, holds 15 checks, and its effective verdicts are HOLD 5 and REVIEW 10.
  - The two match exactly.

## Covered by the Postgres lifecycle tests, not live
These tests run the real HTTP stack against a throwaway Postgres database with Liquibase applied.

- **Risk register:** reading, dismissing and restoring rows, Word and Excel export, client 403, unknown run 404 (UAT-124).
  - Not checked live because the local database has no guideline ingestion runs.
  - A live run needs the model provider, which is an external block (D-67).
- **Rejection-log re-check:** pricing 200, billing and client 403.
- **Paired PDF hold:** a mismatch holds the check; a corrected PDF clears it to READY; the summary stays equal to the list.
- **Letter grade mapping:** covered by `LetterGradeMappingTest`.

Why they were not run live: the local database has no rejection logs or letters. Rebuilding that setup by hand would only repeat these tests.

## Not covered
- No browser screenshots in this pass.
