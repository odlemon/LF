# I01: client hierarchy and coverage, live (2026-11-28)

**Evidence type:** LIVE. Checked against the local backend (a local restart, not a deploy) and PostgreSQL 16 on port 5434, as `pricing@lysp.io` and `admin@lysp.io`.

| Step | Result |
|---|---|
| Created "Orion Group" and "Orion Manufacturing"; linked the subsidiary to the group, effective 2026-01-01, with a source reference and reason | 201 |
| Make the group a child of its own subsidiary | 400, "would create a client hierarchy cycle during this effective period" |
| A client as its own parent | 400 |
| Coverage detail as of 2026-11-28 | Hierarchy RESOLVED, with the parent and effective dates |
| Coverage detail as of 2025-06-01 (before the effective date) | No parent. History is date-effective. |
| Coverage list | The subsidiary row shows the parent "Orion Group" |
| Client user reads the coverage | 403 |

The rest of I01 is already accepted on live evidence:
- e-billing identifiers and coverage (R08 evidence);
- duplicate and merge rules (R01 evidence);
- the invoice identity snapshot and the three-revision round trip (D14);
- firm isolation (PostgreSQL tests).
