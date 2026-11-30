"use client";

import { useCallback } from "react";
import { Badge } from "@/components/ui/Badge";
import { listPreflightDisparities } from "@/lib/api/modules/outcome-feedback.api";
import {
  EmptyNote, QueryFeedback, TableCard, helpClassName, labelClassName, numericTdClassName, tableHeadRowClassName,
  tdClassName, thClassName, useLazyBillingQuery,
} from "../billing-ui";
import { RecurringBadge, amount, subjectLabel } from "./variance-ui";

/**
 * Stage 6: agreed-rate findings on the latest Preflight revision of each invoice, as a second source beside the
 * PMS-extract queue. Read-only: they become assignable once a PMS extract confirms the same entries.
 */
export function DraftBillDisparities({ clientProfileUid, refreshKey }: { clientProfileUid?: string; refreshKey: number }) {
  const load = useCallback((signal: AbortSignal) => listPreflightDisparities(clientProfileUid || undefined, signal), [clientProfileUid]);
  const query = useLazyBillingQuery(true, load, refreshKey);
  const data = query.data;

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className={labelClassName}>Second source · Preflight draft bill</p>
        <Badge variant="neutral" className="whitespace-nowrap">Not confirmed in PMS</Badge>
      </div>
      {!data ? <QueryFeedback loading={query.loading} error={query.error} reload={query.reload} /> : data.items.length === 0 ? (
        <EmptyNote>No open agreed-rate findings on latest draft-bill revisions{data.deduplicatedAgainstPms > 0 ? ` (${data.deduplicatedAgainstPms} already in the discrepancy queue)` : ""}.</EmptyNote>
      ) : (
        <TableCard>
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead>
              <tr className={tableHeadRowClassName}>
                <th className={thClassName}>Draft-bill disparity</th>
                <th className={thClassName}>Kind</th>
                <th className={`${thClassName} text-right`}>Lines</th>
                <th className={`${thClassName} text-right`}>Billed / agreed</th>
                <th className={`${thClassName} text-right`}>Variance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.items.map((item) => (
                <tr key={item.key}>
                  <td className={tdClassName}>
                    <span className="font-semibold text-ink">{item.matterReference ?? "No matter reference"}</span>
                    <span className="block text-xs text-ink/55">{subjectLabel(item.subjectType, item.subject)} · {item.currency}</span>
                    <span className="block text-xs text-ink/55 tabular-nums">{item.invoiceReferences.slice(0, 3).join(", ")}{item.invoiceReferences.length > 3 ? ` +${item.invoiceReferences.length - 3}` : ""}</span>
                    {item.recurring && <span className="mt-1.5 block"><RecurringBadge /></span>}
                  </td>
                  <td className={tdClassName}><Badge variant={item.kind === "OVER" ? "error" : "warning"}>{item.kind === "OVER" ? "Above agreed" : "Below agreed"}</Badge></td>
                  <td className={numericTdClassName}>{item.lineCount}<span className="block text-xs text-ink/50">{item.invoiceCount} inv.</span></td>
                  <td className={numericTdClassName}>{amount(item.billedRate, item.currency)}<span className="block text-xs text-ink/50">{amount(item.agreedRate, item.currency)}</span></td>
                  <td className={numericTdClassName}>{amount(item.varianceAmount, item.currency, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      )}
      {data && <p className={helpClassName}>{data.note}{data.deduplicatedAgainstPms > 0 ? ` ${data.deduplicatedAgainstPms} line(s) hidden because they are already in the discrepancy queue.` : ""}</p>}
    </div>
  );
}
