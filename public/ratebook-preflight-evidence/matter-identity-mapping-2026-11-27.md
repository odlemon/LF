# Matter identifier mapping — implementation slice

**Updated:** 27 November 2026 (Africa/Harare)  
**Parent requirement:** R01 remains **active**. This report records one implemented slice; it does not claim that full client/entity/matter identity management is complete.

## What is implemented

- Firm-scoped matter-ID mappings for a named PMS or e-billing namespace/source system, exact source identifier, Lysp client profile, canonical Ratebook matter reference, inclusive effective dates, and required source provenance.
- Exact matching preserves leading zeroes. Resolution is date-specific and rejects missing, ambiguous, client-mismatched, and uncovered mappings into REVIEW rather than guessing.
- Mappings retain recorded-by/recorded-at and supersession history. Exact replay is idempotent; a correction supersedes the prior mapping and overlapping identifiers are rejected.
- Invoice Preflight displays per-service-date mapping status. A canonical matter reference is used only when one consistent valid target is resolved. Biller identity confirmation remains explicit and is reset for corrections.
- The check snapshot keeps the resolved mapping identity and target, so later mapping changes do not silently rewrite an existing review.

## Evidence and limits

- The new Liquibase migration `010-matter-identity-mappings.sql` applied successfully to the isolated local PostgreSQL database on port 5433 during API startup.
- Backend focused suite: **20 passed, 0 failed, 0 skipped**, including four repository tests against local PostgreSQL and the import-resume regression test.
- Frontend: `npx tsc --noEmit` passed; the focused matter identity Playwright spec passed **2/2**; `npm run build` passed. The Playwright spec stubs API responses, so both screenshots below are visibly labeled as mock evidence.
- Main backend package rebuilt successfully; the API relaunched on loopback port 8080 with the local profile and remote MinIO tunnel. Local frontend remains on port 3001.
- The authenticated live browser-to-API-to-database journey is now verified; see [live matter identity acceptance](matter-identity-live-acceptance-2026-11-27.md). Full R01 remains open for client groups/entities, source-of-truth and merge rules, broader cross-system aliases, and design-partner validation.

## UI screenshots

![Matter mapping resolved in Preflight; mocked API](matter-identity-mapped-preview-mock-2026-11-27.png)

![Matter mapping entry and supersession history; mocked API](matter-identifier-management-mock-2026-11-27.png)
