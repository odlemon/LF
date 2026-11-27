# R28 — tenant isolation, roles, OIDC, audit redaction, upload limits (2026-11-27/28)

## How it was tested

- **Real PostgreSQL (16, 127.0.0.1:5434)**. The test setup creates a throwaway database
  `lysp_r28_test_<timestamp>_<rand>`, starts the full application context (`LyspApplication`, profile `r28test`,
  so local-only demo seeders are off) against it, so the app's own Liquibase master changelog migrates it, then seeds
  two firms. The database is dropped `WITH (FORCE)` when the JVM exits. The dev database was not touched.
  Enabled only when `R28_PG_PASSWORD` is set (read from the local superuser `.pw` file by the runner; never printed).
  MinIO is pointed at an unreachable port on purpose, which proves that cross-firm downloads are refused before any
  object-store call.
- **Mocks / standalone MockMvc** for OIDC, audit redaction, safe errors and parser limits. No live IdP. The id_tokens
  are built in memory.

Run (PostgreSQL): `$env:R28_PG_PASSWORD=...; mvnw -pl app -am test -Dtest=R28*PostgresTest`
Run (unit): `mvnw -pl user-management,audit-trail,security,commercial-billing -am test -Dtest=R28*Test`

## Results

| Suite | Kind | Tests | Result |
|---|---|---|---|
| R28RatebookCrossFirmPostgresTest | real PG, full context | 6 | pass |
| R28PreflightCrossFirmPostgresTest | real PG, full context | 7 | pass |
| R28TenantIsolationPostgresTest | real PG, full context | 7 | pass |

The Postgres suites were run from an isolated copy of the source tree, because other agents were compiling the shared `target/` folders at the same time. Two in-progress test files from the guideline-ingestion and catalogue work did not compile in that copy and were left out of it. Final result: 20 Postgres tests and 41 unit tests, 0 failures.
| R28OidcRoleMappingTest | mocks | 12 | pass |
| R28AuditRedactionTest | unit | 5 | pass |
| R28StandardFirmRoleProvisionerTest | unit | 4 | pass |
| R28SafeErrorWebTest | standalone MockMvc + real advice | 5 | pass |
| R28PreflightParserLimitsTest | unit | 3 | pass |
| Existing SsoUserProvisionerTest, IdentityProviderConfigServiceTest, AuditTrailServiceTest | unit | 12 | pass |

## What the PostgreSQL tests prove (firm B never reads or changes firm A's data)

In each case firm B's real, active user is signed in exactly as JwtAuthFilter does it. Each check is followed by a
row count showing firm A's data is unchanged.

- **Ratebook agreements and rate terms**
  - The repository lookups are firm-scoped.
  - These calls all answer 404: get, history, list, listForClient, update, agree, activate, amend, returnToDraft, and create for A's client.
  - Rate-term list/add/remove answer 404.
  - A forged `firmUid` claim from B's user is refused with AccessDenied.
  - The database FK refuses a firm-B term pointing at A's agreement.
- **Preflight**
  - These are firm-scoped and answer 404 for B: check get, revisionDiff, actionList, summary, list (by client and unfiltered), and recordOutcome.
  - Manual-review request, decide and withdraw are refused, and so are partner-exception request, decide and withdraw.
  - The repository-level history and exception lookups return nothing for B.
  - The schema refuses a check whose firm differs from its invoice's firm, and a ledger event crossing firms. Ledger events are append-only.
- **Invoice ledger events**
  - The ledger and record calls answer 404 for B. VerifiedLedgerReader facts and scope return nothing for B.
- **Guideline source documents**
  - The repository find, list and referencesFile calls are firm-scoped.
  - The service list and download answer 404, including when B names its own client with A's document uid.
  - The rows are immutable.
- **Variance runs and items**
  - run, item, assign and resolve answer 404 for B. runs and queue for A's client return nothing for B.
  - No item events were written.
- **Engagement letters and person matches**
  - These answer 404 for B: overview, download, acknowledge, upload, and person-match overview, suggest and decide.
  - The composite FK refuses a firm-B match against A's letter.
- **Front door**
  - get and blockingFlags for A's pricing request answer 404 to B.
- **File metadata and downloads**
  - getByUid and getAllForFirm are scoped.
  - getFileStream answers 404 to B before MinIO is contacted.
  - A delete by B is a silent no-op, and the row is still there afterwards.
  - The DB trigger refuses deleting a file that a guideline source document cites.
- **Client-portal (CLIENT_USER) principal**
  - Refused with AccessDenied by Ratebook, variance, engagement letters and front door, even for its own client.

## Per-client access — what exists

- **Data-room matter access restrictions (`matter_access_restrictions`, `ComparableAccessPolicy`)** are the only
  per-client restriction in the code.
  - They filter historical comparables (data-room context and pricing scenarios) by client name.
  - A restriction is either firm-wide or a per-user wall.
  - The test proves a firm-wide bar applies to every user of that firm, a per-user wall applies only to the named user (email match is case-insensitive), and neither leaks to another firm.
- **Design gap (not invented around):** Ratebook, Preflight, variance and engagement letters have **no per-client or
  per-matter restriction**.
  - Any firm user holding RATEBOOK_* or PREFLIGHT_* sees every client of the firm, including clients under an ethical wall in the data room.
  - Their `requireClient` only checks that the client belongs to the caller's firm.
  - Closing this needs a product decision on whether walls apply to commercial billing, and on matching by client uid rather than name.

## Defects found and fixed

1. **SSO cross-tenant account takeover (high).**
   - `SsoUserProvisioner` resolved a returning SSO user by email (global) and never checked that the user's firm matched the identity provider's firm.
   - A firm that configured an IdP for another firm's email domain, or any IdP asserting an address it does not own, would get that other firm's user, roles and a session in that tenant.
   - Now refused with `firm_mismatch`.
   - `IdentityProviderConfigService` also now refuses to federate an email domain that another firm already federates.
2. **New tenants had no standard roles.**
   - Provisioning created only an all-permissions ADMIN. There was no Billing, Pricing Director, Partner, Finance, CRM, BDM or Auditor role, and SSO's default role (CRM) did not exist, so first SSO login failed.
   - The matrix is now one definition (`StandardFirmRoles`) applied by `StandardFirmRoleProvisioner`. That provisioner is used both by AdminUserSeeder (default firm, re-synced each boot) and by `FirmProvisioningController`.
3. **Tenant ADMIN received FIRM_CREATE.**
   - That let any firm's admin provision further tenants.
   - It is now platform-only, like DEMO_REQUEST_*.
   - Side effect: a provisioned firm's ADMIN can no longer call `GET /v1/firms`, which is gated on FIRM_CREATE and returns only the caller's own firm. `GET /v1/firms/{uid}` (FIRM_READ) still works.
4. **Provisioning error echoed the raw exception message**, which could include driver/SQL text. It is now logged, and the caller gets a fixed message.
5. **Malformed multipart answered 500.** It now answers 400 with a fixed message. An oversized upload answers 413 in the standard body shape.
6. **Audit trail had no redaction step.**
   - `AuditTrailService` now passes every free-text field through `AuditRedactor` before persisting, and bounds each to its column length.
   - Redacted: passwords, tokens, JWTs, bearer/basic credentials, API keys (Anthropic/OpenAI/AWS/Google/GitHub/Slack shapes), OIDC client secrets, PEM keys, URL credentials, IBAN, sort code and account numbers, Luhn-valid card numbers, file contents and long base64 blobs.
   - Control characters are stripped.
   - Today's descriptions were already static or non-sensitive, so this is defence in depth.

## OIDC / roles (mocked)

- Spring's `OidcIdTokenValidator` is the validator the default decoder factory installs for every registration Lysp builds. Using it:
  - an id_token from the configured issuer for this client passes
  - an unknown issuer is rejected
  - a wrong audience is rejected
  - an expired token is rejected
- The OIDC user is mapped to their own firm's role and that role's permissions, and nothing more.
- First login provisions the user into the IdP's firm with only the configured default role.
- These are each refused: an unknown or inactive provider, a firm without the default role, an email outside the domain (including a look-alike suffix), and a user of another firm.
- The SSO success handler issues the internal JWT with the user's own `firmUid`.

## Upload and parser limits

- **Existing caps, confirmed in code:**
  - multipart 50 MB file / 55 MB request
  - invoice CSV/LEDES 2 MB and 10,000 rows
  - preflight batch 200 files / 50 MB
  - rate import 2 MB / 5,000 rows / 50 XLSX columns
  - variance extract 5 MB / 20,000 rows
  - guideline PDF and engagement letter 20 MB
- **New tests:**
  - an invoice CSV over the row cap is rejected
  - binary garbage, empty and broken-LEDES uploads are rejected
  - a variance extract over the byte cap, over the row cap, or containing garbage is rejected
- All of these raise `InvalidRequestException` (400). The messages contain no path, class name or SQL.
- Through the real advice chain:
  - 413 oversize, 400 malformed multipart, 400 missing part, 400 malformed JSON
  - 500 generic message with no SQL or path, 409 fixed message, 403 fixed message

## Remaining gaps (honest)

- Per-client walls do not cover commercial billing (see above).
- Existing provisioned firms are not back-filled with standard roles automatically. Only the default firm (at boot) and new firms get them. Remedy: call `StandardFirmRoleProvisioner.seedStandardRoles(firmUid)` once per existing firm.
- id_token signature (JWKS) verification is Spring's and is not re-tested.
- The non-discovery OAuth2 fallback has no id_token at all, so the identity rests on the userinfo email.
- `SsoOidcUserService` falls back to `preferred_username` when email is missing, but builds the user with name attribute `email`. That fallback therefore cannot work. Pre-existing; not changed.
- `email_verified=false` is not refused.
- Commercial-billing event tables keep user-entered reasons verbatim. Only `audit_events` is redacted.
- LEDES row cap (10,000) is enforced in code but not exercised with a full-size LEDES file in tests.
- `server.error.include-message=always` still applies to errors raised outside Spring MVC (filters). No leak was found there, but it is not tested.
