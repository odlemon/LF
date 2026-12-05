"use client";

import { useEffect, useState } from "react";
import { PortalAtmosphere, PortalPageHeader } from "@/modules/client-portal/PortalChrome";
import { getBillingQuality } from "@/lib/api/modules/clientApprovals.api";
import type { BillingQuality } from "@/lib/api/modules/clientApprovals.api";

const card = "min-w-0 rounded-[2rem] border border-border/70 bg-surface p-5 sm:p-6";

function pct(n: number, d: number) {
  return d === 0 ? "—" : `${Math.round((n / d) * 100)}%`;
}

export default function PortalBillingQualityPage() {
  const [data, setData] = useState<BillingQuality>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    getBillingQuality().then(setData, () => setError("Billing quality could not be loaded."));
  }, []);

  return (
    <PortalAtmosphere>
      <div className="mx-auto w-full min-w-0 max-w-5xl space-y-6 px-4 py-6 sm:px-8 sm:py-8">
        <PortalPageHeader eyebrow="Billing quality" title="Checked before it reaches you"
          description="Figures from your firm's Preflight records for the last 12 months. Counts are shown, not a blanket claim." />
        {error && <p className="text-sm text-red-600">{error}</p>}
        {!data && !error && <div className="h-40 animate-pulse rounded-[2rem] bg-field" />}
        {data && (
          <>
            <section className={card}>
              <p className="break-words text-base leading-relaxed text-ink">{data.statement}</p>
            </section>
            {/* With no submitted bills the statement says so; empty 0-of-0 cards would only add noise. */}
            {data.submittedInvoices > 0 && <section className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                { label: "Checked before submission", value: `${data.checkedBeforeSubmission} of ${data.submittedInvoices}`, sub: pct(data.checkedBeforeSubmission, data.submittedInvoices) },
                { label: "Passed without exception", value: String(data.passedFirstTime), sub: `${data.resolvedByPartnerException} resolved by a partner` },
                { label: "Accepted on first pass", value: pct(data.acceptedFirstPass, data.respondedInvoices), sub: `${data.acceptedFirstPass} of ${data.respondedInvoices} bills you responded to` },
              ].map((k) => (
                <article key={k.label} className="min-w-0 rounded-[2rem] border border-border/70 bg-surface p-4">
                  <p className="text-[10px] font-bold uppercase leading-tight tracking-[0.11em] text-ink/60">{k.label}</p>
                  <p className="mt-2 text-xl font-semibold tracking-tight text-ink tabular-nums sm:text-2xl">{k.value}</p>
                  <p className="mt-1 text-[10px] leading-snug text-ink/60 tabular-nums">{k.sub}</p>
                </article>
              ))}
            </section>}
            {data.submittedInvoices > 0 && data.currencyNote && <p className="text-xs leading-relaxed text-ink/70">{data.currencyNote}</p>}
            {data.submittedInvoices > 0 && <p className="text-xs tabular-nums text-ink/55">
              Period {data.from} to {data.to}. With few bills, these figures can move a lot.
            </p>}
          </>
        )}
      </div>
    </PortalAtmosphere>
  );
}
