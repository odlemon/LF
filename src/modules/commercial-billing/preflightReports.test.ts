import { test } from "node:test";
import assert from "node:assert/strict";
import { cashDelayCsv, filterAssociatedFindings, filterThemes } from "./reports/outcome-report.ts";
import type { AssociatedFinding, ReportGroupRow, ReportTheme } from "./reports/preflight-reports.types.ts";

test("cash delay export keeps settled days, rejected invoices and reductions in separate columns", () => {
  const row = {
    label: "Helix",
    rejectedInvoices: 2,
    daysToCash: { basis: "RECORDED", n: 5, medianDays: 12, p90Days: 14, sufficient: true },
  } satisfies Pick<ReportGroupRow, "label" | "rejectedInvoices" | "daysToCash">;

  const csv = cashDelayCsv("Client", [row]);

  assert.deepEqual(csv.header, ["Client", "Settled invoices (n)", "Median days to cash", "p90 days to cash",
    "Rejected invoices (cash delayed)", "Basis"]);
  assert.deepEqual(csv.rows, [["Helix", 5, 12, 14, 2, "RECORDED"]]);
});

test("finding and rule selection filters theme and outcome association rows by the same stable key", () => {
  const themes = [
    { code: "TASK_CODE_BLOCKED", label: "Blocked task code", ruleUid: "rule-a", ruleLabel: "Rule A", invoices: 2 } as ReportTheme,
    { code: "TASK_CODE_BLOCKED", label: "Blocked task code", ruleUid: "rule-b", ruleLabel: "Rule B", invoices: 1 } as ReportTheme,
  ];
  const associations = [
    { code: "TASK_CODE_BLOCKED", label: "Blocked task code", ruleUid: "rule-a", ruleLabel: "Rule A", rejectedInvoices: 1, reducedInvoices: 0 },
    { code: "TASK_CODE_BLOCKED", label: "Blocked task code", ruleUid: "rule-b", ruleLabel: "Rule B", rejectedInvoices: 0, reducedInvoices: 1 },
    { code: "TASK_CODE_BLOCKED", label: "Blocked task code", ruleUid: null, ruleLabel: null, rejectedInvoices: 1, reducedInvoices: 0 },
  ] satisfies AssociatedFinding[];

  assert.deepEqual(filterThemes(themes, "TASK_CODE_BLOCKED:rule-b"), [themes[1]]);
  assert.deepEqual(filterAssociatedFindings(associations, "TASK_CODE_BLOCKED:rule-b"), [associations[1]]);
  assert.equal(filterThemes(themes, "").length, 2);
  assert.equal(filterAssociatedFindings(associations, "").length, 3);
});
