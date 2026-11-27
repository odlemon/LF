# Historical PM review — matter identity mapping

**Superseded for the narrow live slice:** the final independent review accepted that slice after the listed corrections, migration 013, live UI/API/PostgreSQL evidence and three-revision persistence checks. See [final PM acceptance](matter-identity-live-pm-acceptance-2026-11-27.md). The broader R01 identity model remains open.

**Date:** 27 November 2026  
**Decision:** **Not accepted yet.** Keep R01 active. Core exact matching and fail-closed REVIEW behavior look sound, but the following gaps must close before acceptance.

1. Correction is not usable end to end: the panel submits `supersedesUid: null`; replaying a correction after supersession is not idempotent; the correction reason is not recorded.
2. A mapping can name a canonical Ratebook matter reference that has not been verified against a client matter/agreement. The UI must distinguish a configured mapping from verified active Ratebook terms, and checks must remain REVIEW where applicable terms are absent.
3. The matter mapping journey only has mocked Playwright evidence. Add a live UI/API/PostgreSQL test that writes a mapping, resolves it by service date, persists the snapshot, and reloads it.
4. The stored/parsed identifier whitespace rule conflicts with the client coverage plan. Normalize surrounding whitespace consistently while preserving leading zeroes, and test it. Extend real PostgreSQL coverage to closed inclusive date boundaries, actual constraints/overlap guard, and ambiguous matches.

Passed in the reviewed code: exact string matching preserves leading zeroes; tenant scope is derived from the authenticated firm and repository lookup filters by firm; missing/mismatched/cross-date conflicting identities stay in REVIEW; biller confirmation remains explicit; the UI does not claim automated discovery.

The matter mapping work is one R01 slice, not full identity master data or complete Ratebook/Preflight parity. Review details and source locations are preserved in the PM agent handback. This report is an acceptance gate, not a completion claim.
