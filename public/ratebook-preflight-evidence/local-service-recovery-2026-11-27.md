# Local service recovery · 2026-11-27

## Verified

- Preserved the existing PostgreSQL 18 data directory with a read-only snapshot before recovery work.
- Existing PostgreSQL 16 instance on `127.0.0.1:5432` remains untouched; its SCRAM credentials are not available to this test run.
- Created a separate disposable PostgreSQL 16.16 cluster on `127.0.0.1:5433` and database `lysp` for application and acceptance testing.
- The main Lysp backend reached PostgreSQL and successfully applied all 144 Liquibase changesets. It is being started against this isolated database with a loopback-only API bind.

## Initial recovery snapshot (superseded)

At the initial recovery check, the private tunnel and active application storage result were not yet verified. After that snapshot, the tunnel was restored and the gated real application smoke test passed 1/1 on 27 November 2026. See [remote MinIO upload/readback smoke](remote-minio-smoke-2026-11-27.md) for the verified upload, metadata isolation, exact-byte download and cleanup evidence. No credential values are recorded here.

## Credential handling

A tracked local example contained static credential values that were emitted in an earlier diagnostic. Those example lines have been replaced with environment-variable references. The ignored runtime environment and remote server configuration were not changed. Rotate any affected credential if it is still active; do not paste it into logs or reports.

## Scope boundary

This test setup does not connect to or modify the remote PostgreSQL endpoint. The HTTP readiness check establishes reachability only; it does not claim that signed uploads, downloads or retention work.
