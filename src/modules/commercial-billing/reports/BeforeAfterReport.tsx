"use client";

import { useCallback, useState } from "react";
import { DatePicker } from "@/components/ui/DatePicker";
import { getBeforeAfterReport } from "@/lib/api/modules/preflight-reports.api";
import { formatDate } from "@/lib/utils/format";
import {
  Button, PanelHeader, QueryFeedback, TableCard, helpClassName, labelClassName, money, numericTdClassName,
  panelClassName, tableHeadRowClassName, tdClassName, thClassName, useBillingQuery,
} from "../billing-ui";
import type { AmountByCurrency, BeforeAfterReport as Report, MetricChange } from "./preflight-reports.types";

function value(metric: MetricChange, v: number | null) {
  if (v === null) return "Too few invoices";
  return metric.unit === "PERCENT" ? `${v.toFixed(1)}%` : `${v.toFixed(1)} d`;
}

function changeText(metric: MetricChange) {
  if (metric.change === null) return "–";
  const sign = metric.change > 0 ? "+" : "";
  return metric.unit === "PERCENT" ? `${sign}${metric.change.toFixed(1)} pts` : `${sign}${metric.change.toFixed(1)} d`;
}

function amounts(list: AmountByCurrency[]) {
  return list.length === 0 ? "–" : list.map((a) => money(a.amount, a.currency)).join(" · ");
}

type Windows = { baselineFrom: string; baselineTo: string; comparisonFrom: string; comparisonTo: string };
const NO_WINDOWS: Windows = { baselineFrom: "", baselineTo: "", comparisonFrom: "", comparisonTo: "" };

/**
 * PTP-6.10: first-pass acceptance, rejections, reductions, write-downs, cycle time and days to cash, before and
 * after. By default Lysp compares the firm's first 90 days of Preflight with the latest 90 days. Recorded figures
 * only; a window with too few invoices shows no value and no change.
 */
export function BeforeAfterReport({ clientProfileUid, platform }: { clientProfileUid?: string; platform?: string }) {
  const [draft, setDraft] = useState<Windows>(NO_WINDOWS);
  const [applied, setApplied] = useState<Windows>(NO_WINDOWS);
  const complete = Boolean(draft.baselineFrom && draft.baselineTo && draft.comparisonFrom && draft.comparisonTo);
  const ordered = !complete || (draft.baselineFrom <= draft.baselineTo && draft.baselineTo < draft.comparisonFrom
    && draft.comparisonFrom <= draft.comparisonTo);

  const load = useCallback((signal: AbortSignal) => getBeforeAfterReport({
    ...(applied.baselineFrom ? applied : {}),
    clientProfileUid: clientProfileUid || undefined,
    platform: platform || undefined,
  }, signal), [applied, clientProfileUid, platform]);
  const query = useBillingQuery(load);
  const report: Report | undefined = query.data;

  return (
    <section aria-label="Before and after" className={`${panelClassName} space-y-5`}>
      <PanelHeader
        eyebrow="Management report"
        title="Before and after"
        description="The same recorded figures for invoices first checked in two periods. By default the firm's first 90 days of Preflight are compared with the latest 90 days. The client and platform filters above apply."
      />
      <div className="flex flex-wrap items-end gap-3">
        {([
          ["baselineFrom", "Baseline from"], ["baselineTo", "Baseline to"],
          ["comparisonFrom", "Comparison from"], ["comparisonTo", "Comparison to"],
        ] as const).map(([key, label]) => (
          <div key={key} className="flex w-full min-w-0 flex-col gap-1.5 sm:w-auto sm:basis-44">
            <span className={`pl-1 ${labelClassName}`}>{label}</span>
            <DatePicker value={draft[key]} onChange={(next) => setDraft((current) => ({ ...current, [key]: next }))} placeholder="Default" />
          </div>
        ))}
        <div className="flex shrink-0 gap-2">
          <Button disabled={!complete || !ordered} onClick={() => setApplied(draft)}>Compare</Button>
          <Button variant="secondary" onClick={() => { setDraft(NO_WINDOWS); setApplied(NO_WINDOWS); }}>Default windows</Button>
        </div>
      </div>
      {!ordered && <p role="alert" className="text-xs font-semibold text-ink">The baseline must end before the comparison starts, and each period must run forwards.</p>}
      {!report ? (
        <QueryFeedback {...query} />
      ) : (
        <div className={`space-y-4 transition-opacity ${query.loading ? "opacity-60" : ""}`} aria-busy={query.loading}>
          {query.error && <QueryFeedback {...query} />}
          <TableCard>
            <table className="w-full min-w-[620px] border-collapse text-left text-sm">
              <thead>
                <tr className={tableHeadRowClassName}>
                  <th scope="col" className={thClassName}>Measure</th>
                  <th scope="col" className={`${thClassName} text-right`}>
                    Baseline
                    <span className="block font-semibold normal-case tracking-normal text-ink/50">{formatDate(report.baselineFrom)} – {formatDate(report.baselineTo)}</span>
                  </th>
                  <th scope="col" className={`${thClassName} text-right`}>
                    Comparison
                    <span className="block font-semibold normal-case tracking-normal text-ink/50">{formatDate(report.comparisonFrom)} – {formatDate(report.comparisonTo)}</span>
                  </th>
                  <th scope="col" className={`${thClassName} text-right`}>Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                <tr>
                  <td className={tdClassName}>Invoices checked</td>
                  <td className={numericTdClassName}>{report.baseline.invoicesChecked.toLocaleString()}</td>
                  <td className={numericTdClassName}>{report.comparison.invoicesChecked.toLocaleString()}</td>
                  <td className={numericTdClassName}>–</td>
                </tr>
                {report.changes.map((metric) => (
                  <tr key={metric.metric}>
                    <td className={tdClassName}>{metric.label}</td>
                    <td className={`${numericTdClassName} ${metric.baseline === null ? "text-ink/50" : "font-semibold text-ink"}`}>{value(metric, metric.baseline)}</td>
                    <td className={`${numericTdClassName} ${metric.comparison === null ? "text-ink/50" : "font-semibold text-ink"}`}>{value(metric, metric.comparison)}</td>
                    <td className={numericTdClassName}>
                      <span className={metric.improved === true ? "rounded-md bg-ink px-2 py-0.5 text-xs font-bold text-on-primary"
                        : metric.improved === false ? "rounded-md border border-ink/30 px-2 py-0.5 text-xs font-bold text-ink" : "text-ink/50"}>
                        {changeText(metric)}
                      </span>
                    </td>
                  </tr>
                ))}
                <tr>
                  <td className={tdClassName}>Client reductions</td>
                  <td className={numericTdClassName}>{amounts(report.baseline.recordedReductions)}</td>
                  <td className={numericTdClassName}>{amounts(report.comparison.recordedReductions)}</td>
                  <td className={numericTdClassName}>–</td>
                </tr>
                <tr>
                  <td className={tdClassName}>Write-downs and write-offs</td>
                  <td className={numericTdClassName}>{amounts(report.baseline.writeDowns)}</td>
                  <td className={numericTdClassName}>{amounts(report.comparison.writeDowns)}</td>
                  <td className={numericTdClassName}>–</td>
                </tr>
              </tbody>
            </table>
          </TableCard>
          <p className={helpClassName}>
            Filled change means the measure moved the right way; outlined means it moved the wrong way. Rates and times need at least {report.minimumSample} invoices in a period. Amounts are per currency and never converted.
          </p>
        </div>
      )}
    </section>
  );
}
