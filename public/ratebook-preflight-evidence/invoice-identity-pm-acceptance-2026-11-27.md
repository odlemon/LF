# D14 independent PM acceptance · 2026-11-27

## Decision

**Accepted.** The human-confirmed invoice identity gate meets D14’s pilot acceptance criteria.

## Evidence reviewed

- Five PostgreSQL-backed tests passed for persisted identity snapshots, corrected-revision immutability and re-attestation, firm isolation, client/entity hierarchy, and effective dates.
- One live Playwright journey passed through the authenticated Lysp UI, main backend, and isolated PostgreSQL database. It checks that revision 1 requires attestation, revision 2 remains unconfirmed after correction, revision 3 records the biller and confirmation time, and authenticated reads reload the previous and latest revisions.
- The rendered screenshot shows the confirmed identity and actor/time metadata. The invoice verdict remains REVIEW because separate coverage and guideline findings are unresolved.

## Acceptance boundary

D14 accepts manual biller identity attestation and immutable revision snapshots. It does not claim automatic recognition of client, entity, or matter from invoice contents; that capability remains tracked under R01. Broader Ratebook/Preflight parity, live Clio authorization, and object-storage acceptance remain open.

## Review record

The independent Product/PM reviewer inspected the live test source, PostgreSQL test evidence, and rendered screenshot and returned **D14: ACCEPT** on 2026-11-27. The reviewer did not rerun the suites; the recorded run results are the test execution evidence.
