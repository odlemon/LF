# R15 — Preflight check catalogue and versioned client/platform packs

Date: 2026-11-27 (updated 2026-11-28). Status: built and tested locally; not deployed.

## What a finding carries
Every finding carries: verdict (READY = no findings, HOLD, REVIEW), check code, source ("catalogue v1", "client pack vN", "client pack · guideline vN", or "platform pack {id} v1", with "(UNCONFIRMED)" added where it applies), line reference (LEDES LINE_ITEM_NUMBER or CSV line), owner, next action, and risk with its own currency. Lysp never sums across currencies.
When a term or field is missing, the result is a coverage gap: CATALOGUE_TERM_MISSING or CATALOGUE_SOURCE_DATA_MISSING, reported as "Not checked because …". It is never a silent pass.

## Catalogue v1: every check
Columns: code | category | default verdict | owner. Owner mapping: BILLING→billing, PARTNER→partner, RATEBOOK→rates team, GUIDELINES/CLIENT_COVERAGE→client relations.

| Code | Category | Default verdict | Owner |
|---|---|---|---|
| AGREEMENT_MISSING | RATES_TIMEKEEPERS | REVIEW | RATEBOOK |
| AGREEMENT_AMBIGUOUS | RATES_TIMEKEEPERS | REVIEW | RATEBOOK |
| TIMEKEEPER_APPROVAL_MISSING | RATES_TIMEKEEPERS | REVIEW | RATEBOOK |
| TIMEKEEPER_NOT_APPROVED | RATES_TIMEKEEPERS | HOLD | BILLING |
| AGREED_RATE_MISSING | RATES_TIMEKEEPERS | REVIEW | RATEBOOK |
| AGREED_RATE_EXCEEDED | RATES_TIMEKEEPERS | HOLD | BILLING |
| AGREED_RATE_BELOW | RATES_TIMEKEEPERS | REVIEW | BILLING |
| RATE_APPLICABILITY_AMBIGUOUS | RATES_TIMEKEEPERS | REVIEW | RATEBOOK |
| HOURLY_RATE_CAP_EXCEEDED | RATES_TIMEKEEPERS | HOLD | BILLING |
| TIMEKEEPER_RATE_INCONSISTENT | RATES_TIMEKEEPERS | REVIEW | BILLING |
| TIMEKEEPER_DETAILS_MISSING | RATES_TIMEKEEPERS | REVIEW | BILLING |
| MATTER_REFERENCE_REQUIRED | MATTER_PO | HOLD | BILLING |
| MATTER_IDENTITY_MISSING | MATTER_PO | REVIEW | CLIENT_COVERAGE |
| MATTER_IDENTITY_AMBIGUOUS | MATTER_PO | REVIEW | CLIENT_COVERAGE |
| MATTER_IDENTITY_MISMATCH | MATTER_PO | REVIEW | CLIENT_COVERAGE |
| PO_REQUIRED_NOT_SUPPLIED | MATTER_PO | REVIEW | BILLING |
| PREBILL_APPROVAL_REQUIRED | MATTER_PO | REVIEW | BILLING |
| PO_NUMBER_MISSING | MATTER_PO | HOLD | BILLING |
| PO_NUMBER_MISMATCH | MATTER_PO | HOLD | BILLING |
| MATTER_REFERENCE_FORMAT_INVALID | MATTER_PO | HOLD | BILLING |
| CLIENT_MATTER_ID_MISSING | MATTER_PO | REVIEW | BILLING |
| IDENTITY_CONFIRMATION_REQUIRED | ENTITY_TAX | REVIEW | BILLING |
| TAX_ID_MISSING | ENTITY_TAX | HOLD | BILLING |
| LAW_FIRM_ID_MISSING | ENTITY_TAX | REVIEW | BILLING |
| VAT_CLIENT_DETAILS_MISSING | ENTITY_TAX | REVIEW | BILLING |
| RATE_CURRENCY_MISMATCH | CURRENCY_VAT | REVIEW | RATEBOOK |
| HOURLY_RATE_CAP_CURRENCY_MISSING | CURRENCY_VAT | REVIEW | GUIDELINES |
| INVOICE_TAX_MISMATCH | CURRENCY_VAT | REVIEW | BILLING |
| INVOICE_CURRENCY_NOT_AGREED | CURRENCY_VAT | HOLD | BILLING |
| TAX_RATE_IMPLAUSIBLE | CURRENCY_VAT | REVIEW | BILLING |
| TAX_CURRENCY_DIFFERS | CURRENCY_VAT | REVIEW | BILLING |
| TAX_RATE_MISSING_FOR_TAX_TYPE | CURRENCY_VAT | HOLD | BILLING |
| FIELD_LENGTH_EXCEEDED | FIELD_LENGTHS | REVIEW | BILLING |
| BILLING_INCREMENT_VIOLATION | TIMEKEEPING | HOLD | BILLING |
| DAILY_HOURS_EXCESSIVE | TIMEKEEPING | REVIEW | PARTNER |
| GRADE_NOT_ALLOWED | STAFFING | HOLD | PARTNER |
| TIMEKEEPER_COUNT_EXCEEDED | STAFFING | REVIEW | PARTNER |
| STAFFING_RATIO_EXCEEDED | STAFFING | REVIEW | PARTNER |
| NARRATIVE_MISSING | NARRATIVES | REVIEW | BILLING |
| NARRATIVE_BLOCK_BILLING | NARRATIVES | REVIEW | BILLING |
| NARRATIVE_VAGUE | NARRATIVES | REVIEW | BILLING |
| EXPENSE_NOT_BILLABLE | EXPENSES | HOLD | BILLING |
| EXPENSE_CAP_EXCEEDED | EXPENSES | HOLD | BILLING |
| RECEIPT_REQUIRED | EXPENSES | REVIEW | BILLING |
| BUDGET_EXCEEDED | BUDGETS | HOLD | PARTNER |
| SUBMISSION_DEADLINE_PASSED | DEADLINES | HOLD | PARTNER |
| LINE_DATE_OUTSIDE_BILLING_PERIOD | DEADLINES | REVIEW | BILLING |
| TASK_CODE_BLOCKED | CODES | HOLD | BILLING |
| TASK_CODE_MISSING | CODES | REVIEW | BILLING |
| TASK_CODE_INVALID | CODES | REVIEW | BILLING |
| ACTIVITY_CODE_INVALID | CODES | REVIEW | BILLING |
| ACTIVITY_CODE_WITHOUT_TASK | CODES | HOLD | BILLING |
| TASK_CODES_INCOMPLETE | CODES | REVIEW | BILLING |
| EXPENSE_CODE_MISSING | CODES | REVIEW | BILLING |
| EXPENSE_CODE_INVALID | CODES | REVIEW | BILLING |
| FEE_LINE_EXPENSE_CODE | CODES | REVIEW | BILLING |
| UTBMS_CODE_REQUIRED | CODES | HOLD | BILLING |
| NARRATIVE_NON_BILLABLE_ACTIVITY | NARRATIVES | HOLD | BILLING |
| MULTIPLE_ATTENDEES | STAFFING | REVIEW | PARTNER |
| TRAVEL_RATE_EXCEEDED | TIMEKEEPING | HOLD | BILLING |
| ENTRY_HOURS_EXCESSIVE | TIMEKEEPING | REVIEW | BILLING |
| BILLING_ROUTE_UNKNOWN | EBILLING_FIELDS | REVIEW | BILLING |
| EBILLING_NOT_COVERED | EBILLING_FIELDS | REVIEW | CLIENT_COVERAGE |
| EBILLING_PLATFORM_MISMATCH | EBILLING_FIELDS | REVIEW | CLIENT_COVERAGE |
| EBILLING_PLATFORM_PACK_MISSING | EBILLING_FIELDS | REVIEW | GUIDELINES |
| LINE_TOTAL_MISMATCH | EBILLING_FIELDS | REVIEW | BILLING |
| INVOICE_TOTAL_MISMATCH | EBILLING_FIELDS | REVIEW | BILLING |
| GUIDELINES_MISSING | COVERAGE | REVIEW | GUIDELINES |
| GUIDELINES_AMBIGUOUS | COVERAGE | REVIEW | GUIDELINES |
| GUIDELINE_MANUAL_REVIEW_REQUIRED | COVERAGE | REVIEW | BILLING |
| CATALOGUE_SOURCE_DATA_MISSING | COVERAGE | REVIEW | BILLING |
| CATALOGUE_TERM_MISSING | COVERAGE | REVIEW | CLIENT_COVERAGE |

Counts by category: rates/timekeepers 11; matter and PO 10; entity/tax 4; currency/VAT 7; field lengths 1; timekeeping 4; staffing 4 (grade, timekeeper count, staffing ratio by level, multiple attendees); narratives 4; expenses 3 (not billable, cap, receipt required); budgets 1; deadlines 2; codes 10; e-billing fields 6; coverage 5. Total: 72.

## Platform packs (v1)
| Rule | Pack | Check | Verdict | Basis |
|---|---|---|---|---|
| BF-01 | Brightflag | ACTIVITY_CODE_WITHOUT_TASK | HOLD | CONFIRMED: Brightflag vendor help article 21703941789085 (activity codes only with a task code) |
| BF-02 | Brightflag | EXPENSE_CODE_MISSING | HOLD | CONFIRMED: same article (expense codes required on expense lines) |
| BF-03 | Brightflag | FEE_LINE_EXPENSE_CODE | REVIEW | CONFIRMED: same article (fee lines usually blank) |
| BF-04 | Brightflag | FIELD_LENGTH_EXCEEDED | REVIEW | UNCONFIRMED: no published field-length guidance found |
| BF-05 | Brightflag | LAW_FIRM_ID_MISSING | REVIEW | UNCONFIRMED |
| LT-01 | Legal Tracker | EXPENSE_CODE_MISSING | HOLD | CONFIRMED: Thomson Reuters Legal Tracker LEDES 1998B page |
| LT-02 | Legal Tracker | LAW_FIRM_ID_MISSING | HOLD | CONFIRMED: LEDES 1998B page (federal ID or "None") |
| LT-03 | Legal Tracker | TAX_RATE_MISSING_FOR_TAX_TYPE | HOLD | CONFIRMED: LEDES 1998BI page |
| LT-04 | Legal Tracker | VAT_CLIENT_DETAILS_MISSING | REVIEW | CONFIRMED: LEDES 1998BI page |
| LT-05 | Legal Tracker | TASK_CODES_INCOMPLETE | REVIEW | UNCONFIRMED: our reading of the "About UTBMS Codes" page ("all codes or none") |
| LT-06 | Legal Tracker | FIELD_LENGTH_EXCEEDED | REVIEW | UNCONFIRMED |

An UNCONFIRMED rule can never return HOLD; the record constructor enforces this.

## Client packs: four-eyes, versioned, diffed
- One user (PREFLIGHT_WRITE) drafts a pack. A different user (PREFLIGHT_PUBLISH) publishes it as the next version.
  - If someone published in between, the draft is STALE and must be redrafted.
  - Drafts, packs, terms and pack applications are append-only (database triggers, ERRCODE 23514).
  - Migration 036 adds a CHECK that drafted_by ≠ published_by.
- The publish view shows a term-by-term diff (added, changed, removed) against the base version. Guideline drafts show a rule-level diff against the previous published guideline.
- Every check records the versions it applied: catalogue v1, client pack vN (or v0 "no client pack"), guidelines, and platform pack.

## Prototype check type → Lysp code
| Prototype check_type | Lysp code(s) | Covered |
|---|---|---|
| matter_on_file | identity/matter resolution (not in catalogue) | No: needs the matter register |
| purchase_order | PO_NUMBER_MISSING, PO_NUMBER_MISMATCH | Yes |
| firm_entity | LAW_FIRM_ID_MISSING, TAX_ID_MISSING | Partly: blank fields only; matching against the firm's platform registration is not modelled |
| invoice_currency | INVOICE_CURRENCY_NOT_AGREED | Yes |
| tax_lines | TAX_RATE_IMPLAUSIBLE, TAX_RATE_MISSING_FOR_TAX_TYPE, TAX_CURRENCY_DIFFERS (+ R14 INVOICE_TAX_MISMATCH) | Partly |
| field_limits | FIELD_LENGTH_EXCEEDED | Platform packs only (UNCONFIRMED) |
| totals_reconcile | R14 LINE/INVOICE_TOTAL_MISMATCH | Yes |
| expense_prohibited | EXPENSE_NOT_BILLABLE (codes + narrative keywords) | Yes |
| expense_cap | EXPENSE_CAP_EXCEEDED (code/phrase, per unit) | Yes, without location tiers |
| receipt_required | RECEIPT_REQUIRED (threshold; LEDES carries no receipts, so it gives REVIEW "attach receipt") | Yes |
| required_field | UTBMS_CODE_REQUIRED, CLIENT_MATTER_ID_MISSING, MATTER_REFERENCE_FORMAT_INVALID | Yes |
| utbms_code_valid | TASK/ACTIVITY/EXPENSE_CODE_INVALID | Yes |
| billing_period | LINE_DATE_OUTSIDE_BILLING_PERIOD | Yes |
| submission_window | SUBMISSION_DEADLINE_PASSED | Yes (days after service date) |
| budget_cap | BUDGET_EXCEEDED | Partly: compares this invoice alone; no cumulative billed-to-date or warn-at-% |
| ledes_invoice_rules | R14 intake + codes checks | Yes |
| manual_attestation | none | No: an attestation is a human statement |
| client_notice | none | No |
| time_increment | BILLING_INCREMENT_VIOLATION | Yes |
| max_hours_per_entry | ENTRY_HOURS_EXCESSIVE | Yes |
| max_hours_per_day | DAILY_HOURS_EXCESSIVE | Yes (flags the day's last line) |
| block_billing | NARRATIVE_BLOCK_BILLING | Yes (semicolons, or 3+ comma tasks) |
| vague_narrative | NARRATIVE_VAGUE (+ NARRATIVE_MIN_WORDS) | Yes |
| non_billable_activity | NARRATIVE_NON_BILLABLE_ACTIVITY | Yes (keyword phrases) |
| multiple_attendees | MULTIPLE_ATTENDEES | Yes (flags all but the most senior attendee) |
| staffing_ratio | STAFFING_RATIO_EXCEEDED (STAFFING_LEVEL_MAX_PERCENT) | Yes |
| travel_rate | TRAVEL_RATE_EXCEEDED | Yes |
| approved_timekeeper | Ratebook evaluator (unapproved timekeeper) | Outside catalogue |
| prohibited_timekeeper_level | GRADE_NOT_ALLOWED (invoice classification) | Partly: levels held only in the timekeeper register are not visible |
| rate_cap | Ratebook evaluator (agreed rate) | Outside catalogue |
| agreed_discount | Ratebook AGREED_RATE_* | Outside catalogue |
| rate_change_unapproved | TIMEKEEPER_RATE_INCONSISTENT (within one invoice) | Partly |
| leaver_time | none | No: needs the leaver register |

## Prototype fixture catch rate (PrototypeFixtureAcceptanceTest)
The test ran 14 synthetic bills (copied to commercial-billing/src/test/resources/preflight-prototype-fixtures) with client packs transcribed from the prototype's YAML rules.
- All planted breaches caught: 71 of 94.
- Catalogue-scope breaches caught: 71 of 78 (91%).
- Out of scope: Ratebook 0/11 (not run in this test), matter register 0/1, firm registration 0/2, fictional platform 0/2.

Catalogue-scope breaches missed:
- MGI-GW-currency: invoice currency EUR was not flagged against GBP. This needs follow-up.
- MGI-GW-tax: zero VAT with no line tax columns.
- MGI-2.5-rate-change: the rate change is not visible inside one invoice.
- Attendees senior line, two cases: by design only the junior attendee is flagged.
- NW-3.2 daily cap: Lysp flags the last line of the day, not the first.
- NW-8.2 budget: the prototype uses a cumulative 80% warning threshold.

False positives on the clean bills:
- TIMEKEEPER_RATE_INCONSISTENT ×2
- RECEIPT_REQUIRED ×3 (the prototype treats receipts as present).
