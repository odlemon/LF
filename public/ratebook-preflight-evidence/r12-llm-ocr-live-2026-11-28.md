# R12 — LLM OCR live check (2026-11-28)

- Firm: firm_lysp. Active AI deployment: Anthropic, claude-sonnet-5-5, saved in AI configuration (key stored encrypted, shown as last four characters only). Connection test passed.
- Test client: client_seed_crown (synthetic seed client). Client AI policy recorded as PERMITTED v1 with the source "Synthetic test record, 2026-11-28 (no client document)".
- Input: one scanned page (no text layer), 1 page, sha256 8c66e643…910c, 43,595 bytes.

## Results
1. Policy refused first (before the policy record): AI_POLICY_GATE DENIED POLICY_UNKNOWN. OCR withheld, no page image sent.
2. After the policy record: AI_POLICY_GATE COMPLETED, OCR COMPLETED (OCR_TEXT, 1 page), 3 clause chunks, 1 rule suggestion.
   - Suggestion: BLOCKED_TASK_CODE, subject L140, "Task code L140 is not billable", citation page 1, clause 3.1, quote "3.1 Task code L140 will not be paid.", text source OCR. Status: awaits human review.
3. Earlier failures, fixed: the request lacked the message role (HTTP 400 messages.0.role), now covered by a test.

## Caveats
- The 100% OCR confidence shown in the run is the model's own legibility rating, not a measured accuracy. Citations must still be checked against the page image before use, as the pipeline states.
- Only one page and one client were tested live.
