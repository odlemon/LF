"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Skeleton } from "@/components/ui/Skeleton";
import { CheckboxCard } from "@/components/ui/CheckboxCard";
import { usePermission } from "@/hooks/usePermission";
import {
  getClientRateAccess,
  getRoutingSetting,
  saveClientRateAccess,
  type ClientRateAccess,
  type RoutingSetting,
} from "@/lib/api/modules/billing-controls.api";

/**
 * Who sees this client's rates: the strategic and G30 flags the firm's routing rule reads. Setting a flag here is
 * what makes a lookup of this client follow the routing rule; the sentence below is generated from that rule.
 */
export function ClientRateAccessCard({ clientProfileUid }: { clientProfileUid: string }) {
  const canEdit = usePermission("RATEBOOK_FULL_VIEW");
  const [access, setAccess] = useState<ClientRateAccess | null>(null);
  const [routing, setRouting] = useState<RoutingSetting | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getClientRateAccess(clientProfileUid, controller.signal).then(setAccess).catch(() => !controller.signal.aborted && setFailed(true));
    getRoutingSetting(controller.signal).then(setRouting).catch(() => undefined);
    return () => controller.abort();
  }, [clientProfileUid]);

  if (failed) return null;

  const save = async (next: { strategic: boolean; g30: boolean }) => {
    if (!access) return;
    setBusy(true);
    try {
      const relationship = access.actingPartners.find((p) => p.relationshipPartner)?.userUid ?? null;
      setAccess(await saveClientRateAccess(clientProfileUid, {
        ...next,
        actingPartnerUserUids: access.actingPartners.map((p) => p.userUid),
        relationshipPartnerUserUid: relationship,
      }));
      toast.success("Rate access updated.");
    } catch {
      toast.error("The rate access flags could not be saved.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-surface rounded-[2rem] border border-border/60 shadow-sm p-6">
      <h2 className="text-sm font-bold text-ink mb-4 pb-2 border-b border-border">Who sees this client&apos;s rates</h2>
      {!access ? (
        <div className="flex flex-col gap-2" aria-label="Loading rate access"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/2" /></div>
      ) : (
        <div className="flex flex-col gap-3 text-sm text-ink">
          <p className="text-xs text-ink/60">These two boxes decide who sees this client&apos;s rates. They are separate from the client&apos;s tier label above; changing the tier does not change who sees the rates.</p>
          <div className="flex flex-wrap gap-3">
            <CheckboxCard label={routing?.strategicLabel || "First routing group"} description={routing ? (routing.routeStrategic ? `Rates are handled by ${routing.teamName}` : "Not routed by the firm setting") : "Routing settings unavailable"} checked={access.strategic} disabled={!routing || !canEdit || busy} onChange={(checked) => save({ strategic: checked, g30: access.g30 })} />
            <CheckboxCard label={routing?.groupLabel || "Second routing group"} description={routing ? (routing.routeG30 ? `Rates are handled by ${routing.teamName}` : "Not routed by the firm setting") : "Routing settings unavailable"} checked={access.g30} disabled={!routing || !canEdit || busy} onChange={(checked) => save({ strategic: access.strategic, g30: checked })} />
          </div>
          <p className="text-xs leading-5 text-ink/60">
            {routing?.sentence ?? ""} When a flagged client is routed, people without rate access who look it up are sent to a pricing request.
            {access.actingPartners.length > 0 && ` Partners acting for the client (${access.actingPartners.map((p) => p.name ?? "a partner").join(", ")}) see its rates.`}
          </p>
          {!canEdit && <p className="text-xs text-ink/50">Only pricing and administrators can change these flags.</p>}
        </div>
      )}
    </div>
  );
}
