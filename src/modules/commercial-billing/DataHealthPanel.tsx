"use client";

import { useCallback, useId, useState } from "react";
import { HiChevronRight } from "react-icons/hi";
import { Badge } from "@/components/ui/Badge";
import { getDataHealth } from "@/lib/api/modules/preflight.api";
import {
  EmptyNote, QueryFeedback, TableCard, Uid, coverageGapLabel, focusRingClassName, helpClassName, humanLabel, labelClassName,
  panelClassName, sectionTitleClassName, tableHeadRowClassName, tdClassName, thClassName, useBillingClients, useLazyBillingQuery,
} from "./billing-ui";

/** How many of the firm's invoices were fully checked, and what is stopping the rest. Loaded when first expanded. */
export function DataHealthPanel({ clients, refreshKey }: {
  clients: ReturnType<typeof useBillingClients>;
  /** Bump to refetch (e.g. after a check, a batch or a partner ruling). */
  refreshKey: number;
}) {
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  const fetcher = useCallback((signal: AbortSignal) => getDataHealth(undefined, signal), []);
  const query = useLazyBillingQuery(opened, fetcher, refreshKey);
  const id = useId();
  const health = query.data;
  const percent = health && health.invoices > 0 ? Math.round((health.fullyChecked / health.invoices) * 100) : 0;
  const gapLabels = new Map(health?.gaps.map((gap) => [gap.code, gap.label]));

  return (
    <section aria-label="Data health" className={panelClassName}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className={sectionTitleClassName}>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => { setOpen(!open); if (!open) setOpened(true); }}
            className={`flex cursor-pointer items-center gap-2.5 rounded-lg py-1 pr-2 text-left hover:text-ink/70 ${focusRingClassName}`}
          >
            <HiChevronRight aria-hidden="true" className={`h-4 w-4 shrink-0 text-ink/50 transition-transform duration-200 ${open ? "rotate-90" : ""}`} />
            Data health
          </button>
        </h2>
        {health && health.invoices > 0 && <span className="text-xs tabular-nums text-ink/60">{health.fullyChecked.toLocaleString()} of {health.invoices.toLocaleString()} fully checked</span>}
      </div>

      <div id={id} hidden={!open} className="mt-4 space-y-5">
        {opened && <QueryFeedback {...query} />}
        {health && <>
          <div className="space-y-2">
            <p className="text-base font-bold text-ink"><span className="tabular-nums">{health.fullyChecked.toLocaleString()} of {health.invoices.toLocaleString()}</span> invoices fully checked</p>
            <div role="progressbar" aria-label="Invoices fully checked" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={`${health.fullyChecked} of ${health.invoices} invoices`} className="h-1.5 w-full overflow-hidden rounded-full bg-hover">
              <div className="h-full rounded-full bg-ink" style={{ width: `${percent}%` }} />
            </div>
            <p className={helpClassName}>An invoice with a gap here was not fully checked. It is never reported as passed.</p>
          </div>

          {health.invoices === 0 && health.notCheckedFiles.length === 0 && <EmptyNote>No invoices have been checked yet.</EmptyNote>}
          {health.invoices > 0 && health.incomplete === 0 && health.notCheckedFiles.length === 0 && <EmptyNote>Every invoice is fully checked. Nothing needs attention.</EmptyNote>}

          {health.gaps.length > 0 && (
            <div className="space-y-2">
              <h3 className={labelClassName}>What is stopping full checks</h3>
              <TableCard>
                <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                  <thead>
                    <tr className={tableHeadRowClassName}><th scope="col" className={thClassName}>Gap</th><th scope="col" className={thClassName}>Owner</th><th scope="col" className={`${thClassName} text-right`}>Invoices affected</th></tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {health.gaps.map((gap) => (
                      <tr key={gap.code}>
                        <td className={`${tdClassName} font-semibold text-ink`}>{gap.label}</td>
                        <td className={`${tdClassName} text-ink/70`}>{humanLabel(gap.owner)}</td>
                        <td className={`${tdClassName} text-right font-semibold tabular-nums`}>{gap.invoices.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableCard>
              <p className={helpClassName}>An invoice with two gaps is counted under both.</p>
            </div>
          )}

          {health.clients.length > 0 && (
            <div className="space-y-2">
              <h3 className={labelClassName}>Clients with the most incomplete checks</h3>
              <TableCard>
                <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                  <thead>
                    <tr className={tableHeadRowClassName}><th scope="col" className={thClassName}>Client</th><th scope="col" className={`${thClassName} text-right`}>Invoices</th><th scope="col" className={`${thClassName} text-right`}>Incomplete</th><th scope="col" className={thClassName}>Top gaps</th></tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {health.clients.map((client) => (
                      <tr key={client.clientProfileUid}>
                        <td className={`${tdClassName} font-semibold text-ink`}>{clients.find((entry) => entry.uid === client.clientProfileUid)?.name ?? client.clientName ?? <Uid>{client.clientProfileUid}</Uid>}</td>
                        <td className={`${tdClassName} text-right tabular-nums text-ink/80`}>{client.invoices.toLocaleString()}</td>
                        <td className={`${tdClassName} text-right font-semibold tabular-nums`}>{client.incomplete.toLocaleString()}</td>
                        <td className={tdClassName}><div className="flex flex-wrap gap-1.5">{client.topGaps.map((code) => <Badge key={code}>{gapLabels.get(code) ?? coverageGapLabel(code)}</Badge>)}</div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableCard>
            </div>
          )}

          {health.notCheckedFiles.length > 0 && (
            <div className="space-y-2">
              <h3 className={labelClassName}>Files not checked in the last {health.notCheckedWindowDays} days</h3>
              <TableCard>
                <table className="w-full min-w-[420px] border-collapse text-left text-sm">
                  <thead>
                    <tr className={tableHeadRowClassName}><th scope="col" className={thClassName}>Reason</th><th scope="col" className={`${thClassName} text-right`}>Files</th></tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {health.notCheckedFiles.map((reason) => (
                      <tr key={reason.reasonCode}>
                        <td className={`${tdClassName} font-semibold text-ink`}>{reason.label || humanLabel(reason.reasonCode)}</td>
                        <td className={`${tdClassName} text-right font-semibold tabular-nums`}>{reason.files.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableCard>
            </div>
          )}
        </>}
      </div>
    </section>
  );
}
