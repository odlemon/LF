# R11 — model-assisted rule extraction, live check (2026-11-28)

- Same firm, deployment and test client as the R12 check (client_seed_crown, PERMITTED test record).
- Scanned one-page guideline: OCR read it (OCR_TEXT, 1 page), 3 clause chunks.
- Extraction: 1 model call (anthropic-rules/claude-sonnet-5-5/clause-rules-prompt-1). Result: 1 new candidate, 1 corroborating the deterministic L140 rule, 0 discarded. Every kept quote was verified verbatim in its clause.
- Final suggestions (2, all awaiting human review): BLOCKED_TASK_CODE L140 (merged); HOURLY_RATE_CAP with no value, flagged in its own summary that the clause does not state one.
- Fix found in this check: blocked-task rules from the model were keyed by a different subject, so they duplicated the deterministic rule. They now key on the task code. Covered by AnthropicRuleExtractorTest.
