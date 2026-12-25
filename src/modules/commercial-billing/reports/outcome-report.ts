import type { AmountByCurrency, ReportGroupRow, ReportRate } from "./preflight-reports.types";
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
