# Invoice identity · live authenticated E2E · 2026-11-27

## Result

**Pass:** 1 Playwright test against the running main Lysp frontend and backend, using isolated PostgreSQL 16.16 on 127.0.0.1:5433.

## User journey verified

1. Sign in through the application UI.
2. Open a nonzero-line invoice and confirm matched client/entity identifiers and service-date resolution.
3. Verify revision 1 remains unconfirmed until the biller explicitly attests.
4. Upload a correction; revision 2 requires fresh attestation.
5. Create revision 3, explicitly attest, and verify the acting user and timestamp.
6. Reload the earlier and latest revisions through authenticated HTTP reads; the earlier snapshot remains unchanged while the latest remains confirmed.

The invoice verdict itself remains REVIEW because coverage and guideline findings are unresolved. Identity confirmation does not override those checks.

## Artifacts

- Test: tests/e2e/ratebook-preflight/invoice-identity-live.spec.ts
- Rendered screenshot: ratebook-preflight-evidence/invoice-identity-live-confirmed-2026-11-27.png
- PostgreSQL test report: ratebook-preflight-evidence/invoice-identity-postgres-2026-11-27.md
- Independent acceptance: ratebook-preflight-evidence/invoice-identity-pm-acceptance-2026-11-27.md

## Scope

This proves the manual identity attestation and persisted revision path for this test fixture. It does not prove automatic invoice-content recognition, live Clio authorization, object storage, or complete Ratebook/Preflight workflow parity.
