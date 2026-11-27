# R27: real PostgreSQL and object-store end-to-end acceptance (27 Nov 2026)

**Environment:** local PostgreSQL 16 (127.0.0.1:5434) and the remote MinIO server reached over the approved private SSH tunnel (127.0.0.1:19000 → server :9000). Health check returned 200. Calls were made as the seeded billing, admin and client-portal users. Passwords were read by the script and never printed.

| Step | Result |
|---|---|
| Upload | A real one-page guideline PDF was uploaded through `POST /v1/preflight/guideline-documents`: **201**, sha256 `a80c110e…`, 640 bytes, pageCount 1 |
| Database record | `preflight_guideline_source_document` (firm `firm_lysp`) points to `file_metadata` (bucket `lysp-bucket`, same firm, object key prefixed with a uid) |
| Download integrity | `GET …/download`: **200** application/pdf, 640 bytes, **SHA-256 identical** to the value recorded at upload |
| Citation PNG | `GET …/pages/1/preview`: **200** image/png, valid PNG signature, 793×1122, 13 KB (saved as `r27-live-citation-page1.png`). Page out of range: **400** |
| Client isolation | Same document requested under another client of the same firm: **404**; the other client's document list does not include it |
| Role and portal isolation | Client-portal user: **403**. Unauthenticated: **401**. Generic file-storage download by a billing user without DATAROOM_READ: **403** |
| Deletion retention (app) | Admin `DELETE /v1/file-storage/{fileUid}`: **409** "This file is retained because it is cited by a client guideline". Afterwards the metadata row is still present and the download is still byte-identical |
| Deletion retention (database) | **Gap found:** a direct SQL `DELETE` of the source-document row by the app role was **allowed** (it removed this QA test row). **Fixed:** migration `commercial-billing/027-guideline-source-retention.sql` makes source documents immutable, and `file-storage/004-retain-cited-guideline-sources.sql` refuses deletion of cited file metadata at database level. Re-verification after deploy follows below. |
| Backup and restore of the same data | See R36: restore with 0 table mismatches, and the stored object byte-identical after restore |

**Cross-firm (tenant) isolation:** every lookup filters by firm, and the composite foreign keys include `firm_uid`. This dev database has a single firm, so the live cross-firm test is tracked under R28 (open: cross-firm tests).

## Re-verification after retention triggers (27 Nov, 22:54, LIVE: Postgres 5434 + remote MinIO)
Migrations `commercial-billing/027-guideline-source-retention.sql` and `file-storage/004-retain-cited-guideline-sources.sql` applied on the local backend restart (confirmed in `databasechangelog`).
Fresh upload `b6afcd25-…`: 201; download 200, SHA-256 match; citation PNG 793×1122; page out of range 400; other client 404; portal 403; unauthenticated 401; file-storage without DATAROOM_READ 403; admin delete through file-storage 409, file retained byte-identical.
Database-level bypasses, now refused as the app role:
- `DELETE FROM preflight_guideline_source_document …`: ERROR "Guideline source documents are retained evidence and cannot be changed or deleted"
- `UPDATE preflight_guideline_source_document …`: same error
- `DELETE FROM file_metadata …` for the cited file: ERROR "This file is retained because it is cited by a client guideline"
Row count after all attempts: 1. The earlier gap (a direct SQL delete was allowed) is closed.
