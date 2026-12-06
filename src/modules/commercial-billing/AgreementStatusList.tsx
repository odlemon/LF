"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { listAgreementsFor, listEngagementsAwaitingImport } from "@/lib/api/modules/ratebook.api";
import { usePermission } from "@/hooks/usePermission";
import { PERMISSIONS } from "@/lib/utils/permissions";
import { formatDate as fmtDate } from "@/lib/utils/format";
import { EmptyNote, QueryFeedback, StatusBadge, linkClassName, useBillingQuery } from "./billing-ui";
import { agreementStatusLabel, matterLabel } from "./RatebookPanel";

/** What each status means for the people reading it, in the firm's words. */
const STATUS_NOTE: Record<string, string> = {
  PROPOSED: "Created from the acknowledgement; some terms are still missing.",
  AGREED: "Agreed. Waiting for the rates team to load the rates into the PMS and confirm them live.",
  ACTIVE: "Live. Billing is checked against these rates.",
  SUPERSEDED: "Replaced by a newer version; it still governs work dated before the newer version starts.",
  EXPIRED: "Past its end date.",
  WITHDRAWN: "Withdrawn; never enforced.",
};

/**
 * The Ratebook agreements of one negotiation or one client, with version and status. Reads the agreements
 * themselves, so it follows the rates team's confirmation without anyone copying a status across.
 */
export function AgreementStatusList({ negotiationUid, clientProfileUid, emptyText, autoRefresh = true, onAgreements }: {
  /** Reports the agreements currently shown (for the page to adapt its wording). */
  onAgreements?: (agreements: { status: string }[]) => void;
  negotiationUid?: string;
  clientProfileUid?: string;
  emptyText: string;
  /** Keep the list current while an agreement waits for the rates team (focus, tab visibility, ~30 s poll). */
  autoRefresh?: boolean;
}) {
  const canRead = usePermission(PERMISSIONS.RATEBOOK_READ);
  const canSeeQueue = usePermission(PERMISSIONS.RATEBOOK_WRITE);
  const load = useCallback(
    (signal: AbortSignal) => canRead ? listAgreementsFor({ negotiationUid, clientProfileUid }, signal) : Promise.resolve([]),
    [canRead, negotiationUid, clientProfileUid],
  );
  const query = useBillingQuery(load);
  // Silent refreshes land here so the list never flashes a loading state while the page is open.
  const [fresh, setFresh] = useState<{ load: typeof load; data: Awaited<ReturnType<typeof listAgreementsFor>> }>();
  const [queued, setQueued] = useState<{ message?: string | null } | null>(null);
  const freshData = fresh?.load === load ? fresh.data : undefined;
  const agreements = useMemo(() => freshData ?? query.data ?? [], [freshData, query.data]);
  useEffect(() => { onAgreements?.(agreements); }, [agreements, onAgreements]);
  const waiting = (agreements.length === 0 && !!negotiationUid) || agreements.some((a) => a.status === "AGREED");
  const pollable = canRead && autoRefresh && waiting && !query.loading;

  useEffect(() => {
    if (!pollable) return;
    let stopped = false;
    let inFlight = false;
    const controller = new AbortController();
    const refresh = async () => {
      if (stopped || inFlight || document.visibilityState === "hidden") return;
      inFlight = true;
      try {
        const data = await listAgreementsFor({ negotiationUid, clientProfileUid }, controller.signal);
        if (!stopped) setFresh({ load, data });
        if (!stopped && negotiationUid && canSeeQueue && data.length === 0) {
          const awaiting = await listEngagementsAwaitingImport(controller.signal);
          if (!stopped) setQueued(awaiting.find((item) => item.negotiationUid === negotiationUid) ?? null);
        } else if (!stopped) {
          setQueued(null);
        }
      } catch {
        // A failed background refresh keeps what is on screen; the next tick tries again.
      } finally {
        inFlight = false;
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 30_000);
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [pollable, load, negotiationUid, clientProfileUid, canSeeQueue]);

  if (!canRead) return null;
  return (
    <div className="space-y-3">
      <QueryFeedback {...query} />
      {!query.loading && !query.error && agreements.length === 0 && (
        <EmptyNote>
          {queued
            ? <>{queued.message || "Waiting for the rates team to import the agreement."} <Link href="/commercial-billing?view=ratebook" className={linkClassName}>Open the import queue</Link></>
            : emptyText}
          {negotiationUid && !queued && (
            <> <button type="button" className={linkClassName} onClick={query.reload}>Refresh</button></>
          )}
        </EmptyNote>
      )}
      {agreements.length > 0 && agreements.every((a) => a.status === "WITHDRAWN") && (
        <EmptyNote>Agreement withdrawn: the rates team can re-create it at the agreed rates (Commercial Billing &gt; Ratebook &gt; Acknowledged, not yet imported).</EmptyNote>
      )}
      {agreements.length > 0 && (
        <ul className="divide-y divide-border rounded-2xl border border-border">
          {agreements.map((agreement) => (
            <li key={agreement.agreementUid} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{matterLabel(agreement)} · v{agreement.version}</p>
                <p className="mt-0.5 text-xs text-ink/60">
                  {STATUS_NOTE[agreement.status] ?? ""}
                  {agreement.effectiveFrom ? ` From ${fmtDate(agreement.effectiveFrom)}.` : ""}
                </p>
                {agreement.status === "PROPOSED" && !!agreement.missingForAgreement?.length && (
                  <p className="mt-0.5 text-xs font-semibold text-ink">Before it can be agreed: {agreement.missingForAgreement.join(", ")}</p>
                )}
                {agreement.status === "PROPOSED" && !!agreement.missingRateLevels?.length && (
                  <p className="mt-0.5 text-xs font-semibold text-ink">
                    Needs completing: {agreement.missingRateLevels.join(", ")} {agreement.missingRateLevels.length === 1 ? "has" : "have"} no rate
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={agreement.status} label={agreementStatusLabel(agreement.status)} />
                <Link href={`/commercial-billing?view=ratebook&agreement=${encodeURIComponent(agreement.agreementUid)}`} className={linkClassName}>
                  Open
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
