"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { HiOutlineArrowRight, HiX } from "react-icons/hi";
import type { LiveMatter, StagePoint } from "../useFirmDashboard";
import { compactMoney, count, fullMoney, pct1 } from "./format";
import { CARD, FOCUS, SectionHeader } from "./ui";

export type BookMode = "count" | "value";

/** Segment colour: an ink ramp from light to dark along the workflow, with the won stage in the one semantic green. */
function swatch(stage: string, i: number, n: number): { className: string; label: string; style?: React.CSSProperties } {
  if (stage.toLowerCase() === "won") return { className: "bg-emerald-700 dark:bg-emerald-400", label: "text-white dark:text-neutral-950" };
  const share = n > 2 ? 30 + (i / Math.max(1, n - 2)) * 55 : 60;
  return { className: "", label: share < 50 ? "text-ink" : "text-on-primary", style: { backgroundColor: `color-mix(in srgb, var(--color-ink) ${share.toFixed(0)}%, transparent)` } };
}

function MatterValue({ value, currency }: { value: number | null; currency: string }) {
  if (value === null) return <span className="text-ink/60">Not priced yet</span>;
  return <span title={fullMoney(value, currency)}>{compactMoney(value, currency)}</span>;
}

/**
 * The live book as a picture first and a list second. A segmented bar shows how the work is spread
 * across the workflow; a legend ranks the same stages with their share; choosing a stage (bar or
 * legend, mouse, touch or arrow keys) filters the matters beneath it and is kept in the URL.
 */
export function LiveBook({ stages, matters, currency, restricted, stage, mode, onStage, onMode }: {
  stages: StagePoint[];
  matters: LiveMatter[];
  currency: string;
  restricted: boolean;
  stage: string | null;
  mode: BookMode;
  onStage: (stage: string | null) => void;
  onMode: (mode: BookMode) => void;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const segs = useRef<(HTMLButtonElement | null)[]>([]);
  const effectiveMode: BookMode = restricted ? "count" : mode;
  const weight = (s: StagePoint) => (effectiveMode === "value" ? s.value : s.count);
  const total = useMemo(() => stages.reduce((n, s) => n + weight(s), 0), [stages, effectiveMode]); // eslint-disable-line react-hooks/exhaustive-deps
  const totalCount = stages.reduce((n, s) => n + s.count, 0);
  const n = stages.length;
  const shown = stage ? matters.filter((m) => m.stage === stage) : matters;
  const active = stages.find((s) => s.stage === (hover ?? stage)) ?? null;
  const selected = stages.find((s) => s.stage === stage) ?? null;

  const readout = (s: StagePoint) => {
    const share = total > 0 ? (weight(s) / total) * 100 : 0;
    const money = s.value > 0 && !restricted ? ` · ${compactMoney(s.value, currency)}` : "";
    return `${s.stage} · ${count(s.count)} matters${money} · ${pct1(share)} of ${effectiveMode === "value" ? "priced value" : "matters"}`;
  };

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const visible = stages.map((s, idx) => ({ s, idx })).filter(({ s }) => weight(s) > 0).map(({ idx }) => idx);
    const at = visible.indexOf(i);
    let next = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = visible[(at + 1) % visible.length];
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = visible[(at - 1 + visible.length) % visible.length];
    else if (e.key === "Home") next = visible[0];
    else if (e.key === "End") next = visible[visible.length - 1];
    if (next >= 0) {
      e.preventDefault();
      segs.current[next]?.focus();
    }
  };

  const focusIndex = Math.max(0, stages.findIndex((s) => s.stage === stage && weight(s) > 0));

  return (
    <section aria-labelledby="live-book-title" className={`${CARD} @container h-full overflow-hidden`}>
      <div className="flex flex-col gap-5 p-5 sm:p-6">
        <SectionHeader
          id="live-book-title"
          eyebrow="Live book"
          title="Matters moving across the firm"
          aside={
            !restricted && (
              <div role="group" aria-label="Measure the bar by" className="inline-flex rounded-full border border-border bg-field/60 p-0.5">
                {(["count", "value"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={effectiveMode === m}
                    onClick={() => onMode(m)}
                    className={`min-h-11 rounded-full px-4 text-xs font-semibold transition-colors duration-200 sm:min-h-8 sm:px-3.5 ${FOCUS} ${effectiveMode === m ? "bg-ink text-on-primary" : "text-ink/70 hover:text-ink"}`}
                  >
                    {m === "count" ? "Matters" : "Value"}
                  </button>
                ))}
              </div>
            )
          }
        />

        {totalCount === 0 ? (
          <p className="rounded-2xl border border-dashed border-border/80 bg-field/40 px-4 py-8 text-center text-sm text-ink/60">
            No matters in the book yet. They appear here as soon as the first request is opened.
          </p>
        ) : (
          <>
            {/* The composition bar. Roving tabindex: one tab stop, arrow keys move between stages. */}
            <div>
              {total === 0 ? (
                <p className="rounded-2xl border border-dashed border-border/80 bg-field/40 px-4 py-6 text-center text-sm text-ink/60">No priced value in the book yet. Switch to Matters to see the spread.</p>
              ) : (
                <div role="group" aria-label={`Live book by stage, measured by ${effectiveMode === "value" ? "priced value" : "matter count"}`} className="flex h-12 gap-0.5 overflow-hidden rounded-2xl" onMouseLeave={() => setHover(null)}>
                  {stages.map((s, i) => {
                    const w = weight(s);
                    if (w <= 0) return null;
                    const sw = swatch(s.stage, i, n);
                    const share = (w / total) * 100;
                    const on = stage === s.stage;
                    return (
                      <button
                        key={s.stage}
                        ref={(el) => { segs.current[i] = el; }}
                        type="button"
                        tabIndex={i === focusIndex ? 0 : -1}
                        aria-pressed={on}
                        aria-label={`${readout(s)}. ${on ? "Selected, activate to clear" : "Activate to filter"}`}
                        title={s.value > 0 && !restricted ? `${s.stage}: ${count(s.count)} matters, ${fullMoney(s.value, currency)}` : `${s.stage}: ${count(s.count)} matters`}
                        onClick={() => onStage(on ? null : s.stage)}
                        onMouseEnter={() => setHover(s.stage)}
                        onFocus={() => setHover(s.stage)}
                        onBlur={() => setHover(null)}
                        onKeyDown={(e) => onKey(e, i)}
                        style={{ flexGrow: w, flexBasis: 0, minWidth: 8, ...sw.style }}
                        className={`relative cursor-pointer transition-[opacity,filter] duration-200 ease-out focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${sw.className} ${stage && !on ? "opacity-40 hover:opacity-80" : "hover:brightness-110"}`}
                      >
                        {on && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-surface/80" />}
                        {share >= 9 && <span aria-hidden="true" className={`pointer-events-none px-2 text-[11px] font-semibold tabular-nums ${sw.label}`}>{effectiveMode === "count" ? count(s.count) : compactMoney(s.value, currency)}</span>}
                      </button>
                    );
                  })}
                </div>
              )}
              <p className="mt-2 min-h-5 text-xs font-medium tabular-nums text-ink/70" aria-hidden="true">
                {active ? readout(active) : `${count(totalCount)} matters across ${n} stages · hover, tap or use the arrow keys`}
              </p>
            </div>

            {/* The same stages, ranked by share, as the legend and a second way in. */}
            <ul className="-mx-2 grid gap-0.5 @container sm:grid-cols-1" aria-label="Stages">
              {stages.map((s, i) => {
                const w = weight(s);
                const share = total > 0 ? (w / total) * 100 : 0;
                const sw = swatch(s.stage, i, n);
                const on = stage === s.stage;
                return (
                  <li key={s.stage}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => onStage(on ? null : s.stage)}
                      className={`grid min-h-11 w-full cursor-pointer grid-cols-[0.75rem_minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl px-2 py-1.5 text-left transition-colors duration-200 hover:bg-hover ${FOCUS} ${on ? "bg-hover" : ""}`}
                    >
                      <span aria-hidden="true" className={`h-3 w-3 rounded-[4px] ${sw.className}`} style={sw.style} />
                      <span className="min-w-0">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="truncate text-sm font-semibold text-ink">{s.stage}</span>
                          <span className="shrink-0 text-xs tabular-nums text-ink/70">
                            <span className="font-semibold text-ink">{count(s.count)}</span>
                            {!restricted && (s.value > 0 ? <> · <span title={fullMoney(s.value, currency)}>{compactMoney(s.value, currency)}</span></> : <> · <span className="text-ink/60">not priced yet</span></>)}
                          </span>
                        </span>
                        <span aria-hidden="true" className="mt-1.5 block h-1 overflow-hidden rounded-full bg-ink/[0.07]">
                          <span className={`block h-full rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none ${sw.className}`} style={{ width: `${share}%`, ...sw.style }} />
                        </span>
                      </span>
                      <span className="w-12 text-right text-xs font-semibold tabular-nums text-ink/70">{w > 0 ? pct1(share) : "–"}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>

      {/* Drill-down: the stage summary and the matters. Selecting a stage filters this list. */}
      <div className="border-t border-border/60" aria-live="polite">
        {selected && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-hover px-5 py-3 sm:px-6">
            <p className="text-sm text-ink">
              <span className="font-semibold">{selected.stage}</span>
              <span className="text-ink/70"> · {count(selected.count)} matters{!restricted && selected.value > 0 ? ` · ${compactMoney(selected.value, currency)} priced` : ""}</span>
            </p>
            <div className="flex items-center gap-1">
              <Link href="/pricing-requests" className={`inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-xs font-semibold text-ink hover:bg-hover sm:min-h-8 ${FOCUS}`}>
                Open pricing requests <HiOutlineArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <button type="button" onClick={() => onStage(null)} className={`inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-full px-3 text-xs font-semibold text-ink/70 hover:text-ink sm:min-h-8 sm:min-w-0 ${FOCUS}`}>
                <HiX className="h-3.5 w-3.5" aria-hidden="true" /> Clear
              </button>
            </div>
          </div>
        )}
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-4 sm:px-6">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/60">Recently moved</p>
          <span className="text-[11px] font-semibold tabular-nums text-ink/60">{shown.length} highlighted</span>
        </div>
        {shown.length === 0 ? (
          <p className="px-5 pb-6 pt-2 text-sm text-ink/60 sm:px-6">
            {selected
              ? `None of the highlighted matters are in ${selected.stage}. The firm has ${count(selected.count)} at this stage.`
              : "No matters have moved recently."}
          </p>
        ) : (
          <div className="rates-scrollable max-h-[26rem] overflow-y-auto overscroll-contain" tabIndex={0} role="region" aria-label="Recently moved matters">
            <div aria-hidden="true" className="sticky top-0 z-10 hidden grid-cols-[minmax(0,2.4fr)_7.5rem_6rem_minmax(0,1.2fr)_4.5rem] gap-3 border-y border-border/60 bg-surface/95 px-6 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-ink/60 backdrop-blur @xl:grid">
              <span>Matter</span><span>Stage</span><span>Value</span><span>Owner</span><span className="text-right">Updated</span>
            </div>
            <ul className="divide-y divide-border/40">
              {shown.map((m) => {
                const i = stages.findIndex((s) => s.stage === m.stage);
                const sw = swatch(m.stage, Math.max(0, i), n);
                return (
                  <li key={m.id} className="grid gap-x-3 gap-y-1.5 px-5 py-3.5 transition-colors duration-200 hover:bg-hover/60 sm:px-6 @xl:grid-cols-[minmax(0,2.4fr)_7.5rem_6rem_minmax(0,1.2fr)_4.5rem] @xl:items-center">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold tracking-tight text-ink" title={m.title}>{m.title}</p>
                      <p className="mt-0.5 truncate text-[11px] text-ink/60">{m.client}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 @xl:contents">
                      <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-field px-2.5 py-1 text-[11px] font-semibold text-ink/80">
                        <span aria-hidden="true" className={`h-2 w-2 rounded-full ${sw.className}`} style={sw.style} />
                        {m.stage}
                      </span>
                      <span className="text-sm font-semibold tabular-nums text-ink"><MatterValue value={m.value} currency={currency} /></span>
                      <span className={`text-xs @xl:truncate ${m.owner === "Unassigned" ? "text-ink/60 italic" : "text-ink/80"}`}>{m.owner}</span>
                      <span className="text-[11px] text-ink/60 @xl:text-right @xl:ml-0">{m.updated}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
