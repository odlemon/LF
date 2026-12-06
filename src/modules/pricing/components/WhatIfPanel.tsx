"use client";

import { useMemo, useState } from "react";
import { HiMinus, HiPlus, HiTrash } from "react-icons/hi";
import { Button } from "@/components/ui/Button";
import type { FeeEarnerLevel } from "@/modules/firm/types";
import type {
  PricingModel,
  PricingScenario,
  PricingScenarioLine,
  UpdateScenarioCommand,
} from "../types";
import { PRICING_MODEL_LABELS } from "../types";
import { Select } from "@/components/ui/Select";

interface WhatIfPanelProps {
  scenario: PricingScenario;
  saving: boolean;
  feeEarnerLevels?: FeeEarnerLevel[];
  onApply: (command: UpdateScenarioCommand) => Promise<void>;
}

/** The timekeeper level a grade belongs to, matching the backend's canonical levels; null when it names none. */
function levelOf(...names: (string | null | undefined)[]): string | null {
  for (const raw of names) {
    const text = (raw ?? "").toLowerCase().replace(/[_\-./]+/g, " ").replace(/\bsr\b|\bsnr\b/g, "senior")
      .replace(/\bjr\b|\bjnr\b/g, "junior").replace(/\bassoc\b/g, "associate").replace(/\bptr\b/g, "partner").trim();
    if (!text) continue;
    if (text.includes("of counsel")) return "of counsel";
    if (/\bpartner\b/.test(text)) return "partner";
    for (const level of ["senior associate", "junior associate", "legal assistant", "law clerk", "paralegal", "trainee"]) {
      if (text.includes(level)) return level;
    }
    if (/^(mid level )?associate$/.test(text)) return "associate";
    if (text === "counsel") return "counsel";
  }
  return null;
}

type DraftLine = {
  key: string;
  id?: string;
  phaseName: string;
  description: string;
  hours: string;
  hourlyRate: string;
  feeEarnerLevelUid: string;
  feeEarnerLevelCode: string;
  feeEarnerLevelName: string;
};

function StepperControl({
  label,
  valueLabel,
  hint,
  onDec,
  onInc,
  canDec,
  canInc,
}: {
  label: string;
  valueLabel: string;
  hint: string;
  onDec: () => void;
  onInc: () => void;
  canDec: boolean;
  canInc: boolean;
}) {
  return (
    <div className="rounded-[2rem] border border-border/50 bg-canvas/40 px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink/60">
            {label}
          </p>
          <p className="mt-2 text-[1.65rem] font-semibold tabular-nums tracking-tight text-ink leading-none">
            {valueLabel}
          </p>
          <p className="mt-1.5 text-[11px] text-ink/60 leading-snug">{hint}</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
          <button
            type="button"
            onClick={onDec}
            disabled={!canDec}
            aria-label={`Decrease ${label}`}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border/70 bg-surface text-ink/60 transition-colors hover:border-ink/20 hover:text-ink disabled:opacity-30 disabled:hover:border-border/70 disabled:hover:text-ink/60"
          >
            <HiMinus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onInc}
            disabled={!canInc}
            aria-label={`Increase ${label}`}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border/70 bg-surface text-ink/60 transition-colors hover:border-ink/20 hover:text-ink disabled:opacity-30 disabled:hover:border-border/70 disabled:hover:text-ink/60"
          >
            <HiPlus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

function linesToDraft(lines: PricingScenarioLine[]): DraftLine[] {
  return lines.map((line, i) => ({
    key: line.id || `tmp-${i}`,
    id: line.id,
    phaseName: line.phaseName || "Other",
    description: line.description || line.feeEarnerLevelName || "",
    hours: String(Number(line.hours ?? 0)),
    hourlyRate: String(Number(line.hourlyRate ?? 0)),
    feeEarnerLevelUid: line.feeEarnerLevelUid || "",
    feeEarnerLevelCode: line.feeEarnerLevelCode || "",
    feeEarnerLevelName: line.feeEarnerLevelName || "",
  }));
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

const MODEL_OPTIONS = Object.keys(PRICING_MODEL_LABELS) as PricingModel[];

export function WhatIfPanel({
  scenario,
  saving,
  feeEarnerLevels = [],
  onApply,
}: WhatIfPanelProps) {
  const [name, setName] = useState(scenario.name);
  const [pricingModel, setPricingModel] = useState<PricingModel>(
    scenario.pricingModel
  );
  const [effortX, setEffortX] = useState(1);
  const [discountPct, setDiscountPct] = useState(0);
  const [capAmount, setCapAmount] = useState("");
  const [draftLines, setDraftLines] = useState<DraftLine[]>([]);
  const [showBreakdown, setShowBreakdown] = useState(true);
  const [teamEdits, setTeamEdits] = useState<Record<string, number>>({});

  // Re-seed the editor whenever the scenario's saved values change (adjusting state during render).
  const scenarioDeps = [
    scenario.id,
    scenario.name,
    scenario.pricingModel,
    scenario.hoursMultiplier,
    scenario.discountPct,
    scenario.capAmount,
    scenario.lines,
  ];
  const [syncedDeps, setSyncedDeps] = useState<unknown[] | null>(null);
  if (!syncedDeps || syncedDeps.some((dep, i) => !Object.is(dep, scenarioDeps[i]))) {
    setSyncedDeps(scenarioDeps);
    setName(scenario.name);
    setPricingModel(scenario.pricingModel);
    setEffortX(Number(scenario.hoursMultiplier || 1));
    setDiscountPct(Number(scenario.discountPct || 0));
    setCapAmount(
      scenario.capAmount != null && scenario.capAmount !== undefined
        ? String(scenario.capAmount)
        : ""
    );
    setDraftLines(linesToDraft(scenario.lines ?? []));
    setTeamEdits({});
  }

  // People per level: what the user set, else what is saved, else one for each level the lines staff.
  const staffedLevels = useMemo(() => {
    const levels: string[] = [];
    for (const line of draftLines) {
      const level = levelOf(line.feeEarnerLevelCode, line.feeEarnerLevelName);
      if (level && !levels.includes(level)) levels.push(level);
    }
    return levels;
  }, [draftLines]);
  const headcount = (level: string) => teamEdits[level] ?? scenario.team?.[level] ?? 1;
  const teamDirty = staffedLevels.some((level) => headcount(level) !== (scenario.team?.[level] ?? 1));

  const showCap =
    pricingModel === "HOURLY_WITH_CAP" || pricingModel === "HYBRID";

  const liveLineTotal = useMemo(
    () =>
      draftLines.reduce((sum, line) => {
        const h = Number(line.hours) || 0;
        const r = Number(line.hourlyRate) || 0;
        return sum + h * r;
      }, 0),
    [draftLines]
  );

  const linesDirty = useMemo(() => {
    const original = scenario.lines ?? [];
    if (draftLines.length !== original.length) return true;
    return draftLines.some((d, i) => {
      const o = original[i];
      if (!o) return true;
      return (
        d.id !== o.id ||
        d.phaseName !== (o.phaseName || "Other") ||
        d.description !== (o.description || o.feeEarnerLevelName || "") ||
        Math.abs(Number(d.hours) - Number(o.hours)) > 0.001 ||
        Math.abs(Number(d.hourlyRate) - Number(o.hourlyRate)) > 0.001 ||
        d.feeEarnerLevelUid !== (o.feeEarnerLevelUid || "")
      );
    });
  }, [draftLines, scenario.lines]);

  const dirty =
    name.trim() !== scenario.name ||
    pricingModel !== scenario.pricingModel ||
    Math.abs(effortX - Number(scenario.hoursMultiplier || 1)) > 0.001 ||
    Math.abs(discountPct - Number(scenario.discountPct || 0)) > 0.001 ||
    (showCap &&
      (capAmount === ""
        ? scenario.capAmount != null
        : Number(capAmount) !== Number(scenario.capAmount ?? NaN))) ||
    linesDirty ||
    teamDirty;

  const nudgeEffort = (delta: number) => {
    setEffortX((v) => {
      const next = Math.round(Math.min(3, Math.max(0.5, v + delta)) * 100) / 100;
      const ratio = next / (v || 1);
      if (Math.abs(ratio - 1) > 0.0001) {
        setDraftLines((lines) =>
          lines.map((l) => ({
            ...l,
            hours: String(
              Math.round((Number(l.hours) || 0) * ratio * 100) / 100
            ),
          }))
        );
      }
      return next;
    });
  };
  const nudgeDiscount = (delta: number) => {
    setDiscountPct((v) => Math.min(40, Math.max(0, v + delta)));
  };

  const updateLine = (key: string, patch: Partial<DraftLine>) => {
    setDraftLines((prev) =>
      prev.map((l) => (l.key === key ? { ...l, ...patch } : l))
    );
  };

  const removeLine = (key: string) => {
    setDraftLines((prev) => prev.filter((l) => l.key !== key));
  };

  const addLine = () => {
    const level = feeEarnerLevels[0];
    setDraftLines((prev) => [
      ...prev,
      {
        key: `new-${Date.now()}`,
        phaseName: prev[prev.length - 1]?.phaseName || "Other",
        description: "",
        hours: "1",
        hourlyRate: "250",
        feeEarnerLevelUid: level?.uid || "",
        feeEarnerLevelCode: level?.code || "",
        feeEarnerLevelName: level?.name || "",
      },
    ]);
    setShowBreakdown(true);
  };

  const applyLevel = (key: string, levelUid: string) => {
    const level = feeEarnerLevels.find((l) => l.uid === levelUid);
    updateLine(key, {
      feeEarnerLevelUid: levelUid,
      feeEarnerLevelCode: level?.code || "",
      feeEarnerLevelName: level?.name || "",
    });
  };

  const handleApply = async (preset?: {
    effortX?: number;
    discountPct?: number;
  }) => {
    let nextEffort = effortX;
    let nextDiscount = discountPct;
    let linesForSave = draftLines;

    if (preset?.effortX != null) {
      const ratio = preset.effortX / (effortX || 1);
      nextEffort = Math.round(Math.min(3, Math.max(0.5, preset.effortX)) * 100) / 100;
      if (Math.abs(ratio - 1) > 0.0001) {
        linesForSave = draftLines.map((l) => ({
          ...l,
          hours: String(
            Math.round((Number(l.hours) || 0) * ratio * 100) / 100
          ),
        }));
        setDraftLines(linesForSave);
      }
      setEffortX(nextEffort);
    }
    if (preset?.discountPct != null) {
      nextDiscount = preset.discountPct;
      setDiscountPct(nextDiscount);
    }

    const command: UpdateScenarioCommand = {
      hoursMultiplier: nextEffort,
      discountPct: nextDiscount,
      name: name.trim() || scenario.name,
      pricingModel,
    };
    if (staffedLevels.length > 0) {
      command.team = Object.fromEntries(staffedLevels.map((level) => [level, headcount(level)]));
    }
    if (showCap) {
      command.capAmount = capAmount === "" ? null : Number(capAmount);
    }

    const original = scenario.lines ?? [];
    const linesChanged =
      linesForSave.length !== original.length ||
      linesForSave.some((d, i) => {
        const o = original[i];
        if (!o) return true;
        return (
          d.id !== o.id ||
          d.phaseName !== (o.phaseName || "Other") ||
          d.description !== (o.description || o.feeEarnerLevelName || "") ||
          Math.abs(Number(d.hours) - Number(o.hours)) > 0.001 ||
          Math.abs(Number(d.hourlyRate) - Number(o.hourlyRate)) > 0.001 ||
          d.feeEarnerLevelUid !== (o.feeEarnerLevelUid || "")
        );
      });

    // Prefer sending absolute lines whenever the breakdown differs, so edits stick.
    if (linesChanged || name.trim() !== scenario.name || pricingModel !== scenario.pricingModel) {
      command.lines = linesForSave.map((d) => ({
        id: d.id,
        phaseName: d.phaseName.trim() || "Other",
        description: d.description.trim() || null,
        hours: Number(d.hours) || 0,
        hourlyRate: Number(d.hourlyRate) || 0,
        feeEarnerLevelUid: d.feeEarnerLevelUid || null,
        feeEarnerLevelCode: d.feeEarnerLevelCode || null,
        feeEarnerLevelName: d.feeEarnerLevelName || null,
      }));
    }

    await onApply(command);
  };

  const byPhase = useMemo(() => {
    const map = new Map<string, DraftLine[]>();
    for (const line of draftLines) {
      const key = line.phaseName || "Other";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(line);
    }
    return map;
  }, [draftLines]);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-baseline justify-between gap-3 mb-3">
          <h4 className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">
            Scenario editor
          </h4>
          {dirty && (
            <p className="text-[11px] text-ink/60">Unsaved changes</p>
          )}
        </div>

        <div className="space-y-2.5">
          <div className="rounded-[2rem] border border-border/50 bg-canvas/40 px-4 py-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink/60">
              Name
            </p>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-2 w-full bg-transparent text-base font-semibold tracking-tight text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-1 focus-visible:ring-offset-surface placeholder:text-ink/60"
              placeholder="Scenario name"
            />
          </div>

          <div className="rounded-[2rem] border border-border/50 bg-canvas/40 px-4 py-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink/60">
              Pricing model
            </p>
            <Select
              className="mt-2"
              value={pricingModel}
              onChange={(value) => setPricingModel(value as PricingModel)}
              options={MODEL_OPTIONS.filter(
                // Blended and retainer are set when scenarios are generated; the editor cannot switch to them.
                (m) => (m !== "BLENDED" && m !== "RETAINER") || m === scenario.pricingModel
              ).map((m) => ({
                value: m,
                label: PRICING_MODEL_LABELS[m],
              }))}
            />
          </div>

          <StepperControl
            label="Effort scale"
            valueLabel={`${effortX.toFixed(2)}×`}
            hint="Multiplies every line’s hours (1.00× = current baseline)"
            onDec={() => nudgeEffort(-0.05)}
            onInc={() => nudgeEffort(0.05)}
            canDec={effortX > 0.5}
            canInc={effortX < 3}
          />
          <StepperControl
            label="Discount"
            valueLabel={`${discountPct}%`}
            hint="Commercial reduction on fees"
            onDec={() => nudgeDiscount(-1)}
            onInc={() => nudgeDiscount(1)}
            canDec={discountPct > 0}
            canInc={discountPct < 40}
          />

          {staffedLevels.length > 0 && (
            <div className="rounded-[2rem] border border-border/50 bg-canvas/40 px-4 py-4 sm:col-span-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink/60">Team</p>
              <ul className="mt-2 space-y-2">
                {staffedLevels.map((level) => (
                  <li key={level} className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold capitalize text-ink">{level}</span>
                    <span className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={`Fewer ${level}s`}
                        disabled={headcount(level) <= 1}
                        onClick={() => setTeamEdits((t) => ({ ...t, [level]: Math.max(1, headcount(level) - 1) }))}
                        className="rounded-full border border-border/70 p-1.5 text-ink/60 hover:text-ink disabled:opacity-40"
                      >
                        <HiMinus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-semibold tabular-nums text-ink">{headcount(level)}</span>
                      <button
                        type="button"
                        aria-label={`More ${level}s`}
                        disabled={headcount(level) >= 50}
                        onClick={() => setTeamEdits((t) => ({ ...t, [level]: Math.min(50, headcount(level) + 1) }))}
                        className="rounded-full border border-border/70 p-1.5 text-ink/60 hover:text-ink disabled:opacity-40"
                      >
                        <HiPlus className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-1.5 text-[11px] text-ink/60">
                People at each level. The client&apos;s staffing limits are checked against these numbers.
                {Object.keys(scenario.team ?? {}).length === 0
                  ? " No team has been saved for this scenario yet: 1 per level is shown as a starting point and is not checked until you apply it."
                  : ""}
              </p>
            </div>
          )}

          {showCap && (
            <div className="rounded-[2rem] border border-border/50 bg-canvas/40 px-4 py-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink/60">
                {pricingModel === "HYBRID" ? "Fixed element" : "Fee cap"}
              </p>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-sm text-ink/60">
                  {scenario.currency || "USD"}
                </span>
                <input
                  type="number"
                  value={capAmount}
                  onChange={(e) => setCapAmount(e.target.value)}
                  className="w-full bg-transparent text-[1.65rem] font-semibold tabular-nums tracking-tight text-ink leading-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-1 focus-visible:ring-offset-surface placeholder:text-ink/60"
                  placeholder="Optional"
                />
              </div>
              <p className="mt-1.5 text-[11px] text-ink/60">
                {pricingModel === "HYBRID"
                  ? "Charged in full; time beyond it is billed by the hour"
                  : "The most the client pays, whatever the hours"}
              </p>
            </div>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {[
            {
              label: "Lean −10%",
              run: () => void handleApply({ effortX: Math.max(0.5, effortX * 0.9) }),
            },
            {
              label: "Reset 1.00×",
              run: () => void handleApply({ effortX: 1 }),
            },
            {
              label: "Buffer +15%",
              run: () =>
                void handleApply({
                  effortX: Math.min(3, effortX * 1.15),
                }),
            },
            {
              label: "Clear discount",
              run: () => void handleApply({ discountPct: 0 }),
            },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={preset.run}
              className="rounded-full border border-border/70 bg-surface px-3 py-1 text-[11px] font-semibold text-ink/60 hover:text-ink hover:border-ink/25 transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between gap-3 mb-3">
          <button
            type="button"
            onClick={() => setShowBreakdown((v) => !v)}
            className="text-left"
          >
            <h4 className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">
              Fee breakdown
            </h4>
            <p className="mt-1 text-[11px] text-ink/60">
              Edit hours, rates, phases, or add lines · est.{" "}
              <span className="tabular-nums font-semibold text-ink/60">
                {formatMoney(liveLineTotal, scenario.currency)}
              </span>{" "}
              before discount
            </p>
          </button>
          <Button variant="secondary" onClick={addLine}>
            <HiPlus className="h-3.5 w-3.5" />
            Add line
          </Button>
        </div>

        {showBreakdown && (
          <div className="space-y-5">
            {[...byPhase.entries()].map(([phase, phaseLines]) => (
              <div key={phase}>
                <p className="text-[13px] font-semibold text-ink tracking-tight mb-2">
                  {phase}
                </p>
                <ul className="space-y-2">
                  {phaseLines.map((line) => {
                    const amount =
                      (Number(line.hours) || 0) *
                      (Number(line.hourlyRate) || 0);
                    return (
                      <li
                        key={line.key}
                        className="rounded-xl border border-border/60 bg-canvas/50 p-3.5 space-y-2.5"
                      >
                        <div className="flex items-start gap-2">
                          <input
                            value={line.description}
                            onChange={(e) =>
                              updateLine(line.key, {
                                description: e.target.value,
                              })
                            }
                            placeholder="Work description"
                            className="flex-1 min-w-0 bg-transparent text-sm font-medium text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-1 focus-visible:ring-offset-surface placeholder:text-ink/60"
                          />
                          <button
                            type="button"
                            onClick={() => removeLine(line.key)}
                            className="p-1.5 rounded-lg text-ink/60 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                            aria-label="Remove line"
                          >
                            <HiTrash className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <label className="block">
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-ink/60">
                              Phase
                            </span>
                            <input
                              value={line.phaseName}
                              onChange={(e) =>
                                updateLine(line.key, {
                                  phaseName: e.target.value,
                                })
                              }
                              className="mt-1 w-full h-9 rounded-lg border border-border/70 bg-surface px-2.5 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-primary/10"
                            />
                          </label>
                          <label className="block">
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-ink/60">
                              Hours
                            </span>
                            <input
                              type="number"
                              min={0}
                              step={0.5}
                              value={line.hours}
                              onChange={(e) =>
                                updateLine(line.key, { hours: e.target.value })
                              }
                              className="mt-1 w-full h-9 rounded-lg border border-border/70 bg-surface px-2.5 text-xs tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-primary/10"
                            />
                          </label>
                          <label className="block">
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-ink/60">
                              Rate / h
                            </span>
                            <input
                              type="number"
                              min={0}
                              step={10}
                              value={line.hourlyRate}
                              onChange={(e) =>
                                updateLine(line.key, {
                                  hourlyRate: e.target.value,
                                })
                              }
                              className="mt-1 w-full h-9 rounded-lg border border-border/70 bg-surface px-2.5 text-xs tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-primary/10"
                            />
                          </label>
                          <label className="block">
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-ink/60">
                              Level
                            </span>
                            <Select
                              className="mt-1"
                              value={line.feeEarnerLevelUid}
                              onChange={(value) => applyLevel(line.key, value)}
                              placeholder="—"
                              options={[
                                { value: "", label: "—" },
                                ...(feeEarnerLevels ?? []).map((l) => ({
                                  value: l.uid,
                                  label: l.code || l.name,
                                })),
                              ]}
                            />
                          </label>
                        </div>
                        <p className="text-right text-xs tabular-nums font-semibold text-ink/70">
                          {formatMoney(amount, scenario.currency)}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            {draftLines.length === 0 && (
              <p className="text-sm text-ink/60 py-4 text-center">
                No lines yet — add one to build the fee from scratch.
              </p>
            )}
          </div>
        )}
      </div>

      {dirty && (
        <Button
          variant="cta"
          className="w-full"
          loading={saving}
          onClick={() => void handleApply()}
        >
          Apply changes & recalculate
        </Button>
      )}
    </div>
  );
}
