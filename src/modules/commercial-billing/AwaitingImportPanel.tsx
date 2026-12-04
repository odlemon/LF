"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { importAgreement, listEngagementsAwaitingImport } from "@/lib/api/modules/ratebook.api";
import { formatDateTime } from "@/lib/utils/format";
import {
  ActionError,
  Button,
  EmptyNote,
  PanelHeader,
  QueryFeedback,
  TableCard,
  linkClassName,
  panelClassName,
  tableHeadRowClassName,
  tdClassName,
  thClassName,
  useBillingAction,
  useBillingClients,
  useBillingQuery,
} from "./billing-ui";
import type { RatebookAgreement } from "./ratebook.types";

/**
 * Acknowledged engagement packs that have no Ratebook agreement yet. Without this queue the import was only
 * reachable from each pack page, so billing had no way to see what was waiting.
 */
export function AwaitingImportPanel({ clients, onImported, refreshKey = 0 }: {
  clients: ReturnType<typeof useBillingClients>;
  onImported: (agreement: RatebookAgreement) => void;
  /** Changes whenever an agreement changes (a withdrawn import puts its pack back in the queue). */
  refreshKey?: number;
}) {
  const queue = useBillingQuery(listEngagementsAwaitingImport);
  const reloadQueue = queue.reload;
  useEffect(() => {
    if (refreshKey > 0) reloadQueue();
  }, [refreshKey, reloadQueue]);
  const action = useBillingAction();
  const [importing, setImporting] = useState<string>();
  const items = queue.data ?? [];

  function importOne(negotiationUid: string) {
    setImporting(negotiationUid);
    void action.run(async () => {
      try {
        const agreement = await importAgreement(negotiationUid);
        queue.reload();
        onImported(agreement);
      } finally {
        setImporting(undefined);
      }
    });
  }

  return (
    <section className={`${panelClassName} space-y-4`} aria-labelledby="awaiting-import-title">
      <PanelHeader
        eyebrow="Engagements"
        title={<span id="awaiting-import-title">Acknowledged, not yet imported</span>}
        description="Engagement packs the client has acknowledged whose agreement could not be created automatically. Each stays here until it is brought in."
      />
      <QueryFeedback {...queue} />
      <ActionError message={action.error} />
      {!queue.loading && !queue.error && items.length === 0 && <EmptyNote>Every acknowledged engagement has been imported.</EmptyNote>}
      {items.length > 0 && (
        <TableCard>
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className={tableHeadRowClassName}>
                <th scope="col" className={thClassName}>Client and matter</th>
                <th scope="col" className={thClassName}>Currency</th>
                <th scope="col" className={thClassName}>Acknowledged</th>
                <th scope="col" className={thClassName}><span className="sr-only">Action</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((item) => {
                const client = clients.find((candidate) => candidate.uid === item.clientProfileUid)?.name ?? item.clientProfileUid;
                return (
                  <tr key={item.engagementPackUid}>
                    <td className={tdClassName}>
                      <span className="block font-semibold text-ink">{client}</span>
                      <Link href={`/negotiations/${encodeURIComponent(item.negotiationUid)}/engagement-pack`} className={`${linkClassName} text-xs`}>
                        {item.matterTitle || "Engagement pack"}
                      </Link>
                      {(item.message || item.reason) && (
                        <p className="mt-1 text-xs text-ink/70" role="note">
                          {item.message}
                          {item.reason && item.reason !== item.message ? `${item.message ? " " : ""}${item.reason}` : ""}
                          {item.nextAttemptAt && item.attempts ? ` (attempt ${item.attempts}${item.maxAttempts ? ` of ${item.maxAttempts}` : ""}, will retry at ${formatDateTime(item.nextAttemptAt)})` : ""}
                        </p>
                      )}
                    </td>
                    <td className={`${tdClassName} text-ink/80`}>{item.currency}</td>
                    <td className={`${tdClassName} tabular-nums text-ink/80`}>{formatDateTime(item.acknowledgedAt)}</td>
                    <td className={`${tdClassName} text-right`}>
                      <Button
                        variant="secondary"
                        loading={importing === item.negotiationUid}
                        disabled={action.busy}
                        onClick={() => importOne(item.negotiationUid)}
                      >
                        Import into Ratebook
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableCard>
      )}
    </section>
  );
}
