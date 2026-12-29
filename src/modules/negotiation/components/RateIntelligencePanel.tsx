"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import type { RateLevelDraft } from "@/modules/negotiation/types";
import { formatDate } from "@/lib/utils/format";
import type {
  AgreedRateSource,
  NegotiationRateIntelligence,
  RateLevelIntelligence,
} from "@/modules/analytics/types";
import { routedPricingRequestLink } from "@/modules/commercial-billing/clientRateRequestLink";

interface Props {
  intelligence: NegotiationRateIntelligence | null;
  isLoading: boolean;
  /** The rates currently on screen, so the comparison is against what the partner is about to send. */
  drafts: RateLevelDraft[];
  currency: string;
  /** True when the negotiation's own agreement is already shown on the page, so the "no agreement" note would mislead. */
  ownAgreementShown?: boolean;
}

function money(value: number | null | undefined, currency: string): string {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: currency || "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

/** Agreed rates are shown with cents so $962.50 never reads as $963. */
function moneyExact(value: number | null | undefined, currency: string): string {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: currency || "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function sourceOf(level: RateLevelIntelligence): AgreedRateSource | null {
  const nested = level.clientAgreedSource;
  const source: AgreedRateSource = {
    agreementReference: nested?.agreementReference ?? level.clientAgreedAgreementReference ?? null,
    matterReference: nested?.matterReference ?? level.clientAgreedMatterReference ?? null,
    matterTitle: nested?.matterTitle ?? null,
    status: nested?.status ?? level.clientAgreedStatus ?? null,
    effectiveFrom: nested?.effectiveFrom ?? level.clientAgreedEffectiveFrom ?? null,
  };
  return source.matterTitle || source.agreementReference || source.matterReference ? source : null;
}

function sourceText(source: AgreedRateSource): string {
  const ref = source.matterTitle || source.matterReference || source.agreementReference || "";
  const status = source.status
    ? source.status.toLowerCase().replace(/_/g, " ").replace(/^active$/, "live")
    : "";
  const date = source.effectiveFrom ? formatDate(source.effectiveFrom) : "";
  const detail = [status, date ? `effective ${date}` : ""].filter(Boolean).join(", ");
  return detail ? `${ref} (${detail})` : ref;
}

/** Percentage difference of the draft rate against a reference, or null when either is missing. */
function delta(draft: number | undefined, reference: number | null): number | null {
  if (draft === undefined || draft <= 0 || reference === null || reference <= 0) return null;
  return ((draft - reference) / reference) * 100;
}

function DeltaChip({ value }: { value: number | null }) {
  if (value === null) return <span className="text-ink/60">—</span>;
  const rounded = Math.round(value * 10) / 10;
  if (Math.abs(rounded) < 0.05) {
    return <span className="text-ink/60 tabular-nums">on</span>;
  }
  // Above a reference is not automatically good or bad, so this stays neutral in tone:
  // it reports direction and size, and lets the partner judge.
  const tone = rounded > 0 ? "text-emerald-700 bg-emerald-50" : "text-amber-700 bg-amber-50";
  return (
    <span className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${tone}`}>
      {rounded > 0 ? "+" : ""}
      {rounded}%
    </span>
  );
}

/**
 * Rate intelligence beside the rate editor.
 *
 * <p>The firm already computed recommendations and holds every rate a client has agreed, but
 * that lived on separate analytics pages nobody opens mid-negotiation. This puts it next to
 * the field being edited, compared against the draft rather than against the sent offer.
 */
export function RateIntelligencePanel({ intelligence, isLoading, drafts, currency, ownAgreementShown }: Props) {
  const pricingRequestUrl = intelligence
    ? routedPricingRequestLink(intelligence.ratesHidden === true, intelligence.pricingRequestUrl, intelligence.clientProfileUid)
    : null;
  const draftByCode = useMemo(() => {
    const map = new Map<string, number>();
    drafts.forEach((d) => {
      if (d.feeEarnerLevelCode) map.set(d.feeEarnerLevelCode, d.hourlyRate);
    });
    return map;
  }, [drafts]);

  if (isLoading) {
    return (
      <div className="rounded-[1.25rem] border border-border bg-surface p-5">
        <div className="h-4 w-40 animate-pulse rounded bg-field" />
        <div className="mt-4 h-32 animate-pulse rounded-xl bg-field/60" />
      </div>
    );
  }

  if (intelligence?.ratesHidden) {
    return (
      <div className="rounded-[1.25rem] border border-border bg-surface p-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/60">Rate intelligence</p>
        <p className="mt-3 text-sm text-ink/60">Rates for this client are handled by Pricing.</p>
        {pricingRequestUrl && <Link className="mt-2 inline-flex text-xs font-semibold text-brand underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand" href={pricingRequestUrl}>Open a prefilled pricing request</Link>}
      </div>
    );
  }

  if (!intelligence) return null;
  if (intelligence.levels.length === 0) {
    return pricingRequestUrl ? (
      <div className="rounded-[1.25rem] border border-border bg-surface p-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/60">Rate intelligence</p>
        <p className="mt-3 text-sm text-ink/60">Rates for this client are handled by Pricing.</p>
        <Link className="mt-2 inline-flex text-xs font-semibold text-brand underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand" href={pricingRequestUrl}>
          Open a prefilled pricing request
        </Link>
      </div>
    ) : null;
  }

  // One most relevant agreement feeds the column; show it once under the header, and per level only when it differs.
  const headerSource =
    intelligence.levels.map(sourceOf).find((s): s is AgreedRateSource => s !== null) ?? null;

  const hasAnyReference = intelligence.ratesHidden || intelligence.levels.some(
    (l) =>
      l.recommendedRate !== null ||
      l.marketMedian !== null ||
      l.clientAgreedAvgRate !== null ||
      l.practiceAgreedAvgRate !== null
  );
  if (!hasAnyReference) {
    return (
      <div className="rounded-[1.25rem] border border-border bg-surface p-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/60">
          Rate intelligence
        </p>
        <p className="mt-3 text-sm text-ink/60">
          Nothing to compare against yet. Once this firm has settled matters and benchmark data,
          card, recommended and historically-agreed rates appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-[1.25rem] border border-border bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/60">
          Rate intelligence
        </p>
        <p className="text-xs text-ink/60">
          {ownAgreementShown && /no live or agreed agreement/i.test(intelligence.note)
            ? "This matter's own agreement is shown above. This column lists the client's other matters."
            : intelligence.note}
        </p>
      </div>
      {pricingRequestUrl && (
        <Link
          className="mt-2 inline-flex text-xs font-semibold text-brand hover:underline"
          href={pricingRequestUrl}
        >
          Open a prefilled pricing request
        </Link>
      )}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[620px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-[11px] text-ink/60">
              <th className="pb-2 font-medium">Level</th>
              <th className="pb-2 text-right font-medium">Draft</th>
              <th className="pb-2 text-right font-medium">Card</th>
              <th className="pb-2 text-right font-medium">Recommended</th>
              <th className="pb-2 text-right font-medium">Market median</th>
              <th className="pb-2 text-right font-medium">
                This client
                {headerSource && (
                  <span className="block text-[10px] font-normal text-ink/50">
                    From {sourceText(headerSource)}
                  </span>
                )}
              </th>
              <th className="pb-2 text-right font-medium">vs client</th>
            </tr>
          </thead>
          <tbody>
            {intelligence.levels.map((level: RateLevelIntelligence) => {
              const draft = draftByCode.get(level.feeEarnerLevelCode);
              return (
                <tr
                  key={level.feeEarnerLevelCode}
                  className="border-b border-border/50 last:border-0"
                >
                  <td className="py-2.5">
                    <span className="text-ink">{level.feeEarnerLevelName}</span>
                    {level.marketLow !== null && level.marketHigh !== null && (
                      <span className="ml-2 text-[11px] text-ink/60">
                        mkt {money(level.marketLow, currency)}–{money(level.marketHigh, currency)}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 text-right font-semibold tabular-nums text-ink">
                    {draft === undefined ? "—" : money(draft, currency)}
                  </td>
                  <td className="py-2.5 text-right tabular-nums text-ink/60">
                    {money(level.rateCardRate, currency)}
                  </td>
                  <td className="py-2.5 text-right tabular-nums text-ink/60">
                    {money(level.recommendedRate, currency)}
                  </td>
                  <td className="py-2.5 text-right tabular-nums text-ink/60">
                    {money(level.marketMedian, currency)}
                  </td>
                  <td
                    className="py-2.5 text-right tabular-nums text-ink/60"
                    title={
                      sourceOf(level) && sourceText(sourceOf(level)!) !== (headerSource ? sourceText(headerSource) : "")
                        ? `From ${sourceText(sourceOf(level)!)}`
                        : undefined
                    }
                  >
                    {moneyExact(level.clientAgreedAvgRate, currency)}
                    {level.clientAgreedSampleSize > 0 && (
                      <span className="ml-1 text-[11px] text-ink/60">
                        n={level.clientAgreedSampleSize}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 text-right">
                    <DeltaChip value={delta(draft, level.clientAgreedAvgRate)} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-ink/60">
        &ldquo;This client&rdquo;: rates this client has agreed with the firm (most recent
        agreement per grade). A dash means there is no recorded agreement for that level, and no
        figure is estimated.
        {intelligence.levels.some((l) => l.confidence === "INSUFFICIENT_DATA") && (
          <> Levels marked insufficient have too few comparable matters for a reliable market band.</>
        )}
      </p>
    </div>
  );
}
