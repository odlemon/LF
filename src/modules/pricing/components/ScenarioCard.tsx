"use client";

import { stageOwnerLabel } from "../reviewAccess";
import { PRICING_MODEL_LABELS, type PricingScenario } from "../types";
import { ScenarioStatusBadge } from "./ScenarioStatusBadge";
import { ConfidenceBreakdown } from "./ConfidenceBreakdown";
import { isAwaitingDecision } from "../types";

function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString()}`;
  }
}

interface ScenarioCardProps {
  scenario: PricingScenario;
  selected: boolean;
  index: number;
  onSelect: () => void;
  /** The highest fee among the scenarios shown, so each row draws its fee against it. */
  maxFee?: number;
  /** True for the cheapest scenario. */
  lowest?: boolean;
}

/**
 * One scenario as a compact row in the compare list: model and name with the fee on the right, status, margin and
 * confidence beneath, and a thin bar drawing the fee against the highest so the options compare at a glance.
 */
export function ScenarioCard({
  scenario,
  selected,
  index,
  onSelect,
  maxFee,
  lowest = false,
}: ScenarioCardProps) {
  const fee = Number(scenario.grossFees);
  const share = maxFee && maxFee > 0 ? Math.max(0.04, Math.min(1, fee / maxFee)) : null;
  const owner =
    stageOwnerLabel(scenario) &&
    (isAwaitingDecision(scenario.status) || scenario.status === "RETURNED_FOR_CORRECTION")
      ? scenario.status === "RETURNED_FOR_CORRECTION"
        ? `Back to ${scenario.assignedPartnerName ?? "the team"}`
        : `With ${stageOwnerLabel(scenario)}`
      : null;

  return (
    // A focusable div, not a button: the confidence breakdown inside is its own button.
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      aria-pressed={selected}
      style={{ animationDelay: `${index * 60}ms` }}
      className={`pricing-scenario-enter group relative w-full cursor-pointer overflow-hidden rounded-2xl border text-left transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 ${
        selected
          ? "border-ink bg-surface shadow-[0_12px_30px_-24px_rgba(10,10,10,0.6)]"
          : "border-border bg-surface/70 hover:border-ink/30 hover:bg-surface"
      }`}
    >
      <div className="px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/55">
              {PRICING_MODEL_LABELS[scenario.pricingModel] ?? scenario.pricingModel}
              {scenario.preferred && <span className="ml-2 text-ink">· Preferred</span>}
              {lowest && !scenario.preferred && <span className="ml-2 text-ink/70">· Lowest</span>}
            </p>
            <h3 className="mt-0.5 truncate text-sm font-semibold tracking-tight text-ink" title={scenario.name}>
              {scenario.name}
            </h3>
          </div>
          <p className="shrink-0 text-lg font-semibold leading-tight tabular-nums tracking-tight text-ink">
            {formatMoney(fee, scenario.currency)}
          </p>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-ink/60">
          <ScenarioStatusBadge status={scenario.status} size="sm" />
          <span className="tabular-nums">
            <span className="font-semibold text-ink">{Number(scenario.marginPct).toFixed(1)}%</span> margin
            {scenario.costBasis === "RATIO" && (
              <span
                className="ml-1 text-[10px] font-bold uppercase tracking-wider text-ink/60"
                title="Estimated from the firm's target cost ratio. Add cost rates to fee earner levels for a costed margin."
              >
                est.
              </span>
            )}
          </span>
          {scenario.aiConfidence != null && (
            <span className="inline-flex items-center gap-1">
              <ConfidenceBreakdown
                confidence={scenario.aiConfidence}
                drivers={scenario.confidenceDrivers}
                method={scenario.confidenceMethod}
                compact
              />
              <span>confidence</span>
            </span>
          )}
          {owner && <span className="truncate">{owner}</span>}
        </div>
      </div>
      {share != null && (
        <span aria-hidden className="block h-[3px] w-full bg-ink/[0.06]">
          <span
            className={`block h-full transition-all duration-500 ${selected ? "bg-ink" : "bg-ink/30 group-hover:bg-ink/50"}`}
            style={{ width: `${share * 100}%` }}
          />
        </span>
      )}
    </div>
  );
}
