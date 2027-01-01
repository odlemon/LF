"use client";

import { useCallback, useState } from "react";
import { ConfidenceTooltip } from "@/components/ui/ConfidenceTooltip";
import { DatePicker } from "@/components/ui/DatePicker";
import { Input } from "@/components/ui/Input";
import { getRateVarianceMeasures } from "@/lib/api/modules/rate-variance.api";
import {
  EmptyNote, PanelHeader, QueryFeedback, helpClassName, humanLabel, insetClassName, labelClassName, panelClassName,
  useLazyBillingQuery,
} from "../billing-ui";
import type { Confidence, CurrencyMeasures, ExclusionReason, MeasuresQuery, VolumeTierProgress } from "./rate-variance.types";
import { amount, percent } from "./variance-ui";
import { TIER_SPEND_DEFINITION, TIER_SPEND_LABEL } from "@/modules/volume-discount/tier-copy";

const EXCLUSION_LABELS: Record<ExclusionReason, string> = {
  UNVERIFIED: "Ledger not reconciled",
  NO_LEDGER_RECORD: "Not in Preflight",
  MISSING_EXTRACT: "No extract lines",
  CURRENCY_MISMATCH: "Currency differs",
  MIXED_CURRENCY: "Mixed currency",
  AMBIGUOUS_RATES: "Lines without one agreed rate",
};

function Figure({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="min-w-0">
      <dt className={labelClassName}>{label}</dt>
      <dd className="mt-1 truncate text-base font-bold tabular-nums text-ink" title={value}>{value}</dd>
      {hint && <dd className="mt-0.5 text-[11px] leading-4 text-ink/50">{hint}</dd>}
    </div>
  );
}

export function MeasuresCard({ clientProfileUid, refreshKey }: { clientProfileUid: string; refreshKey: number }) {
  const [filters, setFilters] = useState<Omit<MeasuresQuery, "clientProfileUid">>({ matterReference: "", from: "", to: "" });
  const load = useCallback(
    (signal: AbortSignal) => getRateVarianceMeasures({ ...filters, clientProfileUid }, signal),
    [filters, clientProfileUid],
  );
  const query = useLazyBillingQuery(true, load, refreshKey);
  const invalidWindow = !!filters.from && !!filters.to && filters.to < filters.from;

  return (
    <section aria-label="Realization measures" className={`${panelClassName} space-y-5`}>
      <PanelHeader
        as="h3"
        eyebrow="Measures"
        title="Billed, agreed and realized"
        description="Each currency stands alone. Confidence uses latest check receipt dates in UTC; extract amounts use service dates. Realization requires a reconciled ledger and matching extract."
      />
      <p className={helpClassName}>The date window scopes billed-rate amounts by service date and shared confidence by latest check receipt date in UTC.</p>
      <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-3">
        <Input aria-label="Matter reference" placeholder="All matters" value={filters.matterReference ?? ""}
          onChange={(event) => setFilters((previous) => ({ ...previous, matterReference: event.target.value }))} />
        <DatePicker value={filters.from} placeholder="From UTC date" onChange={(from) => setFilters((previous) => ({ ...previous, from }))} />
        <DatePicker value={filters.to} placeholder="To UTC date" onChange={(to) => setFilters((previous) => ({ ...previous, to }))} />
      </div>
      {invalidWindow ? <p className={helpClassName}>The end date is before the start date.</p>
        : !query.data ? <QueryFeedback loading={query.loading} error={query.error} reload={query.reload} />
          : query.data.currencies.length === 0 ? <EmptyNote>No billed-rate lines or ledger invoices in this scope yet.</EmptyNote>
            : (
              <div className="min-w-0 space-y-4">
                {query.data.currencies.map((measures) => <CurrencyBlock key={measures.currency} measures={measures} />)}
              </div>
            )}
      {query.data && <VolumeTiers tiers={query.data.volumeTiers} />}
    </section>
  );
}

function CurrencyBlock({ measures }: { measures: CurrencyMeasures }) {
  const c = measures.currency;
  const confidence = measures.confidence;
  return (
    <article className={`${insetClassName} min-w-0 space-y-4`} aria-label={`${c} measures`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold tracking-wide text-ink">{c}</h4>
        <ConfidenceTooltip level={confidence.level} explanation={confidence.confidenceExplanation} />
      </div>
      <dl className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4">
        <Figure label="Billed" value={amount(measures.billed, c)} />
        <Figure label="Agreed equivalent" value={amount(measures.agreedEquivalent, c)} hint={`On ${amount(measures.billedWithAgreedRate, c)} billed with one agreed rate`} />
        <Figure label="Variance" value={amount(measures.variance, c, true)} hint={`Over ${amount(measures.overBilled, c)} · under ${amount(measures.underBilled, c)}`} />
        <Figure label="Realization" value={percent(measures.realization)} hint="Paid net / ledger billed" />
        <Figure label="Paid net" value={amount(measures.paidNet, c)} />
        <Figure label="Reductions" value={amount(measures.reductions, c)} hint={Object.entries(measures.reductionsByKind).filter(([, value]) => value > 0).map(([kind, value]) => `${humanLabel(kind)} ${amount(value, c)}`).join(" · ") || undefined} />
        <Figure label="Write-offs" value={amount(measures.writeOffs, c)} />
        <Figure label="Ledger billed" value={amount(measures.ledgerBilled, c)} hint="Reconciled invoices only" />
      </dl>
      <ConfidenceBlock confidence={confidence} />
    </article>
  );
}

function ConfidenceBlock({ confidence }: { confidence: Confidence }) {
  const counts = Object.entries(confidence.exclusionCounts) as [ExclusionReason, number][];
  return (
    <div className="min-w-0 space-y-2 border-t border-border pt-4">
      <p className="text-xs leading-5 text-ink/70">
        <span className="font-bold tabular-nums text-ink">{confidence.invoicesIncluded}</span> matched invoices of <span className="tabular-nums">{confidence.invoicesInScope}</span> combined extract and ledger references included in realization ·{" "}
        <span className="font-bold tabular-nums text-ink">{confidence.linesWithAgreedRate}</span> of <span className="tabular-nums">{confidence.linesTotal}</span> lines with one agreed rate
      </p>
      {counts.length > 0 && (
        <details className="group min-w-0">
          <summary className="cursor-pointer text-xs font-semibold text-ink/70 hover:text-ink">
            Excluded: {counts.map(([reason, count]) => `${EXCLUSION_LABELS[reason]} (${count})`).join(", ")}
          </summary>
          <ul className="mt-2 space-y-1.5">
            {confidence.excluded.map((item) => (
              <li key={`${item.invoiceReference}-${item.reason}`} className="text-xs leading-5 text-ink/65 wrap-anywhere">
                <span className="font-semibold text-ink">{item.invoiceReference}</span> · {EXCLUSION_LABELS[item.reason]}: {item.detail}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function VolumeTiers({ tiers }: { tiers: VolumeTierProgress[] }) {
  return (
    <div className="min-w-0 space-y-3 border-t border-border pt-5">
      <h4 className="text-sm font-bold text-ink">Volume discount tier</h4>
      <p className={helpClassName}>{TIER_SPEND_DEFINITION}</p>
      {tiers.length === 0 ? <p className={helpClassName}>No active volume discount programme for this client today.</p> : tiers.map((tier) => {
        if (tier.withheldNote) {
          return <p key={tier.programUid} className={helpClassName}>{tier.currency} · {tier.withheldNote}</p>;
        }
        const progress = Math.max(0, Math.min(100, tier.progressToNextPercent ?? 0));
        return (
          <div key={tier.programUid} className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
              <span className="font-semibold text-ink">{tier.currentTierName ?? "No tier reached"}{tier.nextTierName ? ` → ${tier.nextTierName}` : ""}</span>
              <span className="tabular-nums text-ink/70">{TIER_SPEND_LABEL} {amount(tier.cumulativeSpend, tier.currency)}{tier.nextThreshold != null ? ` of ${amount(tier.nextThreshold, tier.currency)}` : ""}</span>
            </div>
            {tier.periodStart && tier.periodEnd && <p className={helpClassName}>{tier.currency} · {tier.periodStart} to {tier.periodEnd}</p>}
            <div role="img" aria-label={`${progress}% of the way to the next tier`} className="h-1.5 w-full overflow-hidden rounded-full bg-hover">
              <div className="h-full rounded-full bg-ink" style={{ width: `${progress}%` }} />
            </div>
            {tier.remainingToNext != null && <p className={helpClassName}><span className="tabular-nums">{amount(tier.remainingToNext, tier.currency)}</span> to the next tier.</p>}
          </div>
        );
      })}
    </div>
  );
}
