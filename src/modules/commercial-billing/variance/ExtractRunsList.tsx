"use client";

import { useCallback } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { listExtractRuns } from "@/lib/api/modules/rate-variance.api";
import { PersonName } from "../PersonName";
import {
  QueryFeedback, TableCard, numericTdClassName, tableHeadRowClassName, tdClassName, thClassName, useLazyBillingQuery,
} from "../billing-ui";
import { dateTime } from "./variance-ui";

export function ExtractRunsList({ clientProfileUid, refreshKey }: { clientProfileUid: string; refreshKey: number }) {
  const load = useCallback((signal: AbortSignal) => listExtractRuns(clientProfileUid || undefined, signal), [clientProfileUid]);
  const query = useLazyBillingQuery(true, load, refreshKey);

  if (!query.data) return <QueryFeedback loading={query.loading} error={query.error} reload={query.reload} />;
  if (query.data.length === 0) {
    return <EmptyState title="No extracts yet" description="Uploaded PMS extracts appear here with how many lines matched the agreed rate." />;
  }

  return (
    <TableCard>
      <table className="w-full min-w-[40rem] text-left text-sm">
        <thead>
          <tr className={tableHeadRowClassName}>
            <th className={thClassName}>File</th>
            <th className={thClassName}>Uploaded</th>
            <th className={`${thClassName} text-right`}>Lines</th>
            <th className={`${thClassName} text-right`}>Match</th>
            <th className={`${thClassName} text-right`}>Discrepancies</th>
            <th className={thClassName}>Currency</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {query.data.map((run) => (
            <tr key={run.uid}>
              <td className={tdClassName}>
                <span className="block max-w-[16rem] truncate font-semibold text-ink" title={run.fileName ?? undefined}>{run.fileName ?? "Extract"}</span>
                <span className="block font-mono text-[11px] text-ink/45" title={run.fileDigest}>{run.fileDigest.slice(0, 12)} · {run.parserVersion}</span>
              </td>
              <td className={`${tdClassName} whitespace-nowrap`}><PersonName uid={run.uploadedBy} /><span className="block text-xs text-ink/55">{dateTime(run.uploadedAt)}</span></td>
              <td className={numericTdClassName}>{run.lineCount}</td>
              <td className={numericTdClassName}>{run.kindCounts.MATCH ?? 0}</td>
              <td className={numericTdClassName}>{run.discrepancyCount}</td>
              <td className={`${tdClassName} whitespace-nowrap`}>{run.currencies.join(", ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableCard>
  );
}
