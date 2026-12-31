"use client";

import { Badge } from "@/components/ui/Badge";
import { Detail, EmptyNote, TableCard, gridClassName, helpClassName, labelClassName, money, tableHeadRowClassName, tdClassName, thClassName } from "./billing-ui";
import type { CarriedLine, IntakeLineType, InvoiceIntake } from "./preflight.types";

export const INVOICE_FORMAT_LABELS: Record<string, string> = {
  CSV: "CSV",
  LEDES_1998B: "LEDES 1998B",
  LEDES_1998BI: "LEDES 1998BI",
  DOCX: "Word (.docx)",
};

const LINE_TYPE_LABELS: Record<IntakeLineType, string> = {
  FEE: "Fee",
  EXPENSE: "Expense",
  FEE_ADJUSTMENT: "Invoice fee adjustment",
  EXPENSE_ADJUSTMENT: "Invoice expense adjustment",
};

/** Detected file format and, for LEDES, the reconciliation result. */
export function IntakeBadge({ source, intake }: { source?: string | null; intake?: InvoiceIntake | null }) {
  const format = intake?.format ?? source ?? "CSV";
  const label = INVOICE_FORMAT_LABELS[format] ?? format;
  if (!intake || intake.format === "CSV") return <Badge className="h-6 whitespace-nowrap">{label}</Badge>;
  const reconciled = intake.reconciliation === "RECONCILED";
  return (
    <span className="flex flex-wrap items-center gap-2">
      <Badge className="h-6 whitespace-nowrap">{label}</Badge>
      <Badge variant={reconciled ? "success" : "warning"} className="h-6 whitespace-nowrap">{reconciled ? "Totals reconciled" : "Totals mismatch"}</Badge>
    </span>
  );
}

/** R14 intake evidence: what the uploaded file stated about itself and whether its rows add up. */
export function IntakeEvidence({ source, intake, currency }: { source?: string | null; intake?: InvoiceIntake | null; currency: string }) {
  if (intake?.format === "CSV") {
    return (
      <div className="space-y-3">
        <p className={helpClassName}>Imported from CSV. The file states no invoice totals to reconcile; every row was rate-checked.</p>
        <dl className={gridClassName}>
          <Detail label="Format · parser">CSV · <span className="font-mono">{intake.parserVersion}</span></Detail>
          <Detail label="Invoice date">{intake.invoiceDate ?? "Not stated"}</Detail>
          <Detail label="Lines">{intake.totalLineCount}</Detail>
        </dl>
      </div>
    );
  }
  if (!intake) {
    return (
      <p className={helpClassName}>
        Imported from {INVOICE_FORMAT_LABELS[source ?? "CSV"] ?? source ?? "CSV"}. CSV files state no invoice totals, so there is nothing to reconcile; every row was rate-checked.
      </p>
    );
  }
  const amount = (value: number | null | undefined) => (value === null || value === undefined ? "Not stated" : money(value, currency));
  return (
    <div className="space-y-5">
      <p className={helpClassName}>
        Format detected from the file content. Only fee (F) lines are rate-checked; expenses and invoice-level adjustments are carried into the totals and listed below. Totals are reconciled to within 0.01.
      </p>
      <dl className={`${gridClassName} lg:grid-cols-3`}>
        <Detail label="Format · parser">{INVOICE_FORMAT_LABELS[intake.format] ?? intake.format} · <span className="font-mono">{intake.parserVersion}</span></Detail>
        <Detail label="Invoice number"><span className="break-all font-mono">{intake.invoiceNumber}</span></Detail>
        <Detail label="Invoice date · billing period">{intake.invoiceDate ?? "Not stated"} · {intake.billingStartDate ?? "?"} to {intake.billingEndDate ?? "?"}</Detail>
        <Detail label="Currency">{intake.currency ? `${intake.currency} (stated in file)` : `${currency} (from the upload form; 1998B states no currency)`}</Detail>
        <Detail label="Lines">{intake.totalLineCount} total · {intake.feeLineCount} fee · {intake.expenseLineCount} expense · {intake.adjustmentLineCount} adjustment</Detail>
        {(intake.clientTaxId || intake.lawFirmTaxId || intake.taxCurrency) && <Detail label="Tax identifiers">
          {intake.clientTaxId ? <span className="block break-all">Client: {intake.clientTaxId}</span> : null}
          {intake.lawFirmTaxId ? <span className="block break-all">Firm: {intake.lawFirmTaxId}</span> : null}
          {intake.taxCurrency ? <span className="block">Tax currency: {intake.taxCurrency}</span> : null}
        </Detail>}
      </dl>
      <dl className={`${gridClassName} lg:grid-cols-4`}>
        <Detail label="Fee lines">{amount(intake.feeTotal)}</Detail>
        <Detail label="Expense lines">{amount(intake.expenseTotal)}</Detail>
        <Detail label="Invoice adjustments">{amount(intake.adjustmentTotal)}</Detail>
        <Detail label="Line-level adjustments (in line totals)">{amount(intake.lineAdjustmentTotal)}</Detail>
        <Detail label="Sum of line totals">{amount(intake.lineItemTotal)}</Detail>
        {intake.lineTaxTotal !== null && <Detail label="Sum of line tax">{amount(intake.lineTaxTotal)}</Detail>}
        {intake.statedNetTotal !== null && <Detail label="Stated net total">{amount(intake.statedNetTotal)}</Detail>}
        {intake.statedTaxTotal !== null && <Detail label="Stated tax total">{amount(intake.statedTaxTotal)}</Detail>}
        <Detail label="Stated invoice total">{amount(intake.statedInvoiceTotal)}</Detail>
      </dl>
      <div className="space-y-2">
        <h4 className={labelClassName}>Reconciliation{intake.issues.length ? ` · ${intake.issues.length} issue${intake.issues.length === 1 ? "" : "s"}` : ""}</h4>
        {intake.issues.length === 0
          ? <p className={helpClassName}>Every line and stated total agrees.</p>
          : <ul className="space-y-2">{intake.issues.map((issue, index) => <li key={`${issue.code}:${issue.lineNumber}:${index}`} className="flex items-start gap-3 rounded-2xl border border-border bg-surface p-3 text-sm">
            <Badge variant="warning" className="mt-0.5 h-6 shrink-0 whitespace-nowrap">Review</Badge>
            <div className="min-w-0">
              <span className="font-semibold">{issue.message}</span>
              <p className="mt-1 text-xs text-ink/65">{issue.lineNumber ? `File line ${issue.lineNumber}` : "Invoice level"} · expected {money(issue.expected, currency)} · stated {money(issue.stated, currency)}</p>
            </div>
          </li>)}</ul>}
      </div>
      <div className="space-y-2">
        <h4 className={labelClassName}>Carried, not rate-checked <span className="font-normal">· {intake.notRateChecked.length}</span></h4>
        {intake.notRateChecked.length === 0 ? <EmptyNote>The file has no expense or adjustment lines.</EmptyNote> : <CarriedLines lines={intake.notRateChecked} currency={currency} />}
      </div>
    </div>
  );
}

function CarriedLines({ lines, currency }: { lines: CarriedLine[]; currency: string }) {
  const value = (amount: number | null) => (amount === null ? "—" : money(amount, currency));
  return (
    <TableCard>
      <table className="w-full min-w-[760px] border-collapse text-left text-xs">
        <thead><tr className={tableHeadRowClassName}>
          <th scope="col" className={thClassName}>Line</th><th scope="col" className={thClassName}>Type</th><th scope="col" className={thClassName}>Date</th><th scope="col" className={thClassName}>Expense code</th><th scope="col" className={`${thClassName} text-right`}>Units</th><th scope="col" className={`${thClassName} text-right`}>Unit cost</th><th scope="col" className={`${thClassName} text-right`}>Adjustment</th><th scope="col" className={`${thClassName} text-right`}>Total</th>
        </tr></thead>
        <tbody className="divide-y divide-border">{lines.map((line) => <tr key={line.lineNumber}>
          <td className={`${tdClassName} font-semibold`}>{line.lineNumber} · {line.lineReference}</td>
          <td className={tdClassName}><Badge className="h-6 whitespace-nowrap">{LINE_TYPE_LABELS[line.type] ?? line.type}</Badge></td>
          <td className={`${tdClassName} whitespace-nowrap tabular-nums`}>{line.date ?? "—"}</td>
          <td className={tdClassName}>{line.expenseCode ?? "—"}</td>
          <td className={`${tdClassName} text-right tabular-nums`}>{line.units ?? "—"}</td>
          <td className={`${tdClassName} text-right tabular-nums`}>{value(line.unitCost)}</td>
          <td className={`${tdClassName} text-right tabular-nums`}>{value(line.adjustment)}</td>
          <td className={`${tdClassName} text-right font-semibold tabular-nums`}>{money(line.total, currency)}</td>
        </tr>)}</tbody>
      </table>
    </TableCard>
  );
}
