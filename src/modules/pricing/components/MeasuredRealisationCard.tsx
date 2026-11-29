"use client";

import { useEffect, useState } from "react";
import { getMeasuredRealisation, type MeasuredRealisation } from "@/lib/api/modules/front-door.api";

function amount(value: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
  } catch {
    return `${currency} ${Math.round(value).toLocaleString()}`;
  }
}

/**
 * PTP-1.11 "next price informed": the client's measured realisation from billed and paid history, shown where the
 * scenario is priced. The same figures are given to the pricing agent. Measured, never projected; per currency.
 * Hidden when the viewer cannot read it.
 */
export function MeasuredRealisationCard({ requestUid }: { requestUid: string }) {
  const [data, setData] = useState<MeasuredRealisation | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getMeasuredRealisation(requestUid, controller.signal)
      .then(setData)
      .catch(() => {
        if (!controller.signal.aborted) setData(null);
      });
    return () => controller.abort();
  }, [requestUid]);

  if (!data) return null;

  return (
    <section aria-label="Measured realisation" className="rounded-2xl border border-border bg-field p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">Measured realisation</p>
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">Measured, not projected</p>
      </div>
      {data.byCurrency.length === 0 ? (
        <p className="mt-2 text-xs leading-5 text-ink/70">
          No billed history for this client in Preflight yet, so pricing is not informed by measured realisation.
        </p>
      ) : (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {data.byCurrency.map((row) => (
            <li key={row.currency} className="min-w-0 rounded-xl border border-ink/10 bg-surface p-3">
              <p className="text-2xl font-bold tabular-nums tracking-tight text-ink">
                {row.realisation === null ? "Not enough data" : `${(row.realisation * 100).toFixed(1)}%`}
              </p>
              <p className="mt-1 text-xs text-ink/60">
                {row.currency} · {row.reconciledInvoices} of {row.invoices} bills reconciled
              </p>
              <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                <dt className="text-ink/60">Billed</dt>
                <dd className="text-right font-semibold tabular-nums text-ink">{amount(row.billed, row.currency)}</dd>
                <dt className="text-ink/60">Reductions</dt>
                <dd className="text-right font-semibold tabular-nums text-ink">{amount(row.reductions, row.currency)}</dd>
                <dt className="text-ink/60">First pass</dt>
                <dd className="text-right font-semibold tabular-nums text-ink">
                  {row.firstPassAcceptancePct === null ? "–" : `${row.firstPassAcceptancePct}%`}
                </dd>
                <dt className="text-ink/60">Days to cash</dt>
                <dd className="text-right font-semibold tabular-nums text-ink">
                  {row.medianDaysToCash === null ? "–" : row.medianDaysToCash}
                </dd>
              </dl>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[11px] leading-5 text-ink/60">{data.basis}</p>
    </section>
  );
}
