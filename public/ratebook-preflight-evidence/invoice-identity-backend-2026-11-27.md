# Invoice identity backend verification

**Date:** 27 November 2026  
**Scope:** Backend identity resolution for Ratebook/Preflight invoice checks.

## Implemented behavior

- The check request accepts the identifier namespace, source system, exact client identifier and optional billed-entity identifier.
- Resolution is restricted to the authenticated firm and exact active identifier value, namespace, source system and service date. Client and entity values remain opaque strings, including leading zeroes.
- Missing, ambiguous or mismatched mappings return `REVIEW`. In that state, the evaluator does not query client-specific agreements or guidelines.
- The stored check detail keeps the supplied identifiers and per-service-date match status for later review. A corrected-revision retry compares the identity inputs as well as invoice metadata and file digest.
- An exact mapping remains `REVIEW` unless the authenticated biller explicitly confirms it. A confirmed snapshot records the authenticated actor UID and timestamp. An entity can resolve to the selected client or an effective descendant in the same firm.

## Verification

Focused Maven command:

```powershell
.\mvnw.cmd -o -pl commercial-billing -am '-Dtest=PreflightIdentityVerificationTest,PreflightCoverageAssessmentTest,PreflightEvaluatorTest,InvoiceCsvParserTest,PreflightWorkflowTest' '-Dsurefire.failIfNoSpecifiedTests=false' test
```

Historical result before the confirmation/hierarchy correction: **41 tests, 0 failures, 0 errors**.

Current result after the correction: **43 tests, 0 failures, 0 errors, 0 skipped** across `PreflightIdentityVerificationTest` (5), `PreflightCoverageAssessmentTest` (5), `PreflightEvaluatorTest` (10), `InvoiceCsvParserTest` (11) and `PreflightWorkflowTest` (12). Added identity cases verify that an unconfirmed exact match remains REVIEW and skips client-specific lookups, while an explicitly confirmed effective child entity stores the authenticated actor and confirmation time. The full focused test log is `qa-artifacts/invoice-identity-confirmation-maven.log`.

## Acceptance still open

- The front-end explicit confirmation field and response view pass a focused mocked Playwright journey (1/1) after the final changes; this does not prove API/database persistence.
- The repository query still needs a local-PostgreSQL test for firm isolation and effective-date boundaries. The backend `.env` points at the remote database; this verification deliberately did not use it.
- The full browser → API → local PostgreSQL journey and user acceptance are not yet demonstrated.
- An entity ID is optional where the firm does not supply one; when supplied, it must map to the selected client or an effective child profile. Matter-identifier resolution remains a separate open requirement.

The full backend package also completed successfully with tests skipped in that packaging invocation. Current focused UI spec: `lysp-frontend/tests/e2e/ratebook-preflight/invoice-identity-ui.spec.ts`.
