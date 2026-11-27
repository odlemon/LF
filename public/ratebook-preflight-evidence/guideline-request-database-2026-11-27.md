# Guideline request database verification

**Date:** 27 November 2026  
**Result:** Passed on the isolated development database

## What was verified

- Liquibase applied all **158/158** changesets. Migration 016 added the client-wide open-request constraint.
- The isolated database had no pre-existing client-wide duplicate open requests. The new index is present on `(firm_uid, client_profile_uid)` for requests whose status is not `CLOSED` or `CANCELLED`.
- The migration refuses unsafe legacy data. The PostgreSQL test creates an open request for another entity under the same client, confirms the migration guard raises SQLSTATE `23514`, removes that duplicate, then applies the migration.
- After migration, PostgreSQL rejects a second open request for the same client even when it names a different entity (SQLSTATE `23505`). A closed request can still be followed by a new request.
- Firm-scoped coverage lookup was checked against a client belonging to another firm.

## Test evidence

- `GuidelineRequestServiceTest`: **26 passed, 0 failed**.
- `GuidelineRequestRepositoryPostgresTest`: **1 passed, 0 failed, 0 skipped** against PostgreSQL.
- Main backend package: **BUILD SUCCESS**.
- Backend is listening on port 8080. An unauthenticated request to the protected API returned HTTP 401, as expected.
- Independent PM re-review: no P1/P2 blockers. The SQL safety guard is exercised against PostgreSQL; the Liquibase precondition parser itself was not separately run by the test.

## Environment

The machine has no usable local PostgreSQL server. For this verification, the app used a newly created isolated development database on the private server through a loopback-only SSH tunnel. The shared `lysp` database was not migrated or modified. A temporary test role was removed after the PostgreSQL test.

## Remaining acceptance work

Authenticated end-to-end browser-to-API-to-database acceptance, firm-timezone policy, canonical matter IDs, exception linkage, reminders, live Clio OAuth/import and broader Ratebook/Preflight workflow parity remain open. Overall tracker progress remains **20/68 items (29%)**.
