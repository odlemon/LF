# Invoice identity acceptance · PostgreSQL evidence · 2026-11-27

## Result

Five PostgreSQL-backed tests passed against an isolated PostgreSQL 16 cluster bound only to `127.0.0.1:5433`:

- `CheckRepositoryPostgresTest`: identity confirmation metadata and snapshots reload; previous confirmed revision stays immutable after correction; corrected revision requires fresh confirmation; another firm cannot read either check.
- `ClientCoverageRepositoryPostgresTest`: 3 tests passed for opaque external identifiers, client/entity hierarchy, effective dates, expired/superseded rows, and firm isolation.
- `PreflightSummaryPostgresTest`: latest verdict and distinct-invoice aggregation passed.

Maven result: `BUILD SUCCESS`, 5 tests, 0 failures, 0 errors, 0 skipped. The test cluster is separate from the existing PostgreSQL 16 server on port 5432 and the backed-up PostgreSQL 18 data directory.

## Scope boundary

This report verifies repository SQL and snapshot persistence against PostgreSQL only. The authenticated browser → HTTP API → PostgreSQL journey was subsequently verified in a separate passing Playwright run, documented in invoice-identity-live-e2e-2026-11-27.md. Independent PM review accepted D14 after reviewing both evidence sets. Automatic invoice-content recognition remains outside D14.

