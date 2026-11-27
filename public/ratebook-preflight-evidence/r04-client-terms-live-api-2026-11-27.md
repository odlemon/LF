# R04 — Client e-billing coverage, approval requirements and missing-term reasons: live acceptance (27 Nov 2026)

**Environment:** local Postgres 127.0.0.1:5434 (`lysp_codex_r08_dev_20261127`), backend jar rebuilt at 20:11 and again at 20:16, remote MinIO tunnel healthy. Migration `023-client-approval-requirements.sql` ran successfully against the real database: three changesets (approval requirements, missing-term reasons, append-only guard trigger).

**QA client:** `0SBX88D75EKHQ` (Codex Manual Review QA 20261127-144310). Calls were made as the seeded billing user and the seeded partner user; credentials were read by the script and never printed.

## Live API results
| # | Action | Result |
|---|---|---|
| 1 | Coverage detail before | Gaps: `EBILLING_COVERAGE_UNKNOWN`, `APPROVAL_REQUIREMENTS_UNKNOWN`, `MISSING_TERM_REASON_NOT_RECORDED`; guideline PUBLISHED |
| 2 | Partner (no RATEBOOK_WRITE) records approval requirement | **403** |
| 3 | Billing records PO required + pre-bill approval ≥ £500, source "QA engagement letter s.4" | **201**; currency normalised to GBP |
| 4 | Overlapping second record from 15 Nov | **400**: "already covers part of this effective period; replace it instead" |
| 5 | E-billing missing-term reason REQUESTED_AWAITING_CLIENT with note | **201** |
| 6 | Guideline missing reason while a guideline is published | **400**: "A published guideline already covers 2026-11-01" |
| 7 | OTHER without a note | **400**: "A note is required for OTHER" |
| 8 | Detail after | Gaps reduced to `EBILLING_COVERAGE_UNKNOWN`; approval history 1, reason history 1 |
| 9 | Client coverage list | First run **500**: the new joined columns were missing from the SELECT list. Fixed in `ClientCoverageRepository.list`, redeployed, now **200** with `approvalRequirementSummary: "PO_REQUIRED, PREBILL_APPROVAL"` |
| 10 | New Preflight check `QA-R04-PO-1795803157020` (£300, below the £500 threshold) | 201; REVIEW, `fullyChecked=false`; findings include `PO_REQUIRED_NOT_SUPPLIED`; `PREBILL_APPROVAL_REQUIRED` correctly absent because £300 is below the threshold |

## Mocked or unit-tested only
- The pre-bill approval finding firing at or above the threshold: unit tests (`PreflightApprovalRequirementTest`).
- Repository Postgres tests are skipped without `PREFLIGHT_TEST_JDBC_URL`. Live calls 1–10 above cover that SQL instead.

## Not yet verified in the browser
The new Clients & coverage terms section and the Ratebook "Client coverage" strip. The browser session expired on the restart, and the seeded password could not be entered in this session. `tsc` and eslint are clean.

## Known follow-up
Invoices have no "PO supplied" or "approval obtained" field yet, so a client that requires a PO keeps its checks at REVIEW. This belongs with R18 (pre-bill approval requests).
