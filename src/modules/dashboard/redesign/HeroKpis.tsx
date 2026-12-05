"use client";

import Link from "next/link";
import { HiArrowSmDown, HiArrowSmUp } from "react-icons/hi";
import type { DashboardKpi, TrendPoint } from "../useFirmDashboard";
import { CARD, CountUp, FOCUS, Sparkline } from "./ui";

/** Which monthly series, if any, backs each KPI's sparkline. Only real series: no series, no sparkline. */
const SERIES: Record<string, keyof Pick<TrendPoint, "feesWon" | "pipeline" | "marginPct" | "winRate">> = {
  won: "feesWon",
  pipeline: "pipeline",
  margin: "marginPct",
  winRate: "winRate",
};

/** Where a KPI without a monthly series drills to. */
const LINKS: Record<string, string> = { priced: "/pricing-requests", cycle: "/analytics" };

const SIGNED = /^[+\-−]/;

function Delta({ kpi }: { kpi: DashboardKpi }) {
  if (kpi.delta === null) return <span className="text-[11px] font-semibold text-ink/60">no prior period</span>;
  // "48 matters" is a count, not a change, so it carries no good/bad colour.
  if (!SIGNED.test(kpi.delta)) return <span className="text-[11px] font-semibold text-ink/60">{kpi.delta}</span>;
  const up = !kpi.delta.startsWith("-") && !kpi.delta.startsWith("−");
  const Arrow = up ? HiArrowSmUp : HiArrowSmDown;
  const tone = kpi.positive
    ? "bg-emerald-600/10 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300"
    : "bg-amber-600/10 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300";
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${tone}`}>
      <Arrow className="h-3.5 w-3.5" aria-hidden="true" />
      {kpi.delta}
      <span className="sr-only">{kpi.positive ? ", favourable" : ", needs attention"}</span>
    </span>
  );
}

/**
 * The summary band. A horizontal scroll-snap rail on a phone, a grid from there up. Each tile
 * drills down: those with a monthly series focus its chart (the choice lives in the URL), the
 * others open the list they are counted from.
 */
export function HeroKpis({ kpis, trend, focus, onFocus, showTrend }: {
  kpis: DashboardKpi[];
  trend: TrendPoint[];
  focus: string | null;
  onFocus: (id: string) => void;
  showTrend: boolean;
}) {
  return (
    <section aria-label="Key figures" className="@container">
      <ul className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scroll-padding-inline:1.25rem] [scrollbar-width:none] sm:-mx-8 sm:px-8 @md:mx-0 @md:grid @md:grid-cols-2 @md:overflow-visible @md:p-0 @2xl:grid-cols-3 @6xl:grid-cols-6 [&::-webkit-scrollbar]:hidden">
        {kpis.map((kpi) => {
          const key = SERIES[kpi.id];
          const values = showTrend && key ? trend.map((t) => t[key]) : [];
          const partial = trend.length > 0 && trend[trend.length - 1].partial;
          const body = (
            <>
              <p className="truncate text-[10px] font-bold uppercase tracking-[0.11em] text-ink/60">{kpi.label}</p>
              <p className="mt-2 text-[1.75rem] font-semibold leading-none tracking-tight text-ink">
                <CountUp text={kpi.value} />
              </p>
              <div className="mt-2.5 flex min-h-6 items-center justify-between gap-2">
                <Delta kpi={kpi} />
              </div>
              <div className="mt-2 h-8">{values.length > 1 && <Sparkline values={values} partialLast={partial} />}</div>
              <p className="mt-2 truncate text-[11px] text-ink/60">{kpi.caption}</p>
            </>
          );
          const cls = `group block h-full w-full cursor-pointer p-4 text-left transition-[transform,box-shadow,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-ink/25 motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${CARD} ${FOCUS} ${focus === kpi.id ? "border-ink/40 ring-1 ring-ink/30" : ""}`;
          return (
            <li key={kpi.id} className="min-w-0 shrink-0 basis-[72%] snap-start sm:basis-[44%] @md:basis-auto">
              {key && showTrend ? (
                <button type="button" className={cls} onClick={() => onFocus(kpi.id)} aria-pressed={focus === kpi.id} aria-label={`${kpi.label}: ${kpi.value}. Show trend`}>
                  {body}
                </button>
              ) : (
                <Link href={LINKS[kpi.id] ?? "/analytics"} className={cls} aria-label={`${kpi.label}: ${kpi.value}. Open detail`}>
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
