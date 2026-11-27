# R17 partner exceptions — live API run, 27 November 2026

**Evidence type: LIVE (API).** Rebuilt backend with migration 020, local PostgreSQL, real logins for the seeded
local demo Billing user and the Partner. No mocks. Browser journey pending the exception screens.

Invoice: QA-MANUAL-20261127-144310 revision 3 (`3f014a35…`), finding AGREED_RATE_EXCEEDED on line QA-LINE-2
(billed 250 against agreed 220, exposure 60.00).

| # | Actor | Action | Result |
|---|---|---|---|
| 1 | Billing | Request exception on EBILLING_COVERAGE_UNKNOWN (not eligible) | 409: must be corrected or verified |
| 2 | Billing | Request exception on the rate breach, assigned to the Partner | 200 |
| 3 | Billing | Decide the request (not the assigned reviewer, no PREFLIGHT_REVIEW) | 403 |
| 4 | Partner | Accept without the "does not record client approval" attestation | 400 |
| 5 | Partner | Review queue | 200, one row of kind EXCEPTION |
| 6 | Partner | Accept with reason, conditions and expiry 2026-12-31, attestation true | 200 |

After step 6: exception state ACCEPTED; the finding is still listed; automated verdict stays HOLD; effective
verdict is REVIEW (two unrelated REVIEW findings remain); accepted exposure (expected write-down) 60.00; the
action list shows 3 open items and 1 accepted exception.

Eligible codes (default deny): AGREED_RATE_EXCEEDED, AGREED_RATE_BELOW, TIMEKEEPER_NOT_APPROVED,
HOURLY_RATE_CAP_EXCEEDED, TASK_CODE_BLOCKED. Findings that mean Lysp could not verify something (identity,
coverage) and manual guideline findings cannot be accepted by exception.

Open:
- The overview counters still count this invoice as HOLD (the summary query does not yet lower counts for
  accepted exceptions), while the list and detail report REVIEW.
- Expiry and carry-forward across revisions are unit-tested only.
- No revoke action, notifications or expiry job. Pending requests do not carry to a new revision (R35).