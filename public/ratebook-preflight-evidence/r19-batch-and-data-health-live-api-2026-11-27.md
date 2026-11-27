# R19 batch checking and data health — live API run, 27 November 2026

**Evidence type: LIVE (API).** Rebuilt backend with migration 022, local PostgreSQL, real login (demo Billing
user; Partner for the read check). Six CSV files posted in one multipart request. No mocks. Browser journey
pending the batch screens.

| File | Result | Why |
|---|---|---|
| batch-a-clean.csv | CHECKED, revision 1, REVIEW | Identity not yet confirmed by a biller (by design for batches) |
| batch-b-overbilled.csv | CHECKED, revision 1, REVIEW | Same; rate check waits for identity confirmation |
| batch-c-unknown-client.csv | NOT_CHECKED · CLIENT_NOT_MAPPED | Client identifier has no mapping in the firm |
| batch-d-no-reference.csv | NOT_CHECKED · INVOICE_REFERENCE_MISSING | File carries no invoice reference |
| batch-e-duplicate-of-a.csv | NOT_CHECKED · DUPLICATE_IN_BATCH | Same content as another file in the batch |
| batch-f-garbage.csv | NOT_CHECKED · UNREADABLE_FILE | Not an invoice CSV |

Totals: 6 files, 2 checked, 4 not checked, 0 hold / 2 review / 0 pass, 2 with incomplete coverage; exposure
reported per currency (GBP). One bad file did not affect the others. No file was reported as passed.
`results.csv` returned 200 with one row per file. A read-only Partner could open the batch (200).

Data health over the latest check per invoice: 6 invoices, 0 fully checked, 6 incomplete. Top causes:
e-billing coverage unknown (4), no live agreement (3), no published guideline (3), identity confirmation
required (2), manual guideline review (1). Files not checked in the window: one each for the four reasons above.

Decisions: identity confirmation is a per-invoice human attestation, so there is no batch-wide "confirm all";
a manual guideline finding that the assigned partner has verified no longer counts as a coverage gap on the
batch board, so the board agrees with the invoice page.

Not covered: 200-file / 50 MB limits and concurrency (unit-tested); processing is synchronous.
## Re-verification after full stack restart (27 Nov 2026, 19:48)

Postgres, the backend jar, the frontend and the MinIO tunnel were restarted from cold. MinIO health on 127.0.0.1:19000 returned 200.

**Live in the in-app browser (admin, before restart):**
- The Preflight page rendered the **Data health** panel: "0 of 6 fully checked". It also showed the gap table (coverage unknown 4, no live agreement 3, no guideline 3, identity unconfirmed 2, manual-review rule 1), the per-client incomplete table with gap chips, and "Files not checked in the last 30 days" with 4 reasons.
- **Recent batches** listed "QA batch 27 Nov · Daniel Okafor · 6 files · 2 checked · 0 unchanged · 4 not checked" with an Open action.
- The invoice table showed the INCOMPLETE COVERAGE chips with gap text.

**Live API (billing user, after restart):**
- `GET /v1/preflight/batches` lists the batch with checked=2, unchanged=0, notChecked=4. The data persisted across the restart.
- `GET /v1/preflight/batches/{uid}` returns six items:
  - A and B are CHECKED, REVIEW, with gap IDENTITY_CONFIRMATION_REQUIRED.
  - C is NOT_CHECKED with CLIENT_NOT_MAPPED.
  - D has INVOICE_REFERENCE_MISSING.
  - E has DUPLICATE_IN_BATCH.
  - F has UNREADABLE_FILE.
- `GET /v1/preflight/batches/{uid}/results.csv` returns 200 with one row per file, including the reason code, verdict, fully_checked and incomplete_coverage.

**Not covered in this pass:** opening the batch board drawer and uploading a new batch in the browser. The browser session expired on restart, and the seeded password could not be entered in this session.
