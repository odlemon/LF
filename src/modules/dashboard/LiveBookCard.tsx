"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { HiOutlineArrowRight } from "react-icons/hi";
import { Drawer } from "@/components/ui/Drawer";
import type { LiveMatter } from "./useFirmDashboard";

/**
 * Stage colour system. In-flight stages step down an ink ramp (one accent, no new palette); only the two outcomes that
 * mean something carry a semantic colour: Won is good, Lost is a warning. Withdrawn is deliberately quiet.
 */
const STAGE_ORDER = ["Intake", "Scope locked", "Pricing", "Partner", "Client", "Won", "Lost", "Withdrawn"];
const STAGE_FILL: Record<string, string> = {
  Intake: "bg-ink/20",
  "Scope locked": "bg-ink/35",
  Pricing: "bg-ink/50",
  Partner: "bg-ink/70",
  Client: "bg-ink/90",
  Won: "bg-emerald-600 dark:bg-emerald-500",
  Lost: "bg-amber-600 dark:bg-amber-500",
  Withdrawn: "bg-ink/10",
};
const fillFor = (stage: string) => STAGE_FILL[stage] ?? "bg-ink/30";
const stageRank = (stage: string) => {
  const i = STAGE_ORDER.indexOf(stage);
  return i === -1 ? STAGE_ORDER.length : i;
};

function StageChip({ stage }: { stage: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-field px-2.5 py-1 text-[11px] font-semibold text-ink/75">
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${fillFor(stage)}`} />
      {stage}
    </span>
  );
}

function initialsOf(name: string) {
  if (!name || name === "Unassigned") return "–";
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

function Avatar({ name }: { name: string }) {
  const unassigned = !name || name === "Unassigned";
  return (
    <span
      aria-hidden="true"
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${unassigned ? "border border-dashed border-border text-ink/50" : "bg-ink text-canvas"}`}
    >
      {initialsOf(name)}
    </span>
  );
}

function formatValue(value: number | null, currency: string) {
  if (value == null) return null;
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
  } catch {
    return value.toLocaleString("en-US", { maximumFractionDigits: 0 });
  }
}

const STAGE_PARAM = "stage";

/** The stage filter lives in the URL (?stage=) so a filtered view can be shared and Back undoes it. */
function useStageParam() {
  const [stage, setStage] = useState<string | null>(null);
  useEffect(() => {
    const read = () => setStage(new URLSearchParams(window.location.search).get(STAGE_PARAM));
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);
  const update = useCallback((next: string | null) => {
    const url = new URL(window.location.href);
    if (next) url.searchParams.set(STAGE_PARAM, next);
    else url.searchParams.delete(STAGE_PARAM);
    window.history.pushState(window.history.state, "", url);
    setStage(next);
  }, []);
  return [stage, update] as const;
}

export function LiveBookCard({ matters, currency, restricted }: { matters: LiveMatter[]; currency: string; restricted: boolean }) {
  const [stageParam, setStage] = useStageParam();
  const [openId, setOpenId] = useState<string | null>(null);

  const segments = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of matters) counts.set(m.stage, (counts.get(m.stage) ?? 0) + 1);
    return [...counts.entries()].map(([stage, count]) => ({ stage, count })).sort((a, b) => stageRank(a.stage) - stageRank(b.stage));
  }, [matters]);

  // A stale or hand-typed ?stage= that matches nothing is ignored rather than showing an empty list.
  const stage = stageParam && segments.some((s) => s.stage === stageParam) ? stageParam : null;
  const visible = stage ? matters.filter((m) => m.stage === stage) : matters;
  const open = matters.find((m) => m.id === openId) ?? null;
  const total = matters.length;

  return (
    <section
      aria-labelledby="live-book-title"
      className="@container flex flex-col overflow-hidden rounded-[2rem] border border-border/70 bg-surface lg:col-span-8 lg:min-h-[28rem] lg:[contain:size]"
    >
      <div className="flex items-end justify-between gap-3 border-b border-border/60 px-5 py-4 sm:px-6">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/60">Live book</p>
          <h2 id="live-book-title" className="mt-1 text-base font-semibold tracking-tight text-ink">
            Matters moving across the firm
          </h2>
        </div>
        <span className="shrink-0 whitespace-nowrap text-[11px] font-semibold tabular-nums text-ink/60">{total} highlighted</span>
      </div>

      {total === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-14 text-center">
          <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-field text-ink/40">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M4 7h16M4 12h10M4 17h6" /></svg>
          </span>
          <p className="text-sm font-semibold text-ink">No matters are moving right now</p>
          <p className="max-w-xs text-xs leading-relaxed text-ink/60">New pricing requests and scenarios appear here as soon as they start moving.</p>
        </div>
      ) : (
        <>
          {/* Overview: how the highlighted matters split across stages. The legend filters the list. */}
          <div className="border-b border-border/50 px-5 py-4 sm:px-6">
            <div
              role="img"
              aria-label={`Highlighted matters by stage: ${segments.map((s) => `${s.count} ${s.stage}`).join(", ")}`}
              className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full"
            >
              {segments.map((s) => (
                <span
                  key={s.stage}
                  style={{ flexGrow: s.count }}
                  className={`min-w-1.5 basis-0 transition-opacity duration-200 motion-reduce:transition-none ${fillFor(s.stage)} ${stage && stage !== s.stage ? "opacity-25" : ""}`}
                />
              ))}
            </div>
            <ul className="-mx-5 mt-3 flex snap-x snap-mandatory gap-2 overflow-x-auto px-5 pb-1 rates-scrollable sm:-mx-6 sm:px-6 @xl:flex-wrap @xl:overflow-visible">
              <li className="snap-start">
                <button
                  type="button"
                  aria-pressed={stage === null}
                  onClick={() => setStage(null)}
                  className={`inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-ink @xl:min-h-9 ${stage === null ? "border-ink bg-ink text-canvas" : "border-border text-ink/70 hover:border-ink/30 hover:bg-hover/60"}`}
                >
                  All <span className="tabular-nums opacity-70">{total}</span>
                </button>
              </li>
              {segments.map((s) => {
                const on = stage === s.stage;
                return (
                  <li key={s.stage} className="snap-start">
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => setStage(on ? null : s.stage)}
                      className={`inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-ink @xl:min-h-9 ${on ? "border-ink bg-field text-ink" : "border-border text-ink/70 hover:border-ink/30 hover:bg-hover/60"}`}
                    >
                      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${fillFor(s.stage)}`} />
                      {s.stage} <span className="tabular-nums text-ink/50">{s.count}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Drill-down: a scrollable list with a sticky header; a row opens the matter. */}
          <div
            role="region"
            aria-label={stage ? `${stage} matters` : "Highlighted matters"}
            tabIndex={0}
            className="rates-scrollable max-h-[26rem] min-h-0 flex-1 lg:max-h-none overflow-y-auto overscroll-contain focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink"
          >
            <div
              aria-hidden="true"
              className="sticky top-0 z-10 hidden grid-cols-[minmax(0,1fr)_7rem_6rem_1.75rem_4.5rem] @3xl:grid-cols-[minmax(0,1fr)_7rem_6rem_minmax(0,9rem)_4.5rem] items-center gap-3 border-b border-border/50 bg-surface px-5 py-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-ink/60 sm:px-6 @xl:grid"
            >
              <span>Matter</span>
              <span>Stage</span>
              <span className="text-right">Value</span>
              <span><span className="@3xl:hidden sr-only">Owner</span><span className="hidden @3xl:inline">Owner</span></span>
              <span className="text-right">Updated</span>
            </div>
            <ul className="divide-y divide-border/40">
              {visible.map((m) => {
                const value = formatValue(m.value, currency);
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => setOpenId(m.id)}
                      aria-haspopup="dialog"
                      aria-label={`${m.title}, ${m.client}, stage ${m.stage}${value ? `, value ${value}` : ""}, owner ${m.owner}, updated ${m.updated}. Open details`}
                      className="group grid min-h-14 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-5 py-3.5 text-left transition-colors duration-150 hover:bg-hover/60 focus:outline-none focus-visible:bg-hover/60 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ink sm:px-6 @xl:grid-cols-[minmax(0,1fr)_7rem_6rem_1.75rem_4.5rem] @xl:gap-y-0 @3xl:grid-cols-[minmax(0,1fr)_7rem_6rem_minmax(0,9rem)_4.5rem]"
                    >
                      <span className="min-w-0 @max-xl:col-start-1 @max-xl:row-start-1">
                        <span className="block truncate text-sm font-semibold tracking-tight text-ink">{m.title}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-ink/60">{m.client}</span>
                      </span>
                      <span className="justify-self-start @xl:justify-self-auto @max-xl:col-start-1 @max-xl:row-start-2"><StageChip stage={m.stage} /></span>
                      <span className="text-right text-sm font-semibold tabular-nums text-ink @max-xl:col-start-2 @max-xl:row-start-1" title={m.value != null ? String(m.value) : undefined}>
                        {value ?? <span className="text-ink/40" aria-label="No value yet">—</span>}
                      </span>
                      <span className="flex min-w-0 items-center gap-2 @max-xl:col-start-2 @max-xl:row-start-2 @max-xl:justify-self-end">
                        <Avatar name={m.owner} />
                        <span className="truncate text-xs text-ink/70 hidden @3xl:inline">{m.owner}</span>
                      </span>
                      <span className="text-right text-[11px] tabular-nums text-ink/60 @max-xl:col-span-2 @max-xl:row-start-3 @max-xl:text-left">{m.updated}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {visible.length === 0 && <p className="px-6 py-10 text-center text-sm text-ink/60">No highlighted matters at this stage.</p>}
          </div>
        </>
      )}

      <Drawer
        isOpen={open !== null}
        onClose={() => setOpenId(null)}
        title={open?.title ?? "Matter"}
        description={open?.client}
        size="md"
      >
        {open && <MatterDetail matter={open} value={formatValue(open.value, currency)} restricted={restricted} onFilter={(s) => { setStage(s); setOpenId(null); }} />}
      </Drawer>
    </section>
  );
}

function MatterDetail({ matter, value, restricted, onFilter }: { matter: LiveMatter; value: string | null; restricted: boolean; onFilter: (stage: string) => void }) {
  const rows: [string, ReactNode][] = [
    ["Client", matter.client],
    ["Stage", <StageChip key="s" stage={matter.stage} />],
    ["Value", value ? <span className="tabular-nums">{value}</span> : <span className="text-ink/60">{restricted ? "Not shown for your role" : "No priced scenario yet"}</span>],
    ["Owner", <span key="o" className="inline-flex items-center gap-2"><Avatar name={matter.owner} />{matter.owner}</span>],
    ["Last updated", matter.updated],
  ];
  return (
    <div className="flex flex-col gap-6 p-6">
      <dl className="divide-y divide-border/50 rounded-2xl border border-border/70">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-4 px-4 py-3.5">
            <dt className="text-xs font-medium text-ink/60">{k}</dt>
            <dd className="text-right text-sm font-semibold text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-2">
        <Link
          href={`/pricing-requests/${matter.id}`}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-canvas transition-opacity duration-150 hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
        >
          Open pricing request <HiOutlineArrowRight className="h-4 w-4" />
        </Link>
        <button
          type="button"
          onClick={() => onFilter(matter.stage)}
          className="inline-flex min-h-11 items-center justify-center rounded-full border border-border px-5 text-sm font-semibold text-ink transition-colors duration-150 hover:bg-hover/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-ink"
        >
          Show all {matter.stage} matters in the live book
        </button>
      </div>
    </div>
  );
}
