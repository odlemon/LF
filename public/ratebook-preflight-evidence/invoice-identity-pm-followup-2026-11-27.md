# Independent PM follow-up: invoice identity gate D14

**Date:** 27 November 2026  
**Verdict:** Partial. Keep D14 active.

## Acceptance review

| Acceptance condition | Result | Evidence boundary |
|---|---|---|
| Exact mapping stays in REVIEW until authenticated biller confirmation; actor/time are stored per revision | Partial | Backend evaluator and UI implement the gate. Focused tests pass, and the identity snapshot is part of each check detail. No database-backed reload has verified persisted actor/time or immutable revision history. |
| Entity can resolve to selected client or an effective child in the same firm | Partial | A firm-scoped, effective-date recursive hierarchy query is used. The evaluator unit test mocks this query; PostgreSQL execution is unverified. |
| Realistic invoice and correction cases cover identity states | Partial | Mocked Playwright uses a nonzero invoice line and verifies fresh confirmation on a later correction. Unit tests cover selected identity failures and a child entity. Cross-firm and adjacent effective-date cases have not run against PostgreSQL. |
| PostgreSQL proves firm isolation, effective dates, and corrected revision reload | Fail | Local PostgreSQL is unavailable after reboot. The API/UI browser scenario mocks all API calls. |

Current verification reported for this review: 43 focused Maven tests pass; the full backend package succeeds; TypeScript and scoped ESLint pass; the focused mocked Playwright identity test passes 1/1. These checks do not prove live API/database persistence.

## Remaining product and evidence gaps

- Client and entity IDs are still entered manually. The CSV parser does not derive client, entity or matter candidates from invoice content; keep this under R01.
- The entity field is optional, so the biller attestation must say “when supplied” for that identifier.
- The previous zero-line mocked `PASS` screenshot is invalid as identity acceptance evidence and remains removed. The replacement screenshot is explicitly labeled as mocked UI/API evidence.

## Evidence required to close D14

1. Run isolated local PostgreSQL tests for two firms with overlapping external IDs, ambiguity, hierarchy and mapping effective-date boundaries.
2. Call the authenticated multipart API with a realistic invoice. Verify unchecked confirmation returns REVIEW before client-specific checks; checked confirmation stores the authenticated actor and server time.
3. Submit a corrected revision without confirmation and verify REVIEW, then a further revision with fresh confirmation.
4. Reload each revision from PostgreSQL and prove each identity result/audit is persisted independently and prior revisions remain unchanged.
5. Run Playwright against the real frontend, backend and PostgreSQL without API route mocks; retain labeled screenshots and the exact environment/test output.

Reviewed code and test paths: `lysp-backend/commercial-billing/src/main/java/com/lysp/commercialbilling/preflight/PreflightEvaluator.java`, `CheckRepository.java`, `lysp-backend/commercial-billing/src/test/java/com/lysp/commercialbilling/preflight/PreflightIdentityVerificationTest.java`, `lysp-frontend/src/modules/commercial-billing/PreflightPanel.tsx`, and `lysp-frontend/tests/e2e/ratebook-preflight/invoice-identity-ui.spec.ts`.
