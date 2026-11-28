# Live check: gap-closure batch (2026-11-28)

**Evidence type:** LIVE. Local backend restart (not a deploy) at commit lysp-backend 0665e1c / lysp-frontend 42da002, branch `ratebook-preflight-e2e`. Calls went to the real API with the seeded logins. Scripts are `t5.js` and `t6.js` in the session scratchpad. No browser screenshots in this pass.

## Boot
The backend started in 103 s. The log has 0 ERROR lines, and migrations ai-config 005 and commercial-billing 047, 049, 050, 052 and 053 applied.

## Preflight
**Verdicts.** The stored checks list as HOLD 12 and REVIEW 19, with no PASS remaining. Migration 049 mapped old PASS values to READY. None of these 31 checks happens to be READY.

**Value at risk.** Check detail shows `valueAtRisk` per currency: `GBP 150, 1 finding`.

**Check exports** (billing user, then client portal user):

| File | Size | Billing | Client portal user |
|---|---|---|---|
| report.pdf | 3,298 B | 200 | 403 |
| report.xlsx | 6,686 B | 200 | 403 |
| fix-pack.docx | 6,465 B | 200 | 403 |
| fix-pack.xlsx | 5,593 B | 200 | 403 |

Both fix-pack filenames end in `not-for-submission`.

**Rate card exports:** rate-card.xlsx 200 (5,581 B) and rate-card.pdf 200 (1,557 B).

## Pricing and AI
- Admin restricts AI for client_seed_techco: 201. The response shows `aiUse: BLOCKED`, `blockedBy: RESTRICTED`, with the reason.
- Billing trying to restrict: 403.
- Pricing can read the firm-wide list.

## Ratebook lifecycle
- A draft with missing data reports `missingForAgreement: [rate type, matter reference]`.
- Agreeing it returns 400 with every missing item in one message (client PMS number, rate type, matter reference).
- Withdraw with a reason: 200, status WITHDRAWN. Agreeing a withdrawn agreement: 409.

## Governance
- **Usage (admin), last 30 days:** AGREEMENT_LOADED 1 and EXPORTED 6, with 2 active users. The response holds counts only.
- **Client walls (admin):** list 200. Billing calling the admin endpoint: 403.
- **Matter view (billing):** 200, showing the matter's agreement and approvals.

## Client wall, end to end
| Step | Result |
|---|---|
| Before the wall | billing reads the agreement 200; 3 rows for this client in billing's agreement list |
| Admin walls client_seed_techco to role PRICING_DIRECTOR (confirm) | 200 |
| Billing reads the agreement | **404** |
| Billing's agreement list | **0** rows for this client |
| Billing opens the matter view | **404** |
| Billing lists approval requests | **0** (was 1) |
| Pricing (on the wall) reads the agreement | 200 |
| Wall switched off | billing reads the agreement 200 again |
| Wall event history | 4 events recorded |

## Found during the check
- The approvals report requires `from` and `to` and returns 400 without them. The UI supplies both; the API keeps them required.
