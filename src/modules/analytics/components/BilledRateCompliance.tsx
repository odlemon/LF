"use client";

import { useCallback } from "react";
import { useBillingQuery } from "@/modules/commercial-billing/billing-ui";
import { apiClient } from "@/lib/api/client";
import { formatNumber, formatPct } from "@/modules/analytics/utils/format";
import type { PeriodParams } from "@/modules/analytics/types";

interface CurrencyCompliance {
  currency: string;
  linesWithAgreedRate: number;
  linesAtAgreedRate: number;
  compliancePercent: number | null;
  linesWithoutAgreedRate: number;
  billedAmount: number;
  overBilledAmount: number;
  underBilledAmount: number;
}

interface ComplianceResponse {
  source: string;
  clients: number;
  currencies: CurrencyCompliance[];
}

function money(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
  } catch {
    return `${currency} ${formatNumber(Math.round(value))}`;
  }
}

/** REQ-104: rate compliance measured from billed lines (PMS billed-rate extracts), per currency. */
export function BilledRateCompliance({ period }: { period: PeriodParams }) {
  const load = useCallback(
    async (signal: AbortSignal) =>
      (await apiClient.get<ComplianceResponse>("/api/v1/ratebook/rate-variance/compliance", {
        params: { from: period.from, to: period.to },
        signal,
      })).data,
    [period.from, period.to],
  );
  const { data, error, loading } = useBillingQuery(load);

  return (
    <section aria-labelledby="billed-compliance-title" className="rounded-[2rem] border border-border/70 bg-surface p-6">
      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/60">Measured · billed lines</p>
      <h2 id="billed-compliance-title" className="mt-1 text-lg font-bold tracking-tight text-ink">Billed rate compliance</h2>
      <p className="mt-1 text-sm text-ink/60">
        Billed lines from the rate extracts compared with the agreed Ratebook rate on the service date.
      </p>
      {loading && !data ? (
        <div className="mt-4 h-24 animate-pulse rounded-[2rem] bg-field" />
      ) : error ? (
        <p role="alert" className="mt-4 text-sm text-ink">{error}</p>
      ) : !data || data.currencies.length === 0 ? (
        <p className="mt-4 text-sm text-ink/60">No billed lines in this period. Upload a billed-rate extract under Commercial billing to measure compliance.</p>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {data.currencies.map((row) => (
            <div key={row.currency} className="min-w-0 rounded-[2rem] border border-border p-5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-xs font-bold uppercase tracking-wider text-ink/60">{row.currency}</span>
                <span className="text-2xl font-bold tabular-nums text-ink">{formatPct(row.compliancePercent)}</span>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                <dt className="text-ink/60">At agreed rate</dt>
                <dd className="text-right font-semibold tabular-nums text-ink">{formatNumber(row.linesAtAgreedRate)} / {formatNumber(row.linesWithAgreedRate)}</dd>
                <dt className="text-ink/60">No agreed rate</dt>
                <dd className="text-right font-semibold tabular-nums text-ink">{formatNumber(row.linesWithoutAgreedRate)}</dd>
                <dt className="text-ink/60">Billed above agreed</dt>
                <dd className="text-right font-semibold tabular-nums text-ink">{money(row.overBilledAmount, row.currency)}</dd>
                <dt className="text-ink/60">Billed below agreed</dt>
                <dd className="text-right font-semibold tabular-nums text-ink">{money(row.underBilledAmount, row.currency)}</dd>
              </dl>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
