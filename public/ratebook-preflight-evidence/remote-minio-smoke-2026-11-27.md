# Remote MinIO upload/readback smoke

**Run date:** 27 November 2026  
**Result:** Passed — 1 test, 0 failures

## Runtime used

- Lysp application storage service in the main backend.
- Isolated PostgreSQL 16.16 on `127.0.0.1:5433`.
- Remote MinIO reached through the existing SSH tunnel at `127.0.0.1:19000`.
- The application verified the configured `lysp-bucket` at startup.

## Assertions

1. Uploaded a uniquely named temporary PDF through `FileStorageService.storeFile`.
2. Verified that file metadata was persisted with the expected firm, size and detected content type.
3. Verified that a different firm could not resolve the uploaded metadata.
4. Downloaded the object through `FileStorageService.getFileStream` and compared the returned bytes with the uploaded bytes.
5. Removed the temporary object, asserted that it was absent from MinIO, removed the database metadata, then verified that the firm-scoped metadata lookup was empty.

The gated integration test is `lysp-backend/app/src/test/java/com/lysp/app/storage/RemoteMinioSmokeTest.java` and runs only when `-Dlysp.storage.smoke=true` is supplied.

## Scope

This closes the storage upload, metadata, firm-scope, download-integrity and cleanup check. It does not claim that the separate authenticated guideline authoring UI and rendered-page preview have completed their own end-to-end acceptance.



## Rerun after local restart

The private SSH tunnel was found down and restored at `127.0.0.1:19000`. MinIO readiness returned HTTP 200. The gated application test was rerun against isolated PostgreSQL 16.16 and remote MinIO: **1 test passed, 0 failures**. The test asserts upload, persisted firm scope, cross-firm denial, byte-identical download, and removal of both temporary object and metadata.
