"use client";

import { useCallback, useState } from "react";
import { ConfidenceTooltip } from "@/components/ui/ConfidenceTooltip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/Select";
import { getMeasuredOutcomes, type MeasuredRow } from "@/lib/api/modules/outcome-feedback.api";
import {
  PanelHeader, QueryFeedback, TableCard, helpClassName, labelClassName, numericTdClassName, panelClassName,
  tableHeadRowClassName, tdClassName, thClassName, useLazyBillingQuery,
} from "@/modules/commercial-billing/billing-ui";
import { amount, percent } from "@/modules/commercial-billing/variance/variance-ui";
import type { PeriodParams } from "@/modules/analytics/types";

const GRANULARITY = [{ value: "MONTH", label: "By month" }, { value: "QUARTER", label: "By quarter" }];

function days(value: number | null) {
  return value == null ? "—" : `${value.toFixed(0)} d`;
}

function pct(value: number | null) {
  return value == null ? "—" : `${value.toFixed(1)}%`;
}

/** D-103: the server's too-few wording where a figure is withheld; the dash alone otherwise. */
function Withheld({ value, message }: { value: number | null; message?: string | null }) {
  return value == null && message ? <span className="block text-[11px] font-normal leading-4 text-ink/55">{message}</span> : null;
}

function Sample({ row }: { row: MeasuredRow }) {
  const c = row.completeness;
  return (
    <span className="block text-[11px] leading-4 text-ink/55 tabular-nums">
      {c.reconciledInvoices} of {c.invoices} reconciled{c.unverifiedInvoices > 0 ? ` · ${c.unverifiedInvoices} unverified` : ""}{(c.unverifiedPaymentInvoices ?? 0) > 0 ? ` · ${c.unverifiedPaymentInvoices} with unverified payments` : ""}
    </span>
  );
}

/** Stage 6: realisation and leakage MEASURED from the outcome ledger, never summed across currencies. */
export function MeasuredOutcomesSection({ period, clientProfileUid, compact = false, allowClientFilter = false }: {
  period?: PeriodParams;
  clientProfileUid?: string;
  compact?: boolean;
  allowClientFilter?: boolean;
}) {
  const [selectedClient, setSelectedClient] = useState("");
  const [granularity, setGranularity] = useState<"MONTH" | "QUARTER">("MONTH");
  const load = useCallback(
    (signal: AbortSignal) => getMeasuredOutcomes({ from: period?.from, to: period?.to, clientProfileUid: clientProfileUid || selectedClient || undefined, granularity }, signal),
    [period?.from, period?.to, clientProfileUid, selectedClient, granularity],
  );
  const query = useLazyBillingQuery(true, load, 0);
  const data = query.data;
  // Keep the unfiltered client choices available after selecting a client.
  const allLoad = useCallback((signal: AbortSignal) =>
    getMeasuredOutcomes({ from: period?.from, to: period?.to, granularity }, signal),
    [period?.from, period?.to, granularity]);
  const allQuery = useLazyBillingQuery(allowClientFilter && !!selectedClient, allLoad, 0);
  const clientRows = selectedClient ? allQuery.data?.rows ?? [] : data?.rows ?? [];
  const clients = Array.from(new Map(clientRows.filter(row => row.clientProfileUid)
    .map(row => [row.clientProfileUid!, row.clientName ?? "Client"])).entries());

  return (
    <section className={panelClassName} aria-labelledby="measured-outcomes-title">
      <PanelHeader
        eyebrow="Measured from billing outcomes"
        title={<span id="measured-outcomes-title">Realisation and leakage, as billed and paid</span>}
        description="Figures elsewhere on this page are projected at pricing. These come from the invoice outcome ledger: only reconciled invoices count towards realisation, and each currency stands alone."
        actions={!compact && (
          <div className="w-40">
            <Select ariaLabel="Period grouping" options={GRANULARITY} value={granularity} onChange={(value) => setGranularity(value as "MONTH" | "QUARTER")} />
          </div>
        )}
      />
      {allowClientFilter && <div className="mt-4 max-w-sm">
        <Select ariaLabel="Measured client" value={selectedClient} onChange={setSelectedClient}
          options={[{ value: "", label: "All clients" }, ...clients.map(([value, label]) => ({ value, label }))]} />
      </div>}
      <div className="mt-5 space-y-5">
        {!data ? <QueryFeedback loading={query.loading} error={query.error} reload={query.reload} /> : !data.available || data.totalsByCurrency.length === 0 ? (
          <EmptyState title="No measured outcomes yet" description="Record submissions, responses and payments on Preflight invoices to measure realisation." />
        ) : (
          <>
            {data.scopeNote && <p role="note" className={helpClassName}>{data.scopeNote}</p>}
            {data.currencyNote && <p role="note" className={helpClassName}>{data.currencyNote}</p>}
            <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.totalsByCurrency.map((row) => (
                <div key={row.currency} className="min-w-0 rounded-[2rem] border border-border bg-field/40 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className={labelClassName}>{row.currency} · measured</p>
                    <ConfidenceTooltip level={row.completeness.confidence} explanation={row.completeness.confidenceExplanation} />
                  </div>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-ink">{percent(row.measuredRealisation)}</p>
                  <p className={helpClassName}>Measured realisation</p>
                  <Withheld value={row.measuredRealisation} message={row.realisationMessage} />
                  <p
                    className="mt-1 text-[11px] leading-4 text-ink/65 tabular-nums"
                    title="Realisation is paid net divided by the billed amount of reconciled invoices only. Billed on unreconciled invoices is shown in the Billed figure but is not in the denominator."
                  >
                    Realisation = paid net / billed on reconciled invoices: {row.paidNet == null ? "—" : amount(row.paidNet, row.currency)} of {amount(row.reconciledBilled, row.currency)} ({row.completeness.reconciledInvoices} of {row.completeness.invoices} invoices)
                  </p>
                  <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm tabular-nums">
                    <div><dt className={labelClassName}>Billed</dt><dd className="truncate font-semibold">{amount(row.billed, row.currency)}</dd></div>
                    <div><dt className={labelClassName}>Paid net</dt><dd className="truncate font-semibold">{amount(row.paidNet, row.currency)}</dd></div>
                    <div><dt className={labelClassName}>Reductions</dt><dd className="truncate font-semibold">{amount(row.clientReductions, row.currency)}</dd></div>
                    <div><dt className={labelClassName}>Write-downs / offs</dt><dd className="truncate font-semibold">{amount(row.writeDowns + row.writeOffs, row.currency)}</dd></div>
                    <div><dt className={labelClassName}>First-pass accepted</dt><dd className="font-semibold">{pct(row.firstPassAcceptancePct)}<Withheld value={row.firstPassAcceptancePct} message={row.firstPassMessage} /></dd></div>
                    <div><dt className={labelClassName}>Median days to cash</dt><dd className="font-semibold">{days(row.medianDaysToCash)}</dd></div>
                  </dl>
                  <div className="mt-3"><Sample row={row} /></div>
                </div>
              ))}
            </div>

            {!compact && data.rows.length > 0 && (
              <TableCard>
                <table className="w-full min-w-[60rem] text-left text-sm">
                  <thead>
                    <tr className={tableHeadRowClassName}>
                      <th className={thClassName}>Client · period</th>
                      <th className={`${thClassName} text-right`}>Billed</th>
                      <th className={`${thClassName} text-right`}>Reductions</th>
                      <th className={`${thClassName} text-right`}>Write-downs / offs</th>
                      <th className={`${thClassName} text-right`}>Paid net</th>
                      <th className={`${thClassName} text-right`}>Realisation</th>
                      <th className={`${thClassName} text-right`}>First pass</th>
                      <th className={`${thClassName} text-right`}>Days to cash</th>
                      <th className={thClassName}>Confidence</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.rows.map((row) => (
                      <tr key={`${row.clientProfileUid}-${row.period}-${row.currency}`}>
                        <td className={tdClassName}>
                          <span className="font-semibold text-ink">{row.clientName ?? "Client"}</span>
                          <span className="block text-xs text-ink/55 tabular-nums">{row.period} · {row.currency}</span>
                        </td>
                        <td className={numericTdClassName}>{amount(row.billed, row.currency)}</td>
                        <td className={numericTdClassName}>{amount(row.clientReductions, row.currency)}</td>
                        <td className={numericTdClassName}>{amount(row.writeDowns + row.writeOffs, row.currency)}</td>
                        <td className={numericTdClassName}>{amount(row.paidNet, row.currency)}</td>
                        <td className={numericTdClassName}>{percent(row.measuredRealisation)}<Withheld value={row.measuredRealisation} message={row.realisationMessage} /></td>
                        <td className={numericTdClassName}>{pct(row.firstPassAcceptancePct)}<Withheld value={row.firstPassAcceptancePct} message={row.firstPassMessage} /><span className="block text-[11px] text-ink/50">n={row.completeness.decidedInvoices}</span></td>
                        <td className={numericTdClassName}>{days(row.medianDaysToCash)}<span className="block text-[11px] text-ink/50">n={row.completeness.paidInvoices}</span></td>
                        <td className={tdClassName}><ConfidenceTooltip level={row.completeness.confidence} explanation={row.completeness.confidenceExplanation} /><Sample row={row} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableCard>
            )}
            <p className={helpClassName}>
              {data.basis} Ratios need at least {data.minimumSample} observations; below that they show as “—”.{data.tooFewMessage ? ` ${data.tooFewMessage}` : ""}
              {data.truncated && " Only the most recent invoices were read; narrow the period for a complete view."}
            </p>
          </>
        )}
      </div>
    </section>
  );
}
