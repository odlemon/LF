"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { dataRoomApi } from "@/lib/api/modules/dataroom.api";
import { Alert } from "@/components/ui/Alert";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { Select } from "@/components/ui/Select";
import { formatDateTime } from "@/lib/utils/format";
import { humanLabel } from "@/modules/commercial-billing/billing-ui";
import type { ClioIdentityReviewItem, ClioSyncCounts, ClioSyncRun } from "../types";

type Props = { connectorUid: string; refreshKey: number };

const RESOURCE_LABELS: Record<string, string> = {
  USER: "People",
  CONTACT: "Client contacts",
  MATTER: "Matters",
  ACTIVITY: "Time entries",
  BILL: "Bills",
  PAYMENT: "Payments",
};

const RUN_VARIANTS: Record<string, BadgeVariant> = {
  SUCCEEDED: "success",
  PARTIAL: "warning",
  FAILED: "error",
  RUNNING: "info",
  QUEUED: "neutral",
  CANCELED: "neutral",
};

const COUNT_COLUMNS: { key: keyof ClioSyncCounts; label: string }[] = [
  { key: "fetched", label: "Read" },
  { key: "created", label: "New" },
  { key: "updated", label: "Changed" },
  { key: "deleted", label: "Deleted in Clio" },
];

function resourceLabel(resource: string) {
  return RESOURCE_LABELS[resource] ?? humanLabel(resource);
}

export function ClioSyncHistory({ connectorUid, refreshKey }: Props) {
  const [runs, setRuns] = useState<ClioSyncRun[] | null>(null);
  const [review, setReview] = useState<ClioIdentityReviewItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [expandedRun, setExpandedRun] = useState<string | null>(null);
  const [resourceFilter, setResourceFilter] = useState("ALL");
  const [confirming, setConfirming] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [history, items] = await Promise.all([
        dataRoomApi.listClioSyncRuns(connectorUid),
        dataRoomApi.listClioIdentityReview(connectorUid),
      ]);
      setRuns(history);
      setReview(items);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [connectorUid]);

  useEffect(() => {
    // Fetch on mount and whenever a sync on this connector finishes.
    queueMicrotask(() => void load());
  }, [load, refreshKey]);

  async function confirmDeletions(runUid: string) {
    setConfirming(runUid);
    setConfirmError(null);
    try {
      await dataRoomApi.confirmClioHeldDeletions(connectorUid, runUid);
      await load();
    } catch {
      setConfirmError("Could not confirm these deletions. Only the latest held run can be confirmed; sync again to refresh.");
    } finally {
      setConfirming(null);
    }
  }

  const filteredReview = useMemo(
    () => (review ?? []).filter((item) => resourceFilter === "ALL" || item.resourceType === resourceFilter),
    [review, resourceFilter]
  );
  const reviewResources = useMemo(
    () => Array.from(new Set((review ?? []).map((item) => item.resourceType))),
    [review]
  );

  if (failed) {
    return <div className="mt-4"><Alert variant="error" message="Could not load the Clio sync history. Try again shortly." /></div>;
  }
  if (!runs || !review) {
    return <div aria-busy="true" className="mt-4"><span className="sr-only">Loading sync history…</span><div className="h-16 animate-pulse rounded-2xl bg-field" /></div>;
  }

  return <div className="mt-4 flex flex-col gap-4">
    <section aria-label="Sync history" className="rounded-[2rem] border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-ink">Sync history</h4>
        <Button variant="secondary" className="h-9" onClick={() => void load()}>Refresh</Button>
      </div>
      {confirmError && <div className="mt-3"><Alert variant="error" message={confirmError} /></div>}
      {runs.length === 0
        ? <p className="mt-3 text-xs text-ink/60">No syncs have run yet.</p>
        : <ol className="mt-3 flex flex-col gap-2">{runs.map((run, index) => {
          const expanded = expandedRun === run.uid;
          return <li key={run.uid} className="rounded-2xl border border-border/70 bg-field/30 p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <Badge variant={RUN_VARIANTS[run.status] ?? "neutral"}>{humanLabel(run.status)}</Badge>
                <span className="text-xs text-ink/70">{formatDateTime(run.startedAt)}</span>
                {run.finishedAt && <span className="text-xs text-ink/50">Finished {formatDateTime(run.finishedAt)}</span>}
              </div>
              <Button variant="secondary" className="h-9" aria-haspopup="dialog" onClick={() => setExpandedRun(run.uid)}>
                Details
              </Button>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
              {COUNT_COLUMNS.map((column) => <div key={column.key}>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink/50">{column.label}</dt>
                <dd className="text-sm font-bold tabular-nums text-ink">{run.totals[column.key].toLocaleString()}</dd>
              </div>)}
            </dl>
            {(run.totals.unmatched > 0 || run.totals.ambiguous > 0) && <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
              <span className="tabular-nums">{run.totals.unmatched}</span> unmatched and <span className="tabular-nums">{run.totals.ambiguous}</span> ambiguous identities need review.
            </p>}
            {run.held && <div className="mt-3 rounded-[2rem] border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-800/40 dark:bg-amber-950/20">
              <p className="text-xs font-semibold text-ink">
                Held deletions: <span className="tabular-nums">{run.held.deletions.toLocaleString()}</span> of <span className="tabular-nums">{run.held.activeRecords.toLocaleString()}</span> {resourceLabel(run.held.resource).toLowerCase()}
              </p>
              {run.held.appliedByRunUid
                ? <p className="mt-1 text-xs text-ink/60">Confirmed and applied by a later sync.</p>
                : run.held.confirmedAt
                  ? <p className="mt-1 text-xs text-ink/60">Confirmed {formatDateTime(run.held.confirmedAt)}{run.held.confirmedBy ? ` by ${run.held.confirmedBy}` : ""}. Run Sync now to apply them as soft deletes.</p>
                  : <div className="mt-2 flex flex-wrap items-center gap-2">
                    <p className="min-w-0 flex-1 text-xs text-ink/60">Clio stopped returning these records. If they were really deleted in Clio, confirm, then sync again. If access changed, reconnect Clio instead.</p>
                    {index === 0 && <Button className="h-9" disabled={confirming !== null} onClick={() => void confirmDeletions(run.uid)}>
                      {confirming === run.uid ? "Confirming…" : "Confirm deletions"}
                    </Button>}
                  </div>}
            </div>}
            {run.errorMessage && <p className="mt-2 break-words text-xs text-red-700 dark:text-red-300">
              {run.errorClass ? `${humanLabel(run.errorClass)}: ` : ""}{run.errorMessage}
            </p>}
            <Drawer
              isOpen={expanded}
              onClose={() => setExpandedRun(null)}
              title="Clio sync details"
              description={`${humanLabel(run.status)} · started ${formatDateTime(run.startedAt)}`}
              size="lg"
            >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[30rem] text-left text-xs">
                <caption className="sr-only">Records per Clio resource</caption>
                <thead className="text-ink/50">
                  <tr>
                    <th scope="col" className="py-1.5 pr-3 font-semibold">Resource</th>
                    {COUNT_COLUMNS.map((column) => <th key={column.key} scope="col" className="py-1.5 pr-3 text-right font-semibold">{column.label}</th>)}
                    <th scope="col" className="py-1.5 pr-3 text-right font-semibold">Unmatched</th>
                    <th scope="col" className="py-1.5 text-right font-semibold">Ambiguous</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(run.resources).map(([resource, counts]) => <tr key={resource} className="border-t border-border/60">
                    <th scope="row" className="py-1.5 pr-3 font-semibold text-ink">{resourceLabel(resource)}</th>
                    {COUNT_COLUMNS.map((column) => <td key={column.key} className="py-1.5 pr-3 text-right tabular-nums">{counts[column.key].toLocaleString()}</td>)}
                    <td className="py-1.5 pr-3 text-right tabular-nums">{counts.unmatched.toLocaleString()}</td>
                    <td className="py-1.5 text-right tabular-nums">{counts.ambiguous.toLocaleString()}</td>
                  </tr>)}
                </tbody>
              </table>
              <p className="mt-2 text-[11px] text-ink/50">
                <span className="tabular-nums">{run.pagesFetched}</span> pages read · <span className="tabular-nums">{run.httpRetries}</span> retries
              </p>
            </div>
            </Drawer>
          </li>;
        })}</ol>}
    </section>

    <section aria-label="Identities needing review" className="rounded-[2rem] border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h4 className="text-sm font-bold text-ink">Needs review</h4>
          <p className="mt-1 text-xs text-ink/60">Clio records Lysp could not link to exactly one record. They are kept as imported and never matched by guesswork.</p>
        </div>
        {review.length > 0 && <div className="w-full sm:w-56">
          <Select
            id={`clio-review-filter-${connectorUid}`}
            ariaLabel="Filter by record type"
            options={[{ value: "ALL", label: "All record types" }, ...reviewResources.map((resource) => ({ value: resource, label: resourceLabel(resource) }))]}
            value={resourceFilter}
            onChange={setResourceFilter}
          />
        </div>}
      </div>
      {review.length === 0
        ? <p className="mt-3 text-xs text-ink/60">Nothing needs review.</p>
        : <ul className="mt-3 flex flex-col gap-2">{filteredReview.map((item) => <li key={item.uid} className="rounded-2xl border border-border/70 bg-field/30 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={item.identityStatus === "AMBIGUOUS" ? "warning" : "error"}>{humanLabel(item.identityStatus)}</Badge>
            <span className="text-xs font-semibold text-ink">{resourceLabel(item.resourceType)}</span>
            <span className="text-xs tabular-nums text-ink/50">Clio id {item.externalId}</span>
          </div>
          {item.label && <p className="mt-1.5 break-words text-sm text-ink">{item.label}</p>}
          {item.detail && <p className="mt-1 break-words text-xs text-ink/60">{item.detail}</p>}
        </li>)}</ul>}
    </section>
  </div>;
}
