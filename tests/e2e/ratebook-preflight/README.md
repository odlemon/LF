# Ratebook and Preflight QA

## Run from `lysp-frontend`

```powershell
$qaConfig = 'tests/playwright.ratebook-preflight.config.ts'
node node_modules/@playwright/test/cli.js test --config $qaConfig --list
node node_modules/@playwright/test/cli.js test --config $qaConfig prerequisites.spec.ts
```

The fixture checks need Node, the installed Playwright package and permission to start a Playwright worker. The connected check also needs Playwright's bundled Chromium. Use the dedicated config and selection for this feature. The general platform smoke suite includes hard-coded production URLs.

## Connected run prerequisites

- The environment owner has started the Spring app on IPv4 loopback with the commercial billing migrations applied to a disposable QA database. The current coordination target is PostgreSQL `127.0.0.1:55432`. Use a local profile, synthetic credentials and disabled external mail, storage and model integrations. Supply a local storage substitute only if fixture setup needs it.
- The firm frontend is running in `APP_MODE=firm` with the API variables below set at process startup. For a built Next app, set `NEXT_PUBLIC_API_URL` at build time as well. Spring's default CORS allows `http://localhost:3001`. If CORS is overridden, include the exact firm origin in `LYSP_CORS_ALLOWED_ORIGINS`. The frontend CSP permits the `localhost` API alias, and the test pins that name to IPv4 loopback in Chromium.
- Seed an acknowledged GBP engagement under `QA-RB Northbridge Renewables Ltd` for `QA-RB Hawthorn Storage acquisition` with accepted `ASSOC` at £325/hr and `PARTNER` at £640/hr. Supply its negotiation and client-profile UIDs. Start each full run with a fresh fixture and no existing Ratebook agreement or published guideline for the period on that client. The suite publishes and activates records through the normal APIs.
- Supply two distinct local firm users for the same firm. The editor needs `CLIENT_READ`, `NEGOTIATION_READ`, `RATEBOOK_READ`, `RATEBOOK_WRITE`, `RATEBOOK_ACTIVATE`, `PREFLIGHT_READ`, `PREFLIGHT_WRITE` and `PREFLIGHT_PUBLISH`. The reviewer needs `CLIENT_READ`, `RATEBOOK_READ`, `RATEBOOK_ACTIVATE`, `PREFLIGHT_READ` and `PREFLIGHT_PUBLISH`. `PREFLIGHT_READ` is required to open the Preflight view and review drafts before publishing. The editor's activation and publication permissions let the suite exercise the separate-actor rules. The application's `AdminUserSeeder` and the provisioning pattern in `tests/e2e/platform-smoke.spec.ts` provide reusable local setup logic. Use the pattern with the local URLs above.

## Seed the disposable Windows stack

After backend startup and permission registration, run the optional seeder from `lysp-frontend`. It uses local Python with `psycopg` and `bcrypt`, checks the agreed disposable cluster at `127.0.0.1:55432`, and reads its database password from `%TEMP%\lysp-commercial-billing-pg\local-check-password.txt` inside the process. The fixture transaction creates two users with individual permissions, one client and one acknowledged pack with accepted rates. It starts the test at the acknowledged state, so provisioning needs no portal email, object storage or AI provider. The seeder then verifies both logins and the pack against the backend on port 8080.

```powershell
python tests/fixtures/ratebook-preflight/seed-local.py --seed-disposable-local
# Set $qaEnv to the printed temporary file path. Keep the file contents local.
node --env-file="$qaEnv" node_modules/@playwright/test/cli.js test --config $qaConfig --grep '@ratebook-preflight'
```

The generated file contains local QA credentials and the fixture IDs. It stays under the user temporary directory. Run the seeder again for a fresh scenario after a completed run. When an API check fails after the fixture was committed, keep the printed env path for diagnosis.

## Use a preprovided fixture

```powershell
# Apply these two values when starting Next and in the Playwright shell.
$env:NEXT_PUBLIC_API_URL = 'http://localhost:8080'
$env:BACKEND_API_URL = 'http://127.0.0.1:8080/api'

$env:PLAYWRIGHT_BASE_URL = 'http://localhost:3001'
$env:LYSP_QA_BACKEND_ORIGIN = 'http://127.0.0.1:8080'
# Supply LYSP_QA_EDITOR_EMAIL and LYSP_QA_EDITOR_PASSWORD locally.
# Supply LYSP_QA_REVIEWER_EMAIL and LYSP_QA_REVIEWER_PASSWORD locally.
# Supply LYSP_QA_NEGOTIATION_UID and LYSP_QA_CLIENT_PROFILE_UID for the fixture above.
$env:LYSP_QA_LOCAL_ONLY = '1'
node node_modules/@playwright/test/cli.js test --config $qaConfig --grep '@ratebook-preflight'
```

Set the opt-in after verifying the running local app's backend and database targets. The API client accepts only the configured literal loopback target and follows zero redirects. Chromium uses the two configured loopback origins, blocks service workers, and sends other destinations to a disabled loopback proxy. The suite checks the local login response and synthetic engagement identity before writing fixture data. Playwright JSON evidence, screenshots and failure artifacts are saved beneath `../../qa-artifacts/ratebook-preflight` from this config directory. The temporary environment file contains synthetic credentials and should be removed after the run.

## Expected behavior

The fixture defaults to client `QA-RB-C014` / matter `QA-RB-M042`; the disposable Windows seeder appends a unique run suffix to isolate each browser run. It uses the November 2026 effective window, with approved timekeepers `TK-017` and `TK-026`. `TK-017` has a £360 named rate and takes precedence over the £325 associate rate. Clause 4.2 of the synthetic guideline blocks `L110`.

| CSV line | Draft | Expected finding or result | Exposure |
| --- | ---: | --- | ---: |
| `QA-011` | £1,470 | 3.50h × (£420 − £360) rate variance | £210 |
| `QA-012` | £800 | Unapproved timekeeper and blocked task on the same 1.25h line | £800 |
| `QA-013` | £650 | 2.00h at the £325 associate rate | £0 |
| Draft total | £2,920 | `HOLD` | £1,010 |
| Revised total | £1,910 | `PASS` after correcting `QA-011` and removing `QA-012` | £0 |

The browser imports the engagement, marks rates agreed, activates them under a second login, uploads both revisions and records acceptance. Local API calls prepare the agreement terms and guidelines, evaluate an independent repeat, exercise stale revision and replay behavior, and verify persisted history and outcome events.

## Verify database migrations on the disposable local cluster

The migration acceptance tests are opt-in and reject every URL except `jdbc:postgresql://127.0.0.1:55432/postgres`. They apply the Liquibase master changelog, check the payment idempotency column, indexes and required-key constraint, and use a temporary clone of the outcome table to prove equal installments remain distinct, a same-key retry is ignored, and keyless payment inserts are rejected. A second isolated-schema test seeds a legacy keyless payment and runs changeset 006 to verify its backfill. The tests never point at `application-local.yml`'s remote fallback.

Run it from `lysp-backend` with `JAVA_HOME` set to JDK 21. Set `PREFLIGHT_MIGRATION_TEST_JDBC_URL` to `jdbc:postgresql://127.0.0.1:55432/postgres`, `PREFLIGHT_MIGRATION_TEST_DB_USER` to the local QA role, and `PREFLIGHT_MIGRATION_TEST_DB_PASSWORD` from `%TEMP%\lysp-commercial-billing-pg\local-check-password.txt` without printing its contents. Then run:

```powershell
.\mvnw.cmd -pl app -am '-Dtest=PreflightPaymentIdempotencyMigrationPostgresTest' '-Dsurefire.failIfNoSpecifiedTests=false' test
```

The test is skipped unless that exact loopback JDBC URL is supplied.
