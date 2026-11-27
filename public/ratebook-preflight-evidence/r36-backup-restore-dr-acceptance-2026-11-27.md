# R36: backup, restore and disaster-recovery acceptance for firm-private deployment (27 Nov 2026)

## Acceptance definition
A firm-private Lysp deployment passes DR acceptance when every item below is demonstrated **on that deployment** and recorded with timestamps. The firm's infrastructure team runs the production drill. Lysp supplies this runbook and the drill script.

| # | Criterion | Target | How it is proven |
|---|---|---|---|
| D1 | Postgres logical backup, daily full plus continuous WAL archiving (PITR) | RPO ≤ 15 min | Backup job logs; restore to a timestamp |
| D2 | Restore into a clean instance from backup alone | RTO ≤ 4 h for the database; app healthy and logins working | Timed drill |
| D3 | Restored data is complete: row counts per table match the source at the backup point | 0 mismatched or missing tables | Automated count comparison (the drill script) |
| D4 | Integrity controls survive restore: append-only triggers on review, approval, exception and lifecycle events still refuse UPDATE/DELETE; FKs and CHECKs are present | All enforced | Attempted UPDATE on an event table must be refused |
| D5 | Object store has versioning on and either replication or a backup copy; deletes are retained for at least the backup window | Versioning on; 30-day retention | Bucket policy export |
| D6 | Object-store / metadata consistency: every stored document recorded in Postgres (guideline source PDFs, rate-import files, batch files) exists in the object store and is byte-identical to its recorded SHA-256 and size. No orphaned metadata. | 100% match | Download each object through the app and hash it |
| D7 | Restore order is documented: object store is restored first, then the database at a point no later than the object-store snapshot, so metadata never references missing objects | Runbook step | Drill follows the runbook |
| D8 | Backups are encrypted at rest and access-controlled. Restore credentials are held by the firm, not Lysp | Policy evidence | Firm security sign-off |
| D9 | Drill cadence: quarterly, plus after every major version upgrade | Calendar entry | Drill records |

## Local drill (live evidence on the dev stack, 27 Nov 2026 21:32)
- **Script:** `lysp-backend/ops/dr-drill.js`. Credentials are read from local files and never printed. The drill database and dump file are removed afterwards.
- **Results:**
  1. `pg_dump -Fc` of `lysp_codex_r08_dev_20261127`: 0.63 MiB in 0.9 s. **(D1, logical part)**
  2. Restored into a fresh database `lysp_dr_drill_202611271932` in 4.2 s with no errors. **(D2)**
  3. 108 tables (22 commercial-billing) and 3,236 rows; **0 mismatched, 0 missing**. Examples: preflight_check 19→19, manual review events 9→9, pre-bill approval events 5→5, guideline source documents 1→1, file_metadata 2→2. **(D3)**
  4. An UPDATE on `preflight_manual_review_event` in the restored database was refused ("append-only and cannot be changed or deleted"). **(D4)**
  5. A real guideline PDF was uploaded through the app to MinIO (remote server, via the SSH tunnel). It was downloaded back and its SHA-256 `a80c110e…` and 640-byte size matched the values recorded in Postgres. **1/1 byte-identical. (D6)**
  6. Cleanup: the drill database was dropped and the dump removed.

## Not proven locally (owned by the production drill under R31)
- **D1 WAL/PITR, D5 bucket versioning/replication, D8 encryption and custody.** These are infrastructure settings of the firm's environment. The shared dev MinIO was deliberately not reconfigured.
- **D6 at scale.** The drill script already iterates every recorded guideline document. Rate-import and batch files are stored as digests only (R05/R19 record a sha256 source reference, not an object), so they need no object check.
