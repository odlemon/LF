# R08: guideline request lifecycle, live (2026-11-28)

**Evidence type:** LIVE. Checked against the local backend (rebuilt with commit `606aa90` and restarted locally, not a deploy), PostgreSQL 16 on port 5434, and the remote MinIO through the SSH tunnel. Users were Claude's local test logins.

## Setup
Helix Therapeutics was given an e-billing client identifier (Legal Tracker) and marked COVERED from 2026-01-01. It then appeared as a guideline coverage gap.

## Safeguards
| Attempt | Result |
|---|---|
| A second open request for the same client | 400, "An open guideline request already exists…" |
| An entity-level request | 400, client-level only in v1 |
| A due date in the past (new request, or a changed due date) | 400, "The due date cannot be in the past". This was a bug found in this run: it used to return 201. Fixed in `606aa90` with 2 new tests. |
| Cancelling without a reason | 400 |
| Any change after cancellation | 400, "cannot be reopened" |
| Document received with no coverage dates or reason | 400 |
| Linking a draft that does not cite the received PDF | 400 |
| Closing before the linked guideline is published and effective | 400 |
| A partner creating a request | 403 |
| A client user reading firm requests | 403 |

## Happy path
1. Create the request (201).
2. Mark it SENT.
3. Upload the guideline PDF (201, stored in MinIO).
4. Mark it DOCUMENT_RECEIVED, with coverage from 2026-01-01 to 2026-12-31.
5. Draft a guideline that cites the PDF (page 1, clause 4.2), and link it.
6. A second user publishes it (the drafter cannot).
7. The request closes automatically.

The event history is append-only: REQUESTED → SENT → DOCUMENT_RECEIVED → DOCUMENT_RECEIVED → CLOSED. Helix is no longer a coverage gap.

## Still open under R08
- Request dates use the server clock, not the firm's timezone.
- There are no reminders for overdue requests.

## Update: firm timezone and reminders (D-78, commits `c936b30`, `2396b34`, `ed17721`)
- "Today" for due dates, coverage gaps and closure is now the firm's calendar date (`firms.timezone`, with UTC as the fallback). This is unit-tested for Singapore and New York at 23:30 UTC.
- `GET /v1/preflight/guideline-requests/reminders` returns open requests that are overdue or due within 3 days. The reminder query is covered by a PostgreSQL test.
- Live: a request due tomorrow appears in the "Due soon or overdue" list with the label "Due in 1 day" (screenshot `r08-live-reminders-2026-11-28.jpg`).
- Both items that were open for R08 are now closed.
