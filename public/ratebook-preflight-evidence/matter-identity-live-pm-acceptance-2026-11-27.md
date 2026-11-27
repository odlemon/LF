# PM acceptance · live invoice matter identity slice · 27 November 2026

## Decision

**Accepted for the narrow live identity slice. Keep R01 open.**

## Evidence reviewed

- Main-backend migration 013 takes an `ACCESS EXCLUSIVE` lock, repeats the legacy-row validation, and installs strict update/delete/truncate protections in a single transaction.
- PostgreSQL tests cover the migration waiting behind an open table reader and rejecting a late legacy anomaly; focused mapping/coverage tests pass 13/13.
- The authenticated Playwright journey writes client/entity identifiers and a matter mapping, resolves the match by service date, creates three revisions, and reloads all three persisted snapshots.
- The live journey, focused backend suites, and frontend UI suite pass; the UI suite now asserts that the resolved canonical Ratebook target is visible separately from the submitted matter reference.
- The remote object-storage smoke also passes 1/1 after restoring the private tunnel; it is separate evidence and not a prerequisite for this identity-slice decision.

## Change request resolved during review

The first live screenshot displayed “Matter reference: Not provided” because the original CSV had only a mapped source-system matter ID. The detail panel now labels the input value “Submitted matter reference” and displays the service-date resolved canonical Ratebook target. A focused UI regression test asserts this presentation.

## Acceptance boundary

This accepts the live UI/API/PostgreSQL matter-mapping and invoice-identity slice, including fresh biller attestation for the latest corrected revision. R01 remains open for broader client/entity source-of-truth, duplicate and merge behavior, alias policy, and design-partner validation. This review does not accept full Ratebook/Preflight workflow parity.

## Review record

Independent PM reviewer Erdos inspected the implementation evidence and returned **Accept the narrow live identity slice; keep R01 open** on 27 November 2026. The reviewer did not rerun suites. Test results above refer to Codex's recorded local runs.
