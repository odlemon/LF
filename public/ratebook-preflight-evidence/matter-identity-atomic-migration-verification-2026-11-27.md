# Matter identity migration verification · 27 November 2026

## Verified

- `ClientCoverageRepositoryPostgresTest`: 8 passed, 0 failed. Exercises migrations 010–013 against isolated local PostgreSQL, including inclusive date boundaries, ambiguous matches, overlapping ranges, append-only correction history, correction reasons, padded identifiers, TRUNCATE protection, write-fence blocking and the final legacy recheck.
- `PreflightCoverageAssessmentTest`: 5 passed, 0 failed. Billing-route and exception assessment fixtures now include a valid, confirmed matter mapping, matching the production fail-closed identity prerequisite.
- Focused combined run: 13 passed, 0 failed.
- Full Maven reactor test run for `commercial-billing` and its dependencies: 105 passed, 0 failed, 0 skipped.
- Main app package: `mvn -pl app -am -DskipTests package` succeeded.
- Main app package succeeded and restarted on `127.0.0.1:8080`; Liquibase applied migration 013 to the 153 already present (154 total changesets).
- Migration 013 acquires `ACCESS EXCLUSIVE` on the matter identity table, rechecks legacy anomalies while writes are fenced, and reasserts the edit/delete/truncate guards in one transactional changeset. PostgreSQL tests confirm it waits for an open table reader and aborts if a legacy padded identifier is present at the final recheck.
- Unauthenticated probes to `/api/v1/auth/me` and `/api/v1/preflight/checks` returned HTTP 401, confirming the API is responding with authentication enforced.
- Live tracker Playwright test: 1 passed. Screenshot evidence is linked in the live tracker.
- Live matter identity journey: 1 passed against the local UI, API and isolated PostgreSQL. Client/entity IDs and exact matter mapping resolved by service date; three persisted invoice revisions reload as two `CONFIRMATION_REQUIRED` states followed by a `CONFIRMED` latest revision. See [the live journey report](matter-identity-live-acceptance-2026-11-27.md) and screenshot.

## Migration behavior

Migration 012 aborts before installing its stricter guard if existing mappings need manual review. Follow-on migration 013 takes an exclusive table lock, repeats the legacy check and reasserts the strict update, DELETE and TRUNCATE guards atomically; the lock is held through commit. Migration 013 rejects missing or all-whitespace correction reasons (including tabs and newlines), padded identifiers, edits to superseded history, deletes and truncation. Rollback is a no-op because 012 already installed the same protections.

## Acceptance boundary

The live matter mapping UI/API/database journey and migration write fence are verified. Independent PM Erdos accepted the narrow live identity slice after migration 013 and the persisted three-revision journey passed review. The invoice detail now displays the submitted matter reference separately from the resolved canonical Ratebook target; its focused UI regression passes. See [PM acceptance](matter-identity-live-pm-acceptance-2026-11-27.md). R01 remains active for broader client/entity source-of-truth, duplicate and merge rules, cross-system aliases and design-partner validation.
