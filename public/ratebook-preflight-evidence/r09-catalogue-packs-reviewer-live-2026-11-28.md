# R09: rule catalogue, versioned client packs and reviewer queue, live (2026-11-28)

**Evidence type:** LIVE. Checked against the local backend (a local restart, not a deploy) and PostgreSQL 16 on port 5434, using Claude's local test logins.

## Rule catalogue
`GET /v1/preflight/check-catalogue` returns 88 checks in 14 categories:
- rates and timekeepers
- coverage
- e-billing fields
- entity and tax
- matter and PO
- task, activity and expense codes
- currency and VAT
- field lengths
- timekeeping
- staffing
- narratives
- expenses
- budgets
- deadlines

Together these cover every area R09 names. Client users get 403.

## Versioned client rule pack (client: Helix Therapeutics)
| Step | Result |
|---|---|
| Billing drafts a pack (billing increment 0.1h, at most 6 timekeepers, expense codes E101 and E108 not billable), each term with its source clause | 201 |
| Draft diff | 200. Added terms are shown with their source, from no version to v1. |
| Publish as partner | 403 |
| Publish as billing (the drafter, without publish permission) | 403 |
| Publish as admin (a second user) | 201. Version 1 published. |
| Publish the same draft again | Idempotent. It returns version 1 and creates no duplicate version. |
| Version diff (none to v1) | 200 |

Every check records the pack versions it applied (`GET /checks/{uid}/packs`; kinds CATALOGUE, CLIENT, GUIDELINE, PLATFORM), so a verdict can be traced to the exact rule versions.

## Reviewer decisions (UI, in-app browser, signed in as partner@lysp.io)
- **Preflight view:** no Ratebook write controls. "Partner requests" lists the exception request on `QA-R35-1795813171635` revision 3, "reissued from rev 2", with the requester's reason.
- **Opening the request:** loads the check with its effective status (HOLD), value at risk, findings with owner and source, and the partner's "Accept exception" and "Record exception decision" controls. No decision was recorded during this check.
- **API, already accepted:**
  - duplicate request, self-assignment and a stale revision each give 409;
  - an unassigned admin decision gives 403;
  - withdrawal is recorded, and a second withdrawal gives 409.

## Not covered
- Cross-firm denial is not tested here because the dev database has a single firm. It is covered by the PostgreSQL isolation tests.
