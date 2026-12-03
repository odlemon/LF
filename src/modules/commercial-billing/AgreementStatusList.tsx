"use client";

import Link from "next/link";
import { useCallback } from "react";
import { listAgreementsFor } from "@/lib/api/modules/ratebook.api";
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
  EXPIRED: "Past its end date.",
  WITHDRAWN: "Withdrawn; never enforced.",
};

/**
 * The Ratebook agreements of one negotiation or one client, with version and status. Reads the agreements
 * themselves, so it follows the rates team's confirmation without anyone copying a status across.
 */
export function AgreementStatusList({ negotiationUid, clientProfileUid, emptyText }: {
  negotiationUid?: string;
  clientProfileUid?: string;
  emptyText: string;
}) {
  const canRead = usePermission(PERMISSIONS.RATEBOOK_READ);
  const load = useCallback(
    (signal: AbortSignal) => canRead ? listAgreementsFor({ negotiationUid, clientProfileUid }, signal) : Promise.resolve([]),
    [canRead, negotiationUid, clientProfileUid],
  );
  const query = useBillingQuery(load);
  if (!canRead) return null;
  const agreements = query.data ?? [];
  return (
    <div className="space-y-3">
      <QueryFeedback {...query} />
      {!query.loading && !query.error && agreements.length === 0 && <EmptyNote>{emptyText}</EmptyNote>}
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
