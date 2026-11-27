"use client";

import { useCallback, useState } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/Select";
import { listDiscrepancies } from "@/lib/api/modules/rate-variance.api";
import { PersonName } from "../PersonName";
import { DraftBillDisparities } from "./DraftBillDisparities";
import {
  QueryFeedback, TableCard, focusRingClassName, numericTdClassName, tableHeadRowClassName, tdClassName, thClassName, useLazyBillingQuery,
} from "../billing-ui";
import type { DiscrepancyKind, ItemStatus, QueueQuery } from "./rate-variance.types";
import {
  DISCREPANCY_KINDS, ItemStatusBadge, KIND_LABELS, KindBadge, RecurringBadge, STATUS_LABELS, amount, hours, subjectLabel,
} from "./variance-ui";

const STATUS_OPTIONS = [{ value: "", label: "Any status" }, ...(Object.keys(STATUS_LABELS) as ItemStatus[]).map((status) => ({ value: status, label: STATUS_LABELS[status] }))];
const KIND_OPTIONS = [{ value: "", label: "Any kind" }, ...DISCREPANCY_KINDS.map((kind) => ({ value: kind, label: KIND_LABELS[kind] }))];
const RECURRING_OPTIONS = [{ value: "", label: "Recurring or not" }, { value: "true", label: "Recurring only" }, { value: "false", label: "One-off only" }];

export function DiscrepancyQueue({ clientProfileUid, refreshKey, onOpen }: {
  clientProfileUid: string;
  refreshKey: number;
  onOpen: (itemUid: string) => void;
}) {
  const [filters, setFilters] = useState<Omit<QueueQuery, "clientProfileUid">>({ status: "OPEN", kind: "", recurring: "" });
  const load = useCallback(
    (signal: AbortSignal) => listDiscrepancies({ ...filters, clientProfileUid }, signal),
    [filters, clientProfileUid],
  );
  // refreshKey re-runs the query after an upload or a resolution.
  const query = useLazyBillingQuery(true, load, refreshKey);
  const items = query.data ?? [];

  return (
    <div className="min-w-0 space-y-4">
      <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-3">
        <Select ariaLabel="Status" options={STATUS_OPTIONS} value={filters.status ?? ""} onChange={(status) => setFilters((previous) => ({ ...previous, status: status as ItemStatus | "" }))} />
        <Select ariaLabel="Kind" options={KIND_OPTIONS} value={filters.kind ?? ""} onChange={(kind) => setFilters((previous) => ({ ...previous, kind: kind as DiscrepancyKind | "" }))} />
        <Select ariaLabel="Recurring" options={RECURRING_OPTIONS} value={filters.recurring ?? ""} onChange={(recurring) => setFilters((previous) => ({ ...previous, recurring: recurring as QueueQuery["recurring"] }))} />
      </div>

      {!query.data ? <QueryFeedback loading={query.loading} error={query.error} reload={query.reload} /> : items.length === 0 ? (
        <EmptyState title="Nothing in the queue" description="No discrepancies match these filters. Upload a PMS extract to check billed rates against Ratebook." />
      ) : (
        <TableCard>
          <table className="w-full min-w-[46rem] text-left text-sm">
            <thead>
              <tr className={tableHeadRowClassName}>
                <th className={thClassName}>Discrepancy</th>
                <th className={thClassName}>Kind</th>
                <th className={`${thClassName} text-right`}>Lines</th>
                <th className={`${thClassName} text-right`}>Hours</th>
                <th className={`${thClassName} text-right`}>Variance</th>
                <th className={thClassName}>Status</th>
                <th className={thClassName}>Assignee</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((item) => (
                <tr key={item.uid} className="cursor-pointer transition-colors hover:bg-hover/60" onClick={() => onOpen(item.uid)}>
                  <td className={tdClassName}>
                    <button type="button" onClick={(event) => { event.stopPropagation(); onOpen(item.uid); }} className={`rounded-sm text-left font-semibold text-ink hover:underline ${focusRingClassName}`}>
                      {item.matterReference}
                    </button>
                    <span className="block text-xs text-ink/55">{subjectLabel(item.subjectType, item.subject)} · {item.currency}</span>
                    {item.recurring && <span className="mt-1.5 block"><RecurringBadge /></span>}
                  </td>
                  <td className={tdClassName}><KindBadge kind={item.kind} /></td>
                  <td className={numericTdClassName}>{item.lineCount}<span className="block text-xs text-ink/50">{item.invoiceCount} inv.</span></td>
                  <td className={numericTdClassName}>{hours(item.hours)}</td>
                  <td className={numericTdClassName}>{amount(item.varianceAmount, item.currency, true)}</td>
                  <td className={tdClassName}><ItemStatusBadge status={item.status} /></td>
                  <td className={`${tdClassName} whitespace-nowrap`}><PersonName uid={item.assigneeUid} fallback="Unassigned" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      )}
      <DraftBillDisparities clientProfileUid={clientProfileUid} refreshKey={refreshKey} />
    </div>
  );
}
