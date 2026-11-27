# R09 manual-rule slice: independent PM review

**Date:** 27 November 2026  
**Reviewer:** Goodall · independent product/PM review  
**Scope:** The initial `MANUAL_REVIEW_REQUIRED` authoring and evaluator slice.

## Decision

**Partial acceptance only.** The slice safely flags an unsupported obligation as `REVIEW`, retains rule citation fields, adds a clear authoring warning, and avoids assigning financial exposure. It is not ready to count as a complete manual-review workflow.

## Findings

### P1 — No human disposition path

The UI says Lysp cannot record manual approval. A user can inspect the obligation but cannot record a decision; the invoice finding therefore remains unresolved and the invoice cannot reach a passed state through this workflow. Add an authenticated, firm-scoped, audited disposition that names the reviewer, timestamp, finding/rule, source evidence, decision, and required reason. Preserve the original automated finding and make the explicit human decision visible in the invoice history.

### P2 — Invoice-level rule is shown against an arbitrary line

The evaluator deduplicates one finding per rule while keeping the first line's number and reference. The summary then labels the rule as applying to that line. Represent this as invoice-level, or explicitly list every affected line when the rule is line-scoped.

### P2 — Citation can be reference-only

The manual source-reference form permits a document reference and clause without a page or verified excerpt. Keep such evidence visibly unverified and require page/quote evidence for any disposition that claims verified source support.

### P2 — Persisted-result provenance journey is not covered

Current tests cover the authoring warning and evaluator finding separately. Add a browser journey that authors/publishes the rule, checks an invoice, then verifies the result shows the correct source document, page, excerpt, and verification state.

## Reviewed implementation

- `lysp-backend/commercial-billing/src/main/java/com/lysp/commercialbilling/preflight/PreflightEvaluator.java`
- `lysp-frontend/src/modules/commercial-billing/GuidelinesPanel.tsx`
- `lysp-frontend/src/modules/commercial-billing/PreflightSummary.tsx`
- `lysp-frontend/tests/e2e/ratebook-preflight/guideline-source-ui.spec.ts`

