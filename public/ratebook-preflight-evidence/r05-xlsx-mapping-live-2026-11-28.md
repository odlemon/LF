# R05: XLSX intake and column mapping, live (2026-11-28)

**Evidence type:** LIVE. Checked against the local backend (a local restart, not a deploy) and PostgreSQL 16 on port 5434, as `pricing@lysp.io`.

**Test file:** an XLSX workbook with the firm's own headers ("Fee Earner Code", "Seniority", "Hourly Rate", "Rack Rate", "Name") and 3 rows.

| Step | Result |
|---|---|
| `POST /v1/ratebook/imports/columns` | 200. Format XLSX. Mapping suggested for all 5 columns. `unmappedRequired` is empty. |
| Preview with the suggested mapping | 200. 3 of 3 rows valid, with no row errors or duplicates. |
| Commit with the preview's digest | 201. A PROPOSED draft was created (version 1) with 3 rows imported. |
| The same commit again | 200 and `created:false`. The import is idempotent. |
| The same commit as partner | 403. Partners cannot write. |
| UI: Import rate schedule drawer | The XLSX file is read, "Match the file's columns" shows the 5 suggested matches, and the type reads "XLSX · 5 columns". Screenshot: `r05-live-04-xlsx-column-mapping-2026-11-28.jpg`. The drawer was closed without importing. |

Legacy `.xls` files are refused with a message asking for `.xlsx` or CSV. Imported terms stay PROPOSED until a reviewer agrees them and an admin activates them, which is the independent-review gate.
