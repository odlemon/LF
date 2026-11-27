# R09 assigned manual-review slice — live acceptance run, 27 November 2026

**Evidence type: LIVE.** Real Lysp frontend (3001) → rebuilt backend JAR (8080) → local PostgreSQL 16.16
(`lysp_codex_r08_dev_20261127` on 127.0.0.1:5434), remote MinIO via the existing tunnel (19000, bucket ready at
startup). Browser steps were driven in Claude's in-app browser. No Playwright, no mocked APIs.

Scope: this accepts the *assigned reviewer decision* slice of R09 only. The wider R09 rule catalogue and
client/platform rule packs remain open, so tracker item R09 stays **active**.

## Journey and results

| # | Step | How | Result |
|---|---|---|---|
| 1 | Backend rebuilt with final `PREFLIGHT_REVIEW` route policy | `mvnw -pl app -am package`, restart | Started; MinIO bucket ready |
| 2 | QA client identity recorded | Clients & coverage UI: CLIENT identifier `EBILLING/Brightflag/BF-QA-MANUAL-144310` and matter mapping `MAT-QA-20261127-144310`, both effective 2026-01-01 | Both `201` |
| 3 | Corrected invoice revision with identity confirmation | Preflight UI, "Upload corrected revision", e-billing route, attestation ticked | Revision 2 (`3f543b27…`), identity **CONFIRMED**, confirmed-by biller recorded |
| 4 | Manual guideline finding | Same check | `GUIDELINE_MANUAL_REVIEW_REQUIRED` for rule `manual-qa-20261127-144310`, invoice level, £0.00 exposure, REVIEW |
| 5 | Biller assigns partner | UI as admin@ (Super Admin) → Victoria Ashworth | `200`; "Partner review requested · assigned to Victoria Ashworth" |
| 6 | Duplicate pending request | API as biller | `409` "already awaiting its assigned reviewer" |
| 7 | Self-assignment | API as biller | `409` "A reviewer cannot decide their own review request" |
| 8 | Unassigned user decides | API as biller/admin (holds PREFLIGHT_REVIEW, not assigned) | `403`; event count unchanged (1) |
| 9 | Request on superseded revision 1 | API as biller | `409` "Only the latest invoice revision can receive a manual review event" |
| 10 | Assigned partner decides NOT_COMPLIANT with reason + next action | UI as partner@ | `200` |
| 11 | Reload and reopen invoice | UI, fresh page load | Effective invoice status **HOLD**; automated result still REVIEW; all three findings still visible; request + decision history shown |
| 12 | Persistence | SQL on `preflight_manual_review_event` | 2 rows: seq 1 REQUESTED (by biller, reviewer = partner), seq 2 NOT_COMPLIANT (by partner, linked to request, next action stored) |
| 13 | Append-only | SQL `UPDATE` on those rows | Rejected: "Manual review events are append-only and cannot be changed or deleted" |

## Screenshots (all live)

- `r09-live-01-review-requested-2026-11-27.jpg` — biller view after assignment
- `r09-live-02-partner-decision-form-2026-11-27.jpg` — partner's decision form before submit
- `r09-live-03-effective-hold-after-reload-2026-11-27.jpg` — effective HOLD and confirmed identity after reload
- `r09-live-04-persisted-history-2026-11-27.jpg` — persisted request + decision history

## Defects found by the live run and fixed

1. **Review request returned HTTP 500.** `ManualFindingDispositionRepository.lockCheck` selected
   `preflight_check.firm_uid`, a column that does not exist (the firm is on `preflight_invoice`). Now joins the
   invoice and locks `FOR UPDATE OF c`. Mocked tests never executed this SQL.
2. **NOT_COMPLIANT did not yield HOLD when another REVIEW finding came first.** `CheckService.effectiveVerdict`
   returned REVIEW at the first REVIEW finding. It now scans all findings. New unit test.
3. **Re-request after NOT_COMPLIANT dropped HOLD to REVIEW.** The latest *decision* per rule now governs until
   re-decided. New unit test.
4. **QA fixture was malformed.** The guideline row had been inserted by raw SQL with `rules` double-wrapped
   (`[[{…}]]`), which made the client's coverage endpoint return 500. The fixture row was unwrapped in the
   isolated dev database. Product-created guidelines are not affected.

Focused backend tests after the fixes: `ManualReviewEffectiveVerdictTest` (5), `ManualFindingDispositionServiceTest`
(6), `PreflightControllerTest` (1) — Maven exit 0.

## Not covered / still open

- Cross-firm denial was not exercised live (the dev database has one firm). Firm scoping is enforced in SQL and
  covered by unit tests only.
- VERIFIED_COMPLIANT live path (needs a guideline rule with a verified PDF page/quote).
- Steps 6–9 were API calls made from the signed-in browser session, not UI clicks; the UI hides those actions.
- Invoice list and overview counters still show the automated verdict (REVIEW), not the effective HOLD.
- No reviewer queue ("assigned to me"), no withdraw, and no carry-forward of requests across revisions (R35).
- CSV upload was attached to the file input by script because the in-app browser has no file picker.
