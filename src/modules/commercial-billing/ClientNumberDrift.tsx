"use client";

import { useCallback, useEffect, useState } from "react";
import { getClientCoverage } from "@/lib/api/modules/client-coverage.api";
import { localToday } from "@/lib/utils/format";
import { useBillingQuery } from "./billing-ui";

/**
 * The agreement keeps the client number it was saved with. When the client's record now carries a different PMS
 * number, say so on the agreement and say what to do, so the two screens never disagree silently.
 */
export function ClientNumberDrift({ clientProfileUid, savedNumber, status }: { clientProfileUid: string; savedNumber: string; status: string }) {
  const load = useCallback((signal: AbortSignal) => {
    const today = localToday();
    return getClientCoverage(clientProfileUid, today, signal).then((record) => {
      const own = (record.externalIdentifiers ?? []).filter((item) => !item.supersededAt && item.systemNamespace === "PMS" && item.identifierType === "CLIENT"
        && item.effectiveFrom <= today && (!item.effectiveTo || item.effectiveTo >= today))
        .sort((a, b) => Number(a.clientProfileUid !== clientProfileUid) - Number(b.clientProfileUid !== clientProfileUid) || b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
      return own?.identifierValue ?? null;
    });
  }, [clientProfileUid]);
  const query = useBillingQuery(load);
  const current = query.data;
  if (!current || current.trim() === savedNumber.trim() || status === "WITHDRAWN" || status === "EXPIRED") return null;
  const action = status === "PROPOSED"
    ? "A draft takes the number that applies on its start date when it is agreed."
    : "The agreement stays with this client; the saved number is the one that applied on its start date. To carry the new number, amend the agreement from the date it starts applying.";
  return <span role="status" className="mt-1 block rounded-xl border border-amber-300 bg-amber-50 p-2 text-xs font-semibold text-amber-900">
    The client record now carries the number {current}. This version holds {savedNumber}. {action}
  </span>;
}

/** The PMS client number on a client's record today: a string, "" when none is recorded, undefined until known. */
export function useRecordedClientNumber(clientProfileUid: string | undefined): string | undefined {
  const [found, setFound] = useState<{ uid: string; number: string }>();
  useEffect(() => {
    if (!clientProfileUid) return;
    const controller = new AbortController();
    const today = localToday();
    getClientCoverage(clientProfileUid, today, controller.signal).then((record) => {
      const own = (record.externalIdentifiers ?? []).filter((item) => !item.supersededAt && item.systemNamespace === "PMS" && item.identifierType === "CLIENT"
        && item.effectiveFrom <= today && (!item.effectiveTo || item.effectiveTo >= today))
        .sort((a, b) => Number(a.clientProfileUid !== clientProfileUid) - Number(b.clientProfileUid !== clientProfileUid) || b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
      setFound({ uid: clientProfileUid, number: own?.identifierValue ?? "" });
    }).catch(() => undefined);
    return () => controller.abort();
  }, [clientProfileUid]);
  return found && found.uid === clientProfileUid ? found.number : undefined;
}
