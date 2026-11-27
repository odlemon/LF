# Local PostgreSQL runtime verification

**Date:** 27 November 2026 (Africa/Harare)  
**Status:** D01 runtime acceptance complete; authenticated browser acceptance remains tracked separately.

- PostgreSQL **16.16** is installed under the current user's Local AppData, with a separate data directory. No Windows service or administrator installation was needed.
- The database binds only to `127.0.0.1:5434` and uses SCRAM-SHA-256 authentication.
- The isolated database is `lysp_codex_r08_dev_20261127`; application role `lysp_codex_r08_app` authenticated successfully.
- The main Lysp backend is listening on `8080`. PostgreSQL reports active application connections from `127.0.0.1` to that database, proving the running app uses the local instance.
- Liquibase applied **158/158** changesets on this fresh local database.
- The backend initialized the private MinIO endpoint through the existing loopback tunnel on `19000`; bucket `lysp-bucket` was reported ready.
- The frontend/tracker remains live on `3001`. An unauthenticated request to the protected API returned HTTP 401; this confirms the listener/security response, not an actuator health result.
- A signed-in Playwright journey against this database passed: login, create a disposable client, check an invoice, submit three corrected revisions, then read all revisions and confirmed identity back from PostgreSQL. Result: **1/1**. Screenshot: `invoice-identity-live-confirmed-2026-11-27.png`.
- The shared remote `lysp` database and the existing PostgreSQL 18 data were not modified.

**Still open:** authenticated guideline publication/citation and broader client coverage journeys; these are tracked under R08/R09 and I01. D01 records only the local runtime, database connection, migrations, storage initialization, and the invoice-identity journey verified above.

