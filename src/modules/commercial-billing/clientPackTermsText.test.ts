import test from "node:test";
import assert from "node:assert/strict";
import { parseClientPackTermsText } from "./clientPackTermsText.ts";

test("daily-hours approval keeps all pipe-delimited scope fields as its value", () => {
  const [term] = parseClientPackTermsText(
    "DAILY_HOURS_APPROVED_EXCEPTION = HMH-UK-2026-041|HV002|2026-12-29|12.1|2026-12-28|HMH Test Approver # HMH-SYN-APP-DAILY-001.md §1 (rehearsal)",
  );

  assert.deepEqual(term, {
    type: "DAILY_HOURS_APPROVED_EXCEPTION",
    value: "HMH-UK-2026-041|HV002|2026-12-29|12.1|2026-12-28|HMH Test Approver",
    amount: null,
    currency: null,
    sourceReference: "HMH-SYN-APP-DAILY-001.md §1 (rehearsal)",
  });
});

test("all money terms still parse their optional amount and currency suffix", () => {
  assert.deepEqual(parseClientPackTermsText([
    "EXPENSE_CAP = rail | 150 GBP # policy §4",
    "BUDGET_AMOUNT = HMH-UK-2026-041 | 35000 GBP # budget schedule",
    "RECEIPT_THRESHOLD = CODE:E201 | 25 GBP # policy §D.4",
  ].join("\n")), [
    { type: "EXPENSE_CAP", value: "rail", amount: 150, currency: "GBP", sourceReference: "policy §4" },
    { type: "BUDGET_AMOUNT", value: "HMH-UK-2026-041", amount: 35000, currency: "GBP", sourceReference: "budget schedule" },
    { type: "RECEIPT_THRESHOLD", value: "CODE:E201", amount: 25, currency: "GBP", sourceReference: "policy §D.4" },
  ]);
});

test("receipt threshold preserves an explicit comma-separated expense-code scope", () => {
  assert.deepEqual(parseClientPackTermsText("RECEIPT_THRESHOLD = CODE:E201,E202 | 50 EUR # policy §D.4"), [
    { type: "RECEIPT_THRESHOLD", value: "CODE:E201,E202", amount: 50, currency: "EUR", sourceReference: "policy §D.4" },
  ]);
});

test("receipt threshold preserves the explicit prefix for a numeric expense code", () => {
  assert.deepEqual(parseClientPackTermsText("RECEIPT_THRESHOLD = CODE:50 | 50 EUR # receipt policy"), [
    { type: "RECEIPT_THRESHOLD", value: "CODE:50", amount: 50, currency: "EUR", sourceReference: "receipt policy" },
  ]);
});

test("pipe characters in non-money values are preserved", () => {
  assert.equal(parseClientPackTermsText("MATTER_REFERENCE_PATTERN = ^HMH\\|2026$ # schedule")[0].value, "^HMH\\|2026$");
});
