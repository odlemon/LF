"use client";

import Link from "next/link";
import { StatusBadge, Uid, linkClassName } from "./billing-ui";
import { OWNER_ROLE_LABELS, ownerRoleOf } from "./check-catalogue.types";
import { repeatedLinesLabel } from "./groupFindings";
import type { Finding } from "./preflight.types";
import { usePermission } from "@/hooks/usePermission";
import { PERMISSIONS } from "@/lib/utils/permissions";

/** One coverage note that applies to several invoice lines, shown once with the lines it covers. */
export function RepeatedFindingRow({ findings, canReadRatebook }: { findings: Finding[]; canReadRatebook: boolean }) {
  const finding = findings[0];
  const lyspTeam = usePermission(PERMISSIONS.USAGE_CROSS_FIRM_READ);
  return (
    <li className="min-w-0 space-y-3 rounded-2xl border border-border bg-surface p-4 text-sm transition-colors hover:border-ink/20">
      <div className="flex flex-col items-start gap-2 sm:flex-row sm:gap-3">
        <StatusBadge status={finding.severity} className="shrink-0 sm:mt-0.5" />
        <div className="min-w-0 space-y-1 wrap-anywhere">
          <p><strong className="font-bold text-ink">{finding.message}</strong></p>
          <p className="text-xs text-ink/60">{repeatedLinesLabel(findings)} · Owner {OWNER_ROLE_LABELS[ownerRoleOf(finding.owner)]}{finding.checkSource ? ` · Source ${finding.checkSource}` : ""}</p>
          <p className="text-ink/80"><span className="font-semibold text-ink">Next action:</span> {finding.suggestedAction}</p>
        </div>
      </div>
      {finding.agreement && <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-border pt-3 text-xs text-ink/75">
        {canReadRatebook
          ? <Link href={{ pathname: "/commercial-billing", query: { view: "ratebook", agreement: finding.agreement.uid } }} className={linkClassName}>Open Ratebook agreement v{finding.agreement.version}</Link>
          : <span>Ratebook agreement v{finding.agreement.version}{lyspTeam && <> · <Uid>{finding.agreement.uid}</Uid></>}</span>}
      </div>}
    </li>
  );
}
