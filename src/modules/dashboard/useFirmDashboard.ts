"use client";

import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";

export type DashboardKpi = {
  id: string;
  label: string;
  value: string;
  /** Absent when there is no comparable prior period — not the same as "no change". */
  delta: string | null;
  positive: boolean | null;
  caption: string;
};

export type TrendPoint = {
  month: string;
  feesWon: number;
  pipeline: number;
  marginPct: number;
  winRate: number;
  /** The month is still running, so this point is not comparable to the rest. */
  partial: boolean;
};

export type StagePoint = { stage: string; count: number; value: number };
export type PracticePoint = { name: string; fees: number; matters: number };

export type LiveMatter = {
  id: string;
  title: string;
  client: string;
  stage: string;
  value: number | null;
  owner: string;
  updated: string;
};

export type DashboardSnapshot = {
  openRequests: number;
  awaitingPartner: number;
  scenariosThisWeek: number;
  approvalsThisWeek: number;
  /** Share of pricing scenarios partners approved without sending back. Not an invoice figure. */
  firstPassAccept: string;
  compsUsed: number;
  /** Share of invoices accepted first time, from the outcome ledger; "--" below the minimum sample. */
  invoiceFirstPass: string;
  invoiceFirstPassNote: string;
  invoiceFirstPassScope?: string | null;
  invoiceFirstPassByCurrency?: { currency: string; decided: number; accepted: number }[];
  /** Backend wording for firstPassAccept (pricing scenarios, not invoices). */
  scenarioFirstPassLabel?: string | null;
};

export type FirmDashboard = {
  firmName: string;
  currency: string;
  kpis: DashboardKpi[];
  trend: TrendPoint[];
  stages: StagePoint[];
  practices: PracticePoint[];
  liveMatters: LiveMatter[];
  snapshot: DashboardSnapshot;
  hasData: boolean;
  /** The viewer may not see firm-wide financials; money panels are omitted, not zeroed. */
  restricted: boolean;
};

/**
 * One request in flight at a time. React's development double-mount (and a re-render that flips `enabled`) used
 * to send /analytics/dashboard twice; callers that arrive while a request is pending share its response. A
 * finished request is forgotten at once, so a reload always asks the server again and the data is never stale.
 */
let inFlight: Promise<FirmDashboard> | null = null;
function requestDashboard(): Promise<FirmDashboard> {
  if (!inFlight) {
    const p = apiClient.get<FirmDashboard>("/api/v1/analytics/dashboard").then((res) => res.data);
    inFlight = p;
    const clear = () => { if (inFlight === p) inFlight = null; };
    p.then(clear, clear);
  }
  return inFlight;
}

/**
 * The firm dashboard, from the API.
 *
 * <p>One request, not six: the panels are different views of the same period, and fetching
 * them separately lets one disagree with the next. It also means a single failure to handle
 * rather than six partial states to reason about.
 *
 * <p>{@code enabled} is false for a viewer who may not see firm metrics; nothing is requested.
 */
export function useFirmDashboard(enabled: boolean) {
  const [data, setData] = useState<FirmDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboard = useCallback(
    () =>
      requestDashboard()
        .then(
          (res) => setData(res),
          (e: unknown) => {
            const status =
              typeof e === "object" && e !== null && "response" in e
                ? (e as { response?: { status?: number } }).response?.status
                : undefined;
            setError(
              status === 403
                ? "Your role does not include access to firm metrics."
                : "Could not load the firm overview."
            );
            setData(null);
          }
        )
        .finally(() => setLoading(false)),
    []
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    await fetchDashboard();
  }, [fetchDashboard]);

  // Roles without firm metrics never ask for them: the server would refuse with a 403.
  useEffect(() => {
    if (enabled) void fetchDashboard();
  }, [enabled, fetchDashboard]);

  return { data, loading: enabled && loading, error, reload: load };
}
