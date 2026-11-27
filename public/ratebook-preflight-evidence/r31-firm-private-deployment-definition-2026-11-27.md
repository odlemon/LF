# R31: Lysp firm-private deployment definition (27 Nov 2026)

**Status:** Defined. This is the single reference deployment for a firm that runs Lysp on infrastructure it controls (its own VPC or on-premises). The firm's infrastructure team signs it off using the acceptance checklist in section 12.

**Chosen direction:** one Lysp product, one backend deployable. Ratebook and Preflight stay inside the `commercial-billing` module of the modular monolith. No separate Ratebook or Preflight service, database or release train.

**Sources:** `DEPLOYMENT.md`, `SERVER_HANDOFF.md`, `SSO_KEYCLOAK.md`, `SECURITY_FINDINGS.md`, `SECURITY_HARDENING_REMAINING.md`, `lysp-backend/docs/SYSTEM_OVERVIEW.md`, `application.yml` (structure only), R27 storage evidence, R36 DR acceptance. No secret values appear in this document. Secrets are referred to by variable name or storage class only.

---

## 1. Topology

```
                Firm network (VPC / on-prem). Nothing below is internet-facing unless the firm chooses.
 Firm users ──TLS──► Reverse proxy (nginx or firm LB/WAF), TLS 1.2+
                       ├─ app.<firm-domain>     → Next.js firm surface      :3021
                       ├─ client.<firm-domain>  → Next.js client portal     :3022  (optional; see 2.5)
                       └─ /api on each host     → lysp-backend (one JAR)    :8090 (internal only)
                                                     ├─► PostgreSQL 16          :5432 (private subnet)
                                                     ├─► S3-compatible store    :9000/443 (MinIO or firm S3)
                                                     ├─► Firm IdP (OIDC) direct, or via Keycloak broker
                                                     ├─► [optional] AI provider, only via the ai-config gateway (R10)
                                                     └─► [optional] Clio Manage API, only if the connector is enabled
 Management port :8091 (actuator health/metrics) → internal monitoring network only
```

| Component | What it is | Instances | Notes |
|---|---|---|---|
| `lysp-backend` | Java 21, Spring Boot 3.3. Runnable module `app` bundles all modules (`commons`, `security`, `audit-library`, `audit-trail`, `user-management`, `firm`, `filestorage`, `data-room`, `ai-config`, `ai-engine`, `intake`, `knowledge`, `pricing`, `approval-workflow`, `negotiation`, `discount`, `billing`, `analytics`, `reporting`, `commercial-billing`, ...) | **1 active** (reference). Second instance only after the login throttle moves to a shared store (see 9.4) | Bound to the private network. Never published directly |
| Frontend | Next.js 16 / React 19. One build serves every surface; `NEXT_PUBLIC_API_URL=/` so each surface calls `/api` on its own host (no CORS, no third-party cookies) | 1 per surface | Landing/marketing surface is **not deployed** in firm-private installs |
| PostgreSQL 16 | Single database `lysp`, schema owned by Liquibase | Primary + streaming replica or managed HA | App connects with a non-superuser role (see 4) |
| Object store | MinIO (shipped reference) or the firm's S3-compatible service | Versioned bucket, SSE on | Holds guideline source PDFs, data-room files, uploads |
| Reverse proxy | nginx reference config shipped; firm LB/WAF acceptable | HA pair at the firm's option | Terminates TLS, sets `X-Forwarded-*`; backend uses `forward-headers-strategy: framework` |
| Keycloak | Optional OIDC broker when the firm IdP is SAML-only or the firm wants a broker | 1 + its own DB (separate database, may share the PG cluster) | Not required when the IdP speaks OIDC |

**Egress policy (default deny):**

| Destination | Required? | Condition |
|---|---|---|
| None | Core Ratebook, Preflight, review, approval, audit and reporting need **no outbound internet** | Default |
| Firm IdP / Keycloak | Yes if SSO is used | Usually internal |
| AI provider endpoint(s) | No | Only if the firm enables AI **and** the client's AI policy permits it (R10 gate: permitted / local-only / not-permitted). Local-only means a firm-hosted model endpoint inside the boundary. Prohibited clients get the deterministic/manual path |
| Clio Manage API | No | Only if the Clio connector is enabled for the firm. Allow-list Clio's API host for the firm's region only |
| Package/OS mirrors | Upgrade time only | Via the firm's mirror or proxy |

---

## 2. Identity and access

### 2.1 Authentication
- **SSO is the production login path.** Lysp is a generic OIDC relying party (`DynamicClientRegistrationRepository`, issuer discovery). The firm's IdP (Entra ID, Okta, ADFS, Ping) is configured by **issuer URL** only; endpoints come from discovery, verified at save time (`POST /v1/sso/identity-providers/verify-issuer`).
- **SAML IdPs** are brokered through Keycloak (documented and verified in `SSO_KEYCLOAK.md`, 23/23 checks). Redirect URI: `https://app.<firm-domain>/api/login/oauth2/code/<providerName>`.
- **Email domain is an authorization boundary.** `SsoUserProvisioner` refuses identities outside the configured domain even if the IdP authenticated them.
- **MFA is enforced by the IdP**, not by Lysp. Conditional-access policy is the firm's.
- **Password login is disabled for firm users** once SSO is live, except the break-glass accounts below. (Lysp has no self-service password reset; SSO removes that gap.)
- Sessions: Lysp issues its own JWT after the OIDC callback. Signing keys are firm-held secrets (section 3).

### 2.2 Role mapping
IdP groups map to Lysp roles; roles carry permissions. Lysp enforces permissions with `@PreAuthorize`; the IdP never grants permissions directly.

| IdP group (example) | Lysp role | Ratebook / Preflight permissions |
|---|---|---|
| `lysp-partners` | Partner | `RATEBOOK_READ`, `PREFLIGHT_READ`, `PREFLIGHT_REVIEW` |
| `lysp-billing` | Billing | `RATEBOOK_READ`, `RATEBOOK_WRITE`, `PREFLIGHT_READ`, `PREFLIGHT_WRITE` |
| `lysp-pricing-director` | Pricing Director | `RATEBOOK_READ`, `RATEBOOK_ACTIVATE`, `PREFLIGHT_READ`, `PREFLIGHT_PUBLISH` |
| `lysp-auditors` | Auditor | Read-only: `RATEBOOK_READ`, `PREFLIGHT_READ`, audit-trail read. No write, review or activate |
| `lysp-admins` | Firm Admin | User/role/SSO/settings administration. **Not** granted `RATEBOOK_ACTIVATE` or `PREFLIGHT_REVIEW` by default |

Rules:
- Default role for a first-time SSO user is the least-privileged role (Auditor-read or none). Elevation is by IdP group.
- Independence is enforced in the product: the drafter/agreer of a Ratebook agreement cannot activate it (409), activation needs `RATEBOOK_ACTIVATE` held by a different person (verified live, roles evidence 27 Nov).
- Group-to-role sync on each login; removing a user from the IdP group removes the role at next login, and disabling the user in the IdP blocks login immediately. JWT lifetime is the bound on stale access (target 60 min or less).

### 2.3 Break-glass
- Two named local admin accounts per firm, password login only, credentials sealed in the firm's vault with dual control.
- Every break-glass login raises an alert (section 7) and is reviewed within 1 business day.
- Seeded demo/test users and demo firms are **never** present in a firm install (Liquibase `dev/test/local` contexts are not run; see 8).

### 2.4 Lysp staff access
None by default. Support access is a time-boxed, firm-approved account through the firm's IdP, logged like any other user. Lysp holds no standing credentials to the firm environment.

### 2.5 Client-portal isolation
- The client portal is a separate surface on its own host with a **separate token type** (`client-jwt`, separate signing key). Portal tokens are refused on firm APIs (verified R27: portal user 403 on Preflight documents).
- Portal is **off** in the reference install. If enabled, it is the only surface that may be published beyond the firm network, through the firm's WAF, and only the `client.` host is exposed.

---

## 3. Secrets

| Secret (env var / class) | Held in | Rotation |
|---|---|---|
| DB credentials (`DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`) | Firm secret manager (Vault, AWS SM, Azure KV) or root-only `0600` env file loaded by systemd `EnvironmentFile` | 90 days, and on staff change |
| Firm JWT signing key (`LYSP_JWT_SECRET`), client JWT key (`LYSP_CLIENT_JWT_SECRET`) | Secret manager | 180 days or on suspicion. Rotation invalidates sessions (planned, announced) |
| AI-config / connector encryption key (`AI_CONFIG_ENCRYPTION_KEY`, used by `AiApiKeyEncryptor` and connector token encryption) | Secret manager | Yearly; rotation requires re-encryption job (Lysp ships it with the release that introduces rotation) |
| Object-store keys (`MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`) | Secret manager; prefer workload identity/IAM role on firm S3 | 90 days |
| OIDC client secret | Stored encrypted in Lysp DB via SSO settings; source copy in the firm vault | Per firm IdP policy |
| Clio OAuth client secret, AI provider API keys (`ANTHROPIC_API_KEY`/`OPENAI_API_KEY` env only if the firm enables AI; preferred: admin UI) | Entered through admin UI, stored encrypted at rest in DB, never returned by the API | Per vendor policy |
| Break-glass passwords, Keycloak admin | Firm vault, dual control | After each use |

Hard rules:
- `application.yml` has **no credential defaults**. `JwtSecretGuard` refuses to start if a signing key is missing or under 32 bytes. Do not weaken this.
- **Never** in container images, JARs, Git repositories, CI logs, application logs, tickets or chat. Frontend `.env.production` contains no secrets by design.
- Lysp release artifacts are built without any environment-specific values; the same image runs in every firm.
- Production sets `LYSP_API_DOCS_PUBLIC=false` and all `SERVER_ERROR_INCLUDE_*` to `never` (no Swagger, no stack traces to users).
- Secret scanning runs on every Lysp release build (history sweep already clean per `SECURITY_HARDENING_REMAINING.md`).

---

## 4. Encryption

| Layer | Requirement |
|---|---|
| In transit, external | TLS 1.2 minimum, TLS 1.3 preferred; HSTS; HTTP→HTTPS redirect; certificates from the firm's CA or ACME |
| In transit, internal | TLS between proxy and backend where the firm's policy requires it; TLS (`sslmode=verify-full`) to PostgreSQL; HTTPS to the object store |
| PostgreSQL at rest | Volume/disk encryption (LUKS, cloud KMS-backed disk, or managed-DB encryption) with a firm-held key |
| Object store at rest | Server-side encryption (SSE-S3 or SSE-KMS) on the bucket; bucket policy denies unencrypted puts |
| Application-level | Connector OAuth tokens (Clio access/refresh), AI provider keys and OIDC client secrets are encrypted before storage (implemented). Secrets are never returned by any API |
| Backups | Encrypted at rest with a firm-held key, separate from the production key; restore credentials held by the firm (R36 D8) |
| Cookies | OAuth state cookie is HMAC-signed, `Secure`, `HttpOnly`, `SameSite=Lax` (SSO-01/02 fixed) |

---

## 5. Backups and restore drills

R36 is the acceptance standard; it is reproduced as obligations here.

| # | Obligation in the firm deployment |
|---|---|
| D1 | Daily full PostgreSQL backup plus continuous WAL archiving. **RPO ≤ 15 min** |
| D2 | Restore into a clean instance from backup alone. **RTO ≤ 4 h** database, app healthy, SSO login works |
| D3 | Row counts per table match the source at the backup point (`lysp-backend/ops/dr-drill.js`) |
| D4 | Append-only triggers still refuse UPDATE/DELETE on event tables after restore; FKs and CHECKs present |
| D5 | Object-store bucket versioning on, replication or backup copy, deletes retained ≥ 30 days |
| D6 | Every document referenced in Postgres exists in the object store with matching SHA-256 and size |
| D7 | Restore order: object store first, then the database to a point no later than the object snapshot |
| D8 | Backups encrypted and access-controlled; restore credentials held by the firm |
| D9 | Drill quarterly and after every major upgrade, recorded with timestamps |

Backups are stored outside the production account/cluster (separate account, site or immutable/WORM storage). Local drill already passed D2, D3, D4, D6 on 27 Nov; D1 PITR, D5 and D8 are proven only in the firm environment.

---

## 6. Retention, immutability and legal hold

- **Append-only event tables.** Review, partner-decision, pre-bill approval, exception and lifecycle events are protected by database triggers that refuse UPDATE and DELETE (verified surviving restore, R36 D4). Corrections are new events, never edits.
- **Guideline source retention.** Migration `commercial-billing/027-guideline-source-retention.sql` makes guideline source documents immutable; `file-storage/004-retain-cited-guideline-sources.sql` refuses deletion of file metadata cited by a guideline at database level. The app also returns 409 on deletion of a cited file (R27).
- **Database role separation.** The application role owns no tables and cannot drop or disable triggers; schema changes run under a separate migration role used only during upgrades.
- **Retention periods (configurable per firm, defaults below).** Ratebook agreements and revisions, Preflight results, decision events and audit trail: **7 years after matter close** (default; firm sets 6–10 to match its record policy). Uploaded rate-import files are stored as SHA-256 digests only (no object). Application logs: 90 days hot, 1 year archived. Backups: 35 days daily, 12 monthly.
- **Expiry is a controlled job, not an ad-hoc delete.** Records past retention are purged by a firm-approved, audited purge run that skips anything under legal hold and writes its own audit events. Until the purge job ships, nothing is purged automatically (fail-safe).
- **Legal hold.** Hold is set per client or matter by an Admin with an audit event; held records are excluded from purge and object-store lifecycle rules. Object-store lifecycle rules never expire current versions of cited documents.

---

## 7. Audit

- The `audit-trail` and `audit-library` modules record who, when, what and which firm for every lifecycle action: agreement import, agree, activate, revise, withdraw; Preflight run, publish; review request, partner decision, exception accept/decline; pre-bill approval; SSO/role/settings changes; connector connect/disconnect/sync; file upload/download/delete attempts.
- Decision events are append-only (section 6) and carry the acting user from the authenticated principal, never from the request body.
- Auditor role reads the trail; nobody can edit it. Audit reads of sensitive objects are themselves logged.
- **Export:** audit and application logs ship to the firm's SIEM (syslog/JSON over the firm's collector). Secrets and tokens are never logged; audit-log redaction is tested under R28.

---

## 8. Monitoring and alerting

Backend exposes Spring Boot Actuator on a **separate management port bound to the internal monitoring network** (`management.server.port=8091`, endpoints `health`, `health/liveness`, `health/readiness`, `prometheus`). The public `/api` path never exposes actuator. Logs are structured JSON to stdout, collected by the firm.

| Signal | Source | Alert when |
|---|---|---|
| Backend readiness | `/actuator/health/readiness` | Not UP for 2 min |
| DB connection pool | Hikari metrics (active, pending, timeouts) | Pending > 0 for 5 min or any connection timeout |
| DB health / replication lag / disk | PG exporter | Lag > 60 s, disk > 80 %, WAL archive failure (breaks D1) |
| Object-store reachability | Health indicator for the bucket + MinIO/S3 metrics | Unreachable 2 min; any SSE or versioning drift |
| Failed logins | Auth logs / 401 and 429 counts | > 20 failures per 15 min per firm, any 429 throttle burst, any break-glass login |
| SSO failures | OIDC callback errors | > 5 per 15 min, or discovery/JWKS fetch failure |
| Connector sync failures | Clio sync job status | Any failed sync, or token refresh failure |
| Preflight batch failures | Batch job status (R19 data-health) | Any failed batch or batch running > 30 min |
| HTTP 5xx rate, p95 latency | Proxy + Micrometer | 5xx > 1 % over 5 min; p95 > 2 s |
| TLS certificate expiry | Proxy | < 21 days |
| Backup job result | Backup tooling | Any failed nightly backup; last good backup > 26 h |
| JVM memory / GC | Micrometer | Heap > 85 % for 10 min |

---

## 9. Upgrades

1. **Versioned releases.** Lysp ships a semver release: one backend image/JAR and one frontend image, both tagged by version and commit SHA, signed, with release notes listing migrations and any rollback notes. Firms pin a version; nothing auto-updates.
2. **Migrations are Liquibase, forward-only.** Every changeset is reviewed for rollback; destructive changes go expand-then-contract across two releases so the previous app version can still run on the new schema. Release notes state for each migration whether rollback is "restore from backup" or "previous version compatible". Production sets `spring.liquibase.contexts=prod`; seed/demo data in `dev,test,local` contexts never runs.
3. **Procedure (maintenance window, reference):** announce → take a verified backup and object snapshot (counts as a D1 checkpoint) → stop backend → run migrations with the migration role → start new backend → readiness green → smoke test (SSO login, open Ratebook, run one Preflight check, download one guideline document and compare SHA-256) → reopen. Blue/green is supported for the frontend at any time and for the backend when the release notes mark the schema change as backward compatible.
4. **Rollback:** previous image if the migration is backward compatible; otherwise restore the pre-upgrade backup (R36 order). Target window 2 h including rollback.
5. **Cadence:** minor release monthly at most, security patches within 14 days of release (critical within 72 h), a DR drill after every major version (D9). Single active backend instance until the in-memory login throttle is moved to a shared store.

---

## 10. Network and data boundaries

- **Single firm per deployment.** A firm-private install hosts exactly one firm tenant. Multi-tenant code paths (every lookup filtered by `firm_uid`, composite FKs including `firm_uid`) remain as defense in depth; cross-firm tests are tracked under R28.
- **Client-level isolation inside the firm.** Documents and Preflight data are scoped per client; cross-client requests return 404 (verified R27).
- **Client data never leaves the firm environment.** Database, object store, backups, logs and monitoring stay in the firm's accounts and region. The only permitted outbound data flows are the optional AI provider (only for clients whose R10 AI policy permits it, with redaction per policy) and the optional Clio connector (data flows inward from Clio).
- **Data residency.** All components and backups run in the region the firm designates; replication targets must be in the same jurisdiction unless the firm's policy says otherwise.
- **No telemetry to Lysp.** Lysp receives no usage data, logs or crash reports unless the firm sends a specific, redacted extract for a support case.
- **Network zones.** Proxy in DMZ/ingress subnet; backend and frontend in an app subnet; PostgreSQL and object store in a data subnet reachable only from the app subnet; management port reachable only from the monitoring subnet. Admin access via the firm's bastion with SSH keys, no root password login.
- **Dedicated hosts.** No co-tenancy with unrelated workloads (the shared-host risk in `SECURITY_HARDENING_REMAINING.md` item 2 does not apply because it is not allowed here).

---

## 11. Responsibilities (RACI)

R = responsible, A = accountable, C = consulted, I = informed.

| Area | Lysp ships | Firm provides | Lysp | Firm infra | Firm security |
|---|---|---|---|---|---|
| Application artifacts | Signed backend + frontend images, release notes, migrations | Registry / artifact store | R/A | I | I |
| Infrastructure | Reference topology, nginx config, compose/Helm templates | Compute, network, DNS, LB/WAF, certificates | C | R/A | C |
| PostgreSQL 16 | Schema, migrations, sizing guidance | Instance, HA, encryption at rest, patching | C | R/A | I |
| Object store | Bucket requirements, health check | MinIO/S3, versioning, SSE, replication | C | R/A | C |
| Identity | OIDC client, role model, Keycloak broker guide | IdP, MFA, groups, break-glass custody | C | R | A |
| Secrets | Secret inventory, startup guards | Secret manager, generation, rotation | C | R | A |
| Backups and DR | R36 runbook, `dr-drill.js` | Backup tooling, WAL archiving, storage, quarterly drills | C | R/A | I |
| Retention and legal hold | Immutability triggers, retention config, purge job, hold controls | Retention policy values, hold decisions | R | I | A |
| Audit | Audit trail, append-only events, SIEM-ready logs | SIEM, review of alerts | R | C | A |
| Monitoring | Health, metrics, log format, alert list | Monitoring stack, on-call | C | R/A | I |
| Upgrades | Versioned releases, rollback notes, smoke tests | Maintenance windows, execution | R | A | I |
| AI and Clio egress | R10 policy gate, connector, token encryption | Egress allow-list, approval to enable | R | R | A |
| Application vulnerabilities | Fixes within section 9 SLAs | Patch rollout | R/A | R | I |

---

## 12. Acceptance checklist (firm infrastructure team signs)

Each item is pass/fail with evidence attached (screenshot, command output or log extract) and a timestamp.

1. Backend, frontend, PostgreSQL 16 and the object store run inside the firm network; a port scan from outside shows only 443 on the proxy (and the portal host if enabled).
2. Backend port and actuator management port are not reachable from the user network; `/api/actuator/*` via the proxy returns 404.
3. With outbound internet blocked, SSO login, Ratebook view, a Preflight run and a guideline document download all succeed.
4. AI provider calls are blocked unless enabled; for a client whose AI policy is not-permitted, no outbound AI request is made (proxy log shows none).
5. Clio host is reachable only when the connector is enabled; otherwise egress is denied.
6. SSO login via the firm IdP works with MFA prompted by the IdP; an identity from another email domain is refused and not provisioned.
7. IdP group membership maps to the expected Lysp role for one user of each role (Partner, Billing, Pricing Director, Auditor, Admin); removing the group removes access at next login.
8. Billing user cannot activate an agreement (403); the importer cannot activate their own import (409); Pricing Director can (200).
9. Auditor can read the audit trail and cannot perform any write (403 on a sample of write endpoints).
10. Break-glass login works and raises an alert.
11. A client-portal token is refused on a firm API (403); portal surface is disabled or exposed only through the WAF.
12. No secret value appears in the image (`docker history`/layer scan), repository, or a 24 h sample of application logs.
13. Backend refuses to start with a missing or short JWT signing key.
14. TLS scan shows TLS 1.2+ only, no weak ciphers, valid certificate, HSTS set.
15. Database volume, object bucket (SSE on, unencrypted put denied) and backups are encrypted with firm-held keys.
16. R36 drill passes D1–D9 in this environment: PITR restore to a chosen timestamp, RTO ≤ 4 h, 0 table mismatches, append-only UPDATE refused, 100 % document SHA-256 match, versioning on, restore order followed, firm-held restore credentials, drill scheduled quarterly.
17. A direct SQL UPDATE or DELETE on a decision event table, and DELETE of a cited guideline source, are refused by the database.
18. Application DB role cannot drop or disable triggers or alter schema.
19. Legal hold on a test matter blocks purge of its records (once the purge job is enabled).
20. Audit trail shows actor and timestamp for: agreement import, agree, activate; Preflight run; review request; partner decision; exception decision; SSO setting change.
21. Logs and audit events arrive in the firm SIEM within 5 minutes.
22. Each alert in section 8 has been triggered once in a test and reached on-call.
23. Liquibase runs with context `prod`; no demo firm, demo users or test tenants exist in the database.
24. An upgrade from version N to N+1 completes per section 9 with backup, smoke test and a documented rollback path.
25. All data, backups and logs reside in the firm's designated region; no telemetry leaves to Lysp.

**Sign-off:** firm infrastructure lead, firm security lead, Lysp delivery lead. Date and deployed version recorded.

---

## Not yet proven (carried, not hidden)

- OIDC role-group mapping is defined here; the live per-role OIDC test and cross-firm denial run under R28.
- Retention purge job and legal-hold controls are specified here; until shipped, nothing is purged (fail-safe), and checklist item 19 is marked "N/A pending release".
- Actuator management-port exposure is a required configuration for firm installs; the current Lysp-hosted server uses the 405-on-login readiness probe instead.
- Connector/AI key rotation re-encryption job ships with the release that introduces key rotation.
