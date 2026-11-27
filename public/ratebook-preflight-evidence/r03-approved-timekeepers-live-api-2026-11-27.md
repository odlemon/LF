# R03 dated approved timekeepers — live API run, 27 November 2026

**Evidence type: LIVE (API).** Rebuilt backend with migration 021, local PostgreSQL, real logins (demo Billing
user, Partner). Agreement `7c160482…` (ACTIVE, created by CSV import). No mocks. Browser journey and the
invoice-check outcomes are pending the timekeepers screen and a new invoice revision.

| Actor | Action | Result |
|---|---|---|
| Billing | Add timekeeper on ACTIVE agreement without a source reference | 400, source reference required |
| Billing | Add timekeeper with a rate on ACTIVE agreement | 409, rates change only by amendment |
| Billing | Add TK-QA, TK-QA2, TK-QA3 from 2026-11-01 with source reference | 201 each |
| Billing | Add overlapping `tk-qa` (different case) | 409, overlapping window |
| Partner (read-only on Ratebook) | Add timekeeper | 403 |
| Billing | End TK-QA2 on 2026-11-10, reason LEFT_FIRM | 200 |
| Billing | Replace TK-QA3 with TK-QA3-NEW from 2026-11-11 | 200; old row ends 2026-11-10 (REPLACED), new row records what it supersedes |

Not yet shown live: the invoice check reporting "approved until … (left firm)" and "ID … was replaced by …"
(unit-tested in PreflightEvaluatorTest); the legacy flat-list fallback on agreements with no dated rows
(unit-tested). 155 Preflight and Ratebook backend tests pass.

Also verified in this run: the overview counters and the invoice list agree for the QA invoice (HOLD).