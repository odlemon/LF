# Live check: approvals before drafting and the client portal (2026-11-28)

**Evidence type:** LIVE. Local backend on :8080 against Postgres `lysp_codex_r08_dev_20261127`, after a local restart (not a deploy). Requests were made to the real API with the seeded logins. Scripts are in the session scratchpad (`t2.js`, `t3.js`, `t4.js`). This is API evidence only: the browser pane was hidden, so no screenshots were taken in this pass.

## Restart
- Migrations applied on boot: discount 007, negotiation 006, commercial-billing 031–036, 039–042 and 045.
- All 7 standard roles (PARTNER, FINANCE, CRM, BDM, BILLING, PRICING_DIRECTOR, AUDITOR) synced for firm_lysp.
- There were no ERROR lines in the log.
- All five seeded logins work.
- A startup failure was found and fixed: `ClientApprovalService` and `PortalCommercialService` had two constructors and no injection marker.

## Agreement for the portal client
| Step | Actor | Result |
|---|---|---|
| Create agreement for client_seed_techco (Partner 650, Associate 380 GBP) | pricing | 201 |
| Agree | pricing | 200, AGREED |
| Activate | partner | 403, no RATEBOOK_ACTIVATE |
| Activate | billing | 403, no RATEBOOK_ACTIVATE |
| Activate | admin | 200, ACTIVE (a different person from the drafter and the agreer) |

## Approvals needed
Billing uploaded three lines of unbilled time (CSV with narratives). The upload returned 201 with 3 lines, 0 errors and 2 needs:
- **TIMEKEEPER_NOT_APPROVED** for TK-E2E-NEW: 3h × 380 = GBP 1,140 at risk.
- **RATE_ABOVE_AGREED** for TK-E2E-P1: 700 against 650 × 2h = GBP 100 at risk.
- Total at risk: GBP 1,240. The line billed at the agreed rate raised no need.

The narrative text does not appear in the response.

## Sending to the client
- Billing sent the request to the client: 201.
- Resending the same needs: 409, "no unsent approval needs".

## Portal (client@lysp.io)
- The approvals list shows only these fields: timekeeper, grade, proposed rate, agreed rate, currency, hours, dates, status and comment. It holds no internal user ids and no narratives.
- Client approves TK-E2E-NEW: 200. A second answer to the same item: 409.
- Client declines the rate item: 200.
- A firm user calling the portal decision endpoint: 403.
- A portal user calling a firm endpoint (`/v1/preflight/check-catalogue`): 403.
- Firm view: TIMEKEEPER_NOT_APPROVED is APPROVED with follow-up OPEN; RATE_ABOVE_AGREED is DECLINED with follow-up NOT_NEEDED.

## Ratebook follow-up
- Billing (RATEBOOK_WRITE) confirmed it: 200. Partner: 403.
- The agreement stayed ACTIVE; a client approval never edits the Ratebook directly.
- The portal "Rates & team" page now lists TK-E2E-NEW on the agreement's team.
- Billing quality: "No bills were recorded as submitted to you between 2025-11-27 and 2026-11-27." There are no submitted invoices for this client, so no overall claim is made.

## Not covered by this pass
- No screenshots, including at 375px.
- The cross-client portal check (a second client's portal user) is covered by unit test only, because there is no second seeded portal user.
