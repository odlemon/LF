"use client";

import { ComparableFeeWarning } from "./ComparableFeeWarning";
import { useEffect, useState } from "react";
import { HiOutlineExclamation } from "react-icons/hi";
import { getFeeEarnerLevels } from "@/lib/api/modules/firm.api";
import type { FeeEarnerLevel } from "@/modules/firm/types";
import { WhatIfPanel } from "./WhatIfPanel";
import { PartnerReturnBanner } from "./PartnerReturnBanner";
import { ScenarioChangeTrailPanel } from "./ScenarioChangeTrailPanel";
import { ComparablesPanel } from "./ComparablesPanel";
import { ScenarioPolicyFlags } from "./ScenarioPolicyFlags";
import { MeasuredRealisationCard } from "./MeasuredRealisationCard";
import { ConfidenceBreakdown } from "./ConfidenceBreakdown";
import {
  ScenarioStatusBadge,
  scenarioStatusMeta,
} from "./ScenarioStatusBadge";
import type { PricingScenario, UpdateScenarioCommand } from "../types";
import { PRICING_MODEL_LABELS } from "../types";
import { isAwaitingDecision } from "../types";
import { usePermission } from "@/hooks/usePermission";
import { PERMISSIONS } from "@/lib/utils/permissions";

const GENERATION_POLICY_REASONS: Readonly<Record<string, string>> = {
  FIRM_AI_OFF: "The firm had switched off AI.",
  POLICY_UNKNOWN: "The applicable client AI policy was unknown.",
  POLICY_NOT_PERMITTED: "The applicable client policy did not permit AI.",
  PROVIDER_NOT_LOCAL: "The policy required self-hosted AI, and the active provider was not self-hosted.",
  CLIENT_RESTRICTED: "The firm's restricted list blocked AI for this client.",
  HIERARCHY_UNRESOLVED: "Lysp could not resolve which group policy applied.",
};

function ScenarioGenerationPolicyNotice({ note, createdAt }: { note?: string | null; createdAt?: string }) {
  const reason = /^(?:AI policy )?([A-Z_]+)(?=:| blocked provider use;)/.exec(note?.trim() ?? "")?.[1];
  const date = /^\d{4}-\d{2}-\d{2}/.exec(createdAt ?? "")?.[0];
  const explanation = reason && GENERATION_POLICY_REASONS[reason];
  return (
    <div role="status" className="rounded-xl border border-border bg-field px-4 py-3">
      <p className="text-sm font-medium text-ink/80">AI policy at generation{date ? ` · ${date}` : ""}</p>
      <p className="mt-1 text-xs leading-relaxed text-ink/60">
        {explanation || "The saved scenario does not identify which policy condition blocked AI."}
        {" Lysp priced these options from the scope and rate card. You can adjust each figure directly."}
      </p>
    </div>
  );
}

/** Hourly rates keep their pence (a 650.50 cap must not read 651); whole rates show no decimals. */
function formatRate(amount: number, currency: string) {
  const whole = Math.round(amount * 100) % 100 === 0;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: whole ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(whole ? 0 : 2)}`;
  }
}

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

/** Why the scenario is priced as it is: three lines by default so the client terms below stay in view. */
function ScenarioReasoning({ text, byAdvisor }: { text: string; byAdvisor: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const long = text.length > 240;
  return (
    <div className="rounded-xl border border-border bg-field/50 px-4 py-3">
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/55">
        {byAdvisor ? "Pricing advisor’s reasoning" : "How this was priced"}
      </p>
      <p className={`mt-1.5 text-[13px] leading-6 text-ink/85 ${long && !expanded ? "line-clamp-3" : ""}`}>{text}</p>
      {long && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
          className="mt-1 text-xs font-semibold text-ink/70 underline-offset-2 hover:text-ink hover:underline"
        >
          {expanded ? "Show less" : "Read all"}
        </button>
      )}
    </div>
  );
}

interface ScenarioDetailProps {
  scenario: PricingScenario | null;
  savingWhatIf: boolean;
  onWhatIf: (command: UpdateScenarioCommand) => Promise<void>;
}

export function ScenarioDetail({
  scenario,
  savingWhatIf,
  onWhatIf,
}: ScenarioDetailProps) {
  const [feeEarnerLevels, setFeeEarnerLevels] = useState<FeeEarnerLevel[]>([]);

  const canReadLevels = usePermission(PERMISSIONS.FEE_EARNER_READ);
  // The server refuses scenario edits without this permission (403), so the editor is not offered without it.
  const canUpdateScenario = usePermission(PERMISSIONS.SCENARIO_UPDATE);

  useEffect(() => {
    if (!canReadLevels) return;
    let cancelled = false;
    (async () => {
      try {
        const levels = await getFeeEarnerLevels();
        if (!cancelled) setFeeEarnerLevels(levels);
      } catch {
        if (!cancelled) setFeeEarnerLevels([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [canReadLevels]);

  if (!scenario) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-10 text-center bg-surface">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">
          Detail
        </p>
        <p className="mt-2 text-sm text-ink/60 max-w-[14rem] leading-relaxed">
          Select a scenario to review the breakdown and adjust levers
        </p>
      </div>
    );
  }

  const draftStatus =
    scenario.status === "DRAFT" ||
    scenario.status === "RETURNED_FOR_CORRECTION";
  const editable = draftStatus && canUpdateScenario;

  const lines = scenario.lines ?? [];
  const byPhase = new Map<string, typeof lines>();
  for (const line of lines) {
    const key = line.phaseName || "Other";
    if (!byPhase.has(key)) byPhase.set(key, []);
    byPhase.get(key)!.push(line);
  }

  const metrics = [
    {
      label: "Margin",
      value: `${Number(scenario.marginPct).toFixed(1)}%`,
    },
    {
      label: "Est. cost",
      value: formatMoney(Number(scenario.estimatedCost), scenario.currency),
    },
    {
      label: "Effort",
      value: `${Number(scenario.hoursMultiplier || 1).toFixed(2)}×`,
    },
  ];

  return (
    <div className="h-full flex flex-col bg-surface min-h-0">
      {/* Compact summary: name and fee on one row, the figures in one line, so the terms and breakdown get the room. */}
      <div className="relative shrink-0 border-b border-border/60 px-7 py-4">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">
                {PRICING_MODEL_LABELS[scenario.pricingModel]}
              </p>
              {scenario.preferred && (
                <span className="rounded-md bg-ink px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-on-primary">
                  Preferred
                </span>
              )}
              <ScenarioStatusBadge status={scenario.status} size="sm" />
            </div>
            <h2 className="mt-1 truncate text-base font-semibold leading-snug tracking-tight text-ink" title={scenario.name}>
              {scenario.name}
            </h2>
          </div>
          <p
            key={`${scenario.id}-${scenario.grossFees}`}
            className="pricing-fee-tick shrink-0 text-[1.75rem] font-semibold leading-none tabular-nums tracking-tight text-ink"
          >
            {formatMoney(Number(scenario.grossFees), scenario.currency)}
          </p>
        </div>

        <dl className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
          {metrics.map((m) => (
            <div key={m.label} className="flex items-baseline gap-1.5">
              <dt className="text-ink/55">{m.label}</dt>
              <dd className="font-semibold tabular-nums text-ink">{m.value}</dd>
            </div>
          ))}
          <div className="flex items-baseline gap-1.5">
            <dt className="text-ink/55">Confidence</dt>
            <dd className="font-semibold tabular-nums text-ink">
              <ConfidenceBreakdown
                confidence={scenario.aiConfidence}
                drivers={scenario.confidenceDrivers}
                method={scenario.confidenceMethod}
              />
            </dd>
          </div>
        </dl>
      </div>

      <div className="relative flex-1 overflow-y-auto rates-scrollable px-7 py-6 space-y-8 min-h-0">
        <div className="space-y-4 empty:hidden">
          <div className="empty:hidden">
            <ComparableFeeWarning drivers={scenario.confidenceDrivers} currency={scenario.currency} fee={scenario.grossFees} />
          </div>

          {scenario.generationMode === "AI_POLICY_FALLBACK" && (
            <ScenarioGenerationPolicyNotice note={scenario.generationNote} createdAt={scenario.createdAt} />
          )}

          {scenario.generationMode && scenario.generationMode !== "AGENT" && scenario.generationMode !== "AI_POLICY_FALLBACK" && (
            <div className="rounded-xl border border-border bg-field px-4 py-3 flex items-start gap-2.5">
              <HiOutlineExclamation className="w-4 h-4 text-ink/60 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink/80">
                  Priced from your scope and rate card without the AI agent.
                </p>
                <p className="mt-0.5 text-[12px] text-ink/60 leading-relaxed">
                  {scenario.generationMode === "PARTIAL_FALLBACK"
                    ? "The AI assistant gave fewer options than usual, so Lysp added the rest from your scope and rate card."
                    : "The AI assistant was not available for this run. Every figure below can be adjusted directly."}
                </p>
              </div>
            </div>
          )}

          {scenario.aiReasoning && (
            <ScenarioReasoning
              key={scenario.id}
              text={scenario.aiReasoning}
              byAdvisor={scenario.generationMode === "AGENT"}
            />
          )}
        </div>

        {(scenario.status === "RETURNED_FOR_CORRECTION" ||
          (isAwaitingDecision(scenario.status) && scenario.returnComment)) &&
          scenario.returnComment && (
            <PartnerReturnBanner
              comment={scenario.returnComment}
              partnerName={scenario.assignedPartnerName || scenario.decidedByEmail}
              decidedAt={scenario.decidedAt}
              tone={
                scenario.status === "RETURNED_FOR_CORRECTION"
                  ? "correction"
                  : "review"
              }
            />
          )}

        {(scenario.changeSummaryJson ||
          scenario.status === "RETURNED_FOR_CORRECTION") && (
          <ScenarioChangeTrailPanel
            changeSummaryJson={scenario.changeSummaryJson}
            currency={scenario.currency}
            dense
          />
        )}

        <ScenarioPolicyFlags
          requestUid={scenario.pricingRequestUid}
          scenarioUid={scenario.id}
          refreshKey={`${scenario.status}-${scenario.grossFees}-${JSON.stringify(scenario.team ?? {})}-${JSON.stringify(scenario.lines ?? [])}`}
        />

        <MeasuredRealisationCard requestUid={scenario.pricingRequestUid} />


        <ComparablesPanel requestUid={scenario.pricingRequestUid} scenarioUid={scenario.id} />

        {editable ? (
          <WhatIfPanel
            scenario={scenario}
            saving={savingWhatIf}
            feeEarnerLevels={feeEarnerLevels ?? []}
            onApply={onWhatIf}
          />
        ) : (
          <>
            <div className="rounded-xl border border-border/60 bg-field/50 px-4 py-3">
              <p className="text-xs font-semibold text-ink/70">
                Editing locked
              </p>
              <p className="mt-1 text-[11px] text-ink/60 leading-relaxed">
                {draftStatus ? (
                  "Your role can read this scenario but not change it. The person who prepared it edits it."
                ) : (
                  <>
                    This scenario is{" "}
                    <span className="font-semibold text-ink/60">
                      {scenarioStatusMeta(scenario.status).label.toLowerCase()}
                    </span>
                    . Adjustments are only available while drafting or correcting
                    {isAwaitingDecision(scenario.status)
                      ? " — ask the reviewer to return it first"
                      : ""}
                    .
                  </>
                )}
              </p>
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-3 mb-4">
                <h4 className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">
                  Fee breakdown
                </h4>
                <span className="text-[11px] tabular-nums text-ink/60">
                  {lines.length} line{lines.length === 1 ? "" : "s"}
                </span>
              </div>
              {lines.length === 0 ? (
                <p className="text-sm text-ink/60">No line items</p>
              ) : (
                <div className="space-y-6">
                  {[...byPhase.entries()].map(([phase, phaseLines]) => {
                    const phaseTotal = phaseLines.reduce(
                      (sum, l) => sum + Number(l.amount || 0),
                      0
                    );
                    return (
                      <div key={phase}>
                        <div className="flex items-baseline justify-between gap-2 mb-2.5">
                          <p className="text-[13px] font-semibold text-ink tracking-tight">
                            {phase}
                          </p>
                          <p className="text-xs tabular-nums font-semibold text-ink/60">
                            {formatMoney(phaseTotal, scenario.currency)}
                          </p>
                        </div>
                        <ul className="rounded-xl border border-border/50 overflow-hidden bg-canvas/40 divide-y divide-border/40">
                          {phaseLines.map((line) => (
                            <li
                              key={line.id}
                              className="flex items-start justify-between gap-3 px-3.5 py-3 text-sm"
                            >
                              <div className="min-w-0">
                                <p className="text-ink/90 truncate font-medium">
                                  {line.description ||
                                    line.feeEarnerLevelName ||
                                    "Task"}
                                </p>
                                <p className="text-[11px] text-ink/60 mt-0.5 tabular-nums">
                                  {Number(line.hours).toFixed(1)}h ·{" "}
                                  {formatRate(
                                    Number(line.hourlyRate),
                                    scenario.currency
                                  )}
                                  /h
                                  {line.feeEarnerLevelCode
                                    ? ` · ${line.feeEarnerLevelCode}`
                                    : ""}
                                </p>
                              </div>
                              <span className="tabular-nums font-semibold text-ink shrink-0">
                                {formatMoney(
                                  Number(line.amount),
                                  scenario.currency
                                )}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
