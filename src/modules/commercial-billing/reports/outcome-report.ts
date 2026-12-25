import type { AmountByCurrency, AssociatedFinding, ReportGroupRow, ReportRate, ReportTheme } from "./preflight-reports.types";
import type { CsvCell } from "./report-csv";

export function amountsText(amounts: AmountByCurrency[]) {
  return amounts.map((a) => `${a.currency} ${a.amount.toFixed(2)}`).join("; ");
}

function rateText(rate: ReportRate) {
  return rate.sufficient && rate.percent !== null ? rate.percent.toFixed(1) : "insufficient data";
}

type OutcomeRow = Pick<ReportGroupRow,
  "label" | "decidedInvoices" | "rejectedInvoices" | "rejectionRate" | "reducedInvoices" | "reductionRate" |
  "recordedReductions" | "writeDowns"
>;

/** Keep the two recorded amounts separate, including each currency in the export. */
export function outcomeCsv(noun: string, groups: OutcomeRow[]): { header: string[]; rows: CsvCell[][] } {
  return {
    header: [noun, "Decided (n)", "Rejected invoices", "Rejection %", "Reduced invoices", "Reduction %", "Recorded reductions", "Write-downs and write-offs", "Basis"],
    rows: groups.map((row) => [row.label, row.decidedInvoices, row.rejectedInvoices, rateText(row.rejectionRate),
      row.reducedInvoices, rateText(row.reductionRate), amountsText(row.recordedReductions), amountsText(row.writeDowns), "RECORDED"]),
  };
}

type CashDelayRow = Pick<ReportGroupRow, "label" | "rejectedInvoices" | "daysToCash">;

/** Keep the elapsed cash measure and rejected invoice count distinct from reductions of invoice value. */
export function cashDelayCsv(noun: string, groups: CashDelayRow[]): { header: string[]; rows: CsvCell[][] } {
  return {
    header: [noun, "Settled invoices (n)", "Median days to cash", "p90 days to cash", "Rejected invoices (cash delayed)", "Basis"],
    rows: groups.map((row) => [row.label, row.daysToCash.n,
      row.daysToCash.sufficient ? row.daysToCash.medianDays : "insufficient data",
      row.daysToCash.sufficient ? row.daysToCash.p90Days : "insufficient data", row.rejectedInvoices, "RECORDED"]),
  };
}

/** Match a report theme by its stable finding/rule key, leaving the current API scope intact. */
export function filterThemes(themes: ReportTheme[], selectedKey: string): ReportTheme[] {
  return selectedKey ? themes.filter((theme) => `${theme.code}:${theme.ruleUid ?? ""}` === selectedKey) : themes;
}

/** The same finding/rule selection scopes both recurring themes and rejected/reduced associations. */
export function filterAssociatedFindings(findings: AssociatedFinding[], selectedKey: string): AssociatedFinding[] {
  return selectedKey ? findings.filter((finding) => `${finding.code}:${finding.ruleUid ?? ""}` === selectedKey) : findings;
}
