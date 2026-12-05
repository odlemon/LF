"use client";

import { useState } from "react";
import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { PracticePoint, TrendPoint } from "../useFirmDashboard";
import { Tabs } from "@/components/ui/Tabs";
import { compactMoney, count, fullMoney, pct1 } from "./format";
import { CARD, SectionHeader } from "./ui";

const TICK = { fill: "currentColor", fillOpacity: 0.6, fontSize: 11, fontWeight: 600 };
const GRID = "currentColor";

type Entry = { name?: string | number; value?: unknown; color?: string };
function Tip({ active, payload, label, fmt, partialMonths }: { active?: boolean; payload?: readonly Entry[]; label?: string | number; fmt: (e: Entry) => string; partialMonths: string[] }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border bg-surface px-3.5 py-2.5 text-ink shadow-[0_12px_32px_rgba(0,0,0,0.14)]">
      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-ink/60">
        {label}{partialMonths.includes(String(label)) ? " · month to date" : ""}
      </p>
      <ul className="space-y-1">
        {payload.map((e, i) => (
          <li key={i} className="flex items-center gap-2 text-xs">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: e.color }} />
            <span className="text-ink/70">{e.name}</span>
            <span className="ml-auto pl-3 font-semibold tabular-nums">{fmt(e)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A visually hidden table with the same numbers, so the chart is not the only way to read them. */
function DataTable({ caption, head, rows }: { caption: string; head: string[]; rows: string[][] }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
    </table>
  );
}

export function FeesTrend({ data, currency, initial = "both", focused }: { data: TrendPoint[]; currency: string; initial?: "both" | "won" | "pipeline"; focused: boolean }) {
  const [series, setSeries] = useState<"both" | "won" | "pipeline">(initial);
  const partialMonths = data.filter((d) => d.partial).map((d) => d.month);
  return (
    <section id="trend-fees" aria-labelledby="fees-title" className={`${CARD} h-full scroll-mt-28 p-5 transition-shadow duration-300 sm:p-6 ${focused ? "ring-1 ring-ink/30" : ""}`}>
      <SectionHeader
        id="fees-title"
        eyebrow="Commercial trend"
        title="Fees won vs active pipeline"
        aside={<Tabs tabs={[{ id: "both", label: "Both" }, { id: "won", label: "Fees won" }, { id: "pipeline", label: "Pipeline" }]} activeId={series} onChange={setSeries} />}
      />
      <div className="mt-4 h-60 w-full text-ink sm:h-72" role="img" aria-label={`Monthly fees won and pipeline in ${currency}. A table of the figures follows.`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="fees-won-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="currentColor" stopOpacity={0.22} /><stop offset="100%" stopColor="currentColor" stopOpacity={0} /></linearGradient>
              <linearGradient id="fees-pipe-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="currentColor" stopOpacity={0.08} /><stop offset="100%" stopColor="currentColor" stopOpacity={0} /></linearGradient>
            </defs>
            <CartesianGrid stroke={GRID} strokeOpacity={0.07} vertical={false} />
            <XAxis dataKey="month" axisLine={false} tickLine={false} tick={TICK} dy={8} />
            <YAxis axisLine={false} tickLine={false} tick={TICK} width={52} tickFormatter={(v: number) => compactMoney(v, currency)} />
            <Tooltip content={(p) => <Tip {...p} partialMonths={partialMonths} fmt={(e) => fullMoney(Number(e.value ?? 0), currency)} />} />
            {(series === "both" || series === "pipeline") && (
              <Area type="monotone" dataKey="pipeline" name="Pipeline" stroke="currentColor" strokeOpacity={0.4} strokeWidth={2} fill="url(#fees-pipe-fill)" isAnimationActive={false} activeDot={{ r: 5, strokeWidth: 0, fill: "currentColor" }} />
            )}
            {(series === "both" || series === "won") && (
              <Area type="monotone" dataKey="feesWon" name="Fees won" stroke="currentColor" strokeWidth={2.5} fill="url(#fees-won-fill)" isAnimationActive={false} activeDot={{ r: 5, strokeWidth: 0, fill: "currentColor" }} />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <DataTable caption="Fees won and pipeline by month" head={["Month", "Fees won", "Pipeline"]} rows={data.map((d) => [d.month, fullMoney(d.feesWon, currency), fullMoney(d.pipeline, currency)])} />
      <p className="mt-2 text-[11px] text-ink/60">
        {currency}, by month{partialMonths.length ? ` · ${partialMonths.join(", ")} is month to date and not comparable with the full months` : ""} · hover or tap for the full figure
      </p>
    </section>
  );
}

export function QualityTrend({ data, focused }: { data: TrendPoint[]; focused: boolean }) {
  const partialMonths = data.filter((d) => d.partial).map((d) => d.month);
  const domain = (lo: number, hi: number): [(m: number) => number, (m: number) => number] => [(m) => Math.max(lo, Math.floor(m - 5)), (m) => Math.min(hi, Math.ceil(m + 5))];
  return (
    <section id="trend-quality" aria-labelledby="quality-title" className={`${CARD} h-full scroll-mt-28 p-5 transition-shadow duration-300 sm:p-6 ${focused ? "ring-1 ring-ink/30" : ""}`}>
      <SectionHeader id="quality-title" eyebrow="Quality" title="Margin & win rate" />
      <div className="mt-4 h-60 w-full text-ink sm:h-72" role="img" aria-label="Monthly average margin and win rate. A table of the figures follows.">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={GRID} strokeOpacity={0.07} vertical={false} />
            <XAxis dataKey="month" axisLine={false} tickLine={false} tick={TICK} dy={8} />
            <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={TICK} width={38} domain={domain(0, 100)} tickFormatter={(v: number) => `${v}%`} />
            <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tick={TICK} width={38} domain={domain(0, 100)} tickFormatter={(v: number) => `${v}%`} />
            <Tooltip content={(p) => <Tip {...p} partialMonths={partialMonths} fmt={(e) => pct1(Number(e.value ?? 0))} />} />
            <Line yAxisId="left" type="monotone" dataKey="marginPct" name="Avg margin" stroke="currentColor" strokeWidth={2.5} dot={false} isAnimationActive={false} activeDot={{ r: 5, strokeWidth: 0, fill: "currentColor" }} />
            <Line yAxisId="right" type="monotone" dataKey="winRate" name="Win rate" stroke="currentColor" strokeOpacity={0.45} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} activeDot={{ r: 5, strokeWidth: 0, fill: "currentColor" }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <DataTable caption="Margin and win rate by month" head={["Month", "Avg margin", "Win rate"]} rows={data.map((d) => [d.month, pct1(d.marginPct), pct1(d.winRate)])} />
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-medium text-ink/70">
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded-full bg-ink" /> Margin (left axis)</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-0 w-4 border-t-2 border-dashed border-ink/50" /> Win rate (right axis)</span>
      </div>
    </section>
  );
}

/** Won fees by practice, ranked. */
export function PracticeMix({ data, currency }: { data: PracticePoint[]; currency: string }) {
  const rows = [...data].sort((a, b) => b.fees - a.fees);
  const max = Math.max(1, ...rows.map((r) => r.fees));
  const total = rows.reduce((n, r) => n + r.fees, 0);
  return (
    <section aria-labelledby="practice-title" className={`${CARD} p-5 sm:p-6`}>
      <SectionHeader id="practice-title" eyebrow="Practice mix" title="Won fees by practice" aside={<span className="text-[11px] font-semibold tabular-nums text-ink/60" title={fullMoney(total, currency)}>{compactMoney(total, currency)} total · YTD accepted fees</span>} />
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-ink/60">No accepted fees by practice yet.</p>
      ) : (
        <ol className="rates-scrollable mt-4 max-h-[22rem] space-y-1 overflow-y-auto" aria-label="Practices ranked by won fees">
          {rows.map((r, i) => (
            <li key={r.name} className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl px-1 py-2" title={`${r.name}: ${fullMoney(r.fees, currency)} from ${count(r.matters)} matters`}>
              <span className="text-xs font-semibold tabular-nums text-ink/60">{i + 1}</span>
              <span className="min-w-0">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-sm font-semibold text-ink">{r.name}</span>
                  <span className="shrink-0 text-xs tabular-nums text-ink/70">{count(r.matters)} matters</span>
                </span>
                <span aria-hidden="true" className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-ink/[0.07]">
                  <span className="block h-full rounded-full bg-ink transition-[width] duration-500 ease-out motion-reduce:transition-none" style={{ width: `${(r.fees / max) * 100}%`, opacity: 0.85 - i * 0.08 > 0.3 ? 0.85 - i * 0.08 : 0.3 }} />
                </span>
              </span>
              <span className="w-16 text-right text-sm font-semibold tabular-nums text-ink">{compactMoney(r.fees, currency)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
