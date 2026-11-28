"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Tabs } from "@/components/ui/Tabs";
import { reissueRequest } from "@/lib/api/modules/preflight.api";
import { ActionError, Button, PanelHeader, Uid, panelClassName, useBillingAction, useBillingClients } from "./billing-ui";
import { PersonName } from "./PersonName";
import type { AssignedReview, NeedsReissue } from "./preflight.types";
import { formatDate } from "@/lib/utils/format";

type QueueTab = "assigned" | "reissue";

function kindLabel(kind: string | null | undefined) {
  return kind === "EXCEPTION" ? "Exception" : "Guideline review";
}

/**
 * The partner request queue. "Assigned to me" lists only requests that are valid on the latest revision
 * (carried requests included); "Needs reissue" lists the signed-in requester's stale requests (R35).
 */
export function RequestQueue({ assigned, needsReissue, clients, canReview, canWrite, onOpenCheck, onReissued }: {
  assigned: AssignedReview[];
  needsReissue: NeedsReissue[];
  clients: ReturnType<typeof useBillingClients>;
  canReview: boolean;
  canWrite: boolean;
  onOpenCheck: (uid: string) => void;
  onReissued: () => void;
}) {
  const action = useBillingAction();
  const [busyUid, setBusyUid] = useState<string>();
  const showAssigned = canReview;
  const showReissue = canWrite;
  const [chosenTab, setChosenTab] = useState<QueueTab>();
  const tab: QueueTab = chosenTab ?? (showAssigned && (assigned.length > 0 || needsReissue.length === 0) ? "assigned" : "reissue");
  const tabs = [
    ...(showAssigned ? [{ id: "assigned" as const, label: "Assigned to me", count: assigned.length }] : []),
    ...(showReissue ? [{ id: "reissue" as const, label: "Needs reissue", count: needsReissue.length }] : []),
  ];
  if (assigned.length === 0 && needsReissue.length === 0) return null;

  function clientName(uid: string) {
    return clients.find((client) => client.uid === uid)?.name ?? <Uid>{uid}</Uid>;
  }

  function reissue(item: NeedsReissue) {
    setBusyUid(item.request.requestUid);
    void action.run(async () => {
      try {
        const result = await reissueRequest(item.request.checkUid, item.request.requestUid);
        onReissued();
        onOpenCheck(result.check.uid);
      } finally {
        setBusyUid(undefined);
      }
    });
  }

  return (
    <section aria-label="Partner requests" className={`${panelClassName} space-y-4`}>
      <PanelHeader
        title="Partner requests"
        description="Review and exception requests on the latest invoice revision. A corrected revision carries unchanged requests forward; changed ones go stale and must be reissued."
      />
      {tabs.length > 1 && <Tabs tabs={tabs} activeId={tab} onChange={setChosenTab} />}
      <ActionError message={action.error} />

      {tab === "assigned" && (assigned.length === 0
        ? <p className="text-sm text-ink/60">Nothing is assigned to you.</p>
        : <ul className="divide-y divide-border rounded-2xl border border-border">
          {assigned.map((review) => (
            <li key={review.requestUid} className="flex flex-col gap-3 px-4 py-3 transition-colors hover:bg-field/50 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 text-sm">
                <div className="mb-1 flex flex-wrap gap-1.5">
                  <Badge>{kindLabel(review.kind)}</Badge>
                  {review.carriedFromRevision != null && <Badge variant="info">Carried from rev {review.carriedFromRevision}</Badge>}
                  {review.reissuedFromRevision != null && <Badge variant="info">Reissued from rev {review.reissuedFromRevision}</Badge>}
                </div>
                <p className="wrap-anywhere font-bold text-ink">{review.invoiceReference} · revision {review.revision} <span className="font-semibold text-ink/60">· {clientName(review.clientProfileUid)}</span></p>
                <p className="mt-0.5 text-xs text-ink/60">Requested by <PersonName uid={review.requestedBy} /> · {formatDate(review.requestedAt)}</p>
                <p className="mt-1 truncate text-ink/75" title={review.reason}>{review.reason}</p>
              </div>
              <Button variant="secondary" className="shrink-0 self-start sm:self-center" onClick={() => onOpenCheck(review.checkUid)}>Open</Button>
            </li>
          ))}
        </ul>)}

      {tab === "reissue" && (needsReissue.length === 0
        ? <p className="text-sm text-ink/60">None of your requests need reissuing.</p>
        : <ul className="divide-y divide-border rounded-2xl border border-border">
          {needsReissue.map((item) => (
            <li key={item.request.requestUid} className="flex flex-col gap-3 px-4 py-3 transition-colors hover:bg-field/50 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 text-sm">
                <div className="mb-1 flex flex-wrap gap-1.5">
                  <Badge>{kindLabel(item.request.kind)}</Badge>
                  <Badge variant="warning" title={item.request.invalidationMessage ?? undefined}>Stale — finding changed in rev {item.request.invalidatedInRevision}</Badge>
                </div>
                <p className="wrap-anywhere font-bold text-ink">{item.invoiceReference} · requested on revision {item.request.revision}, latest is {item.latestRevision} <span className="font-semibold text-ink/60">· {clientName(item.clientProfileUid)}</span></p>
                {item.request.invalidationMessage && <p className="mt-0.5 text-xs text-ink/60">{item.request.invalidationMessage}</p>}
                <p className="mt-0.5 text-xs text-ink/60">Was assigned to <PersonName uid={item.request.reviewerUid} /> · invalidated when <PersonName uid={item.request.invalidatedBy} /> uploaded revision {item.request.invalidatedInRevision}</p>
                <p className="mt-1 truncate text-ink/75" title={item.request.reason}>{item.request.reason}</p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2 self-start sm:self-center">
                <Button disabled={action.busy} onClick={() => reissue(item)}>{busyUid === item.request.requestUid ? "Reissuing…" : "Reissue"}</Button>
                <Button variant="secondary" onClick={() => onOpenCheck(item.latestCheckUid)}>Open</Button>
              </div>
            </li>
          ))}
        </ul>)}
    </section>
  );
}
