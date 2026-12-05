"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect } from "react";
import { HiOutlineArrowRight, HiOutlineScale, HiOutlineUsers } from "react-icons/hi";
import type { FirmDashboard } from "../useFirmDashboard";
import { HeroKpis } from "./HeroKpis";
import { LiveBook, type BookMode } from "./LiveBook";
import { ThisWeek } from "./ThisWeek";
import { FeesTrend, PracticeMix, QualityTrend } from "./Trends";
import { CARD, FOCUS, usePrefersReducedMotion } from "./ui";

/**
 * The firm dashboard as one composition: a sticky header with the page controls, the summary band,
 * the live book beside this week, then the trends and the practice mix. Drill-down state (the
 * focused KPI, the selected stage, the bar's measure) lives in the URL, so it survives a reload,
 * can be shared, and the back button undoes it.
 */
export function DashboardView({ data, greeting, firstName, today, asOf, isPartner }: {
  data: FirmDashboard;
  greeting: string;
  firstName: string;
  today: string;
  asOf: string;
  isPartner: boolean;
}) {
  const { kpis, trend, stages, practices, liveMatters, snapshot, firmName, currency, restricted } = data;
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const reduced = usePrefersReducedMotion();

  const stageParam = params.get("stage");
  const stage = stageParam && stages.some((s) => s.stage === stageParam) ? stageParam : null;
  const mode: BookMode = params.get("mode") === "value" ? "value" : "count";
  const focus = params.get("focus");

  const update = useCallback(
    (patch: Record<string, string | null>, push: boolean) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v === null) next.delete(k);
        else next.set(k, v);
      }
      const qs = next.toString();
      const url = qs ? `${pathname}?${qs}` : pathname;
      if (push) router.push(url, { scroll: false });
      else router.replace(url, { scroll: false });
    },
    [params, pathname, router],
  );

  // A KPI chosen in the band brings its chart into view.
  useEffect(() => {
    if (!focus) return;
    const target = document.getElementById(focus === "won" || focus === "pipeline" ? "trend-fees" : "trend-quality");
    target?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
  }, [focus, reduced]);

  const jumpToClient = () => {
    const lens = document.getElementById("client-lens");
    lens?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
    window.setTimeout(() => lens?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true }), reduced ? 0 : 350);
  };

  const showTrend = !restricted && trend.length > 1;
  const initialSeries = focus === "won" ? "won" : focus === "pipeline" ? "pipeline" : "both";

  return (
    <div className="sticky-header-page relative min-h-full pb-12">
      <div className="@container mx-auto w-full max-w-[1600px]">
        <header className="sticky top-16 z-20 flex items-center justify-between gap-3 border-b border-border/60 bg-canvas/85 px-5 py-3 backdrop-blur-md sm:px-8">
          <div className="min-w-0">
            <p className="truncate text-[10px] font-bold uppercase tracking-[0.18em] text-ink/60">{firmName} · {today}</p>
            <h1 className="truncate text-xl font-semibold tracking-tight text-ink sm:text-2xl">{greeting}, {firstName}</h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden rounded-full border border-border bg-surface px-3 py-1.5 text-[11px] font-semibold text-ink/70 @2xl:inline-flex">{asOf}</span>
            <button
              type="button"
              onClick={jumpToClient}
              className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-on-primary transition-opacity duration-200 hover:opacity-90 @lg:min-h-9 ${FOCUS}`}
            >
              <HiOutlineUsers className="h-4 w-4" aria-hidden="true" />
              <span className="hidden @lg:inline">Client first pass</span>
              <span className="@lg:hidden">Client</span>
            </button>
          </div>
        </header>

        <div className="flex flex-col gap-5 px-5 pt-5 sm:gap-6 sm:px-8 sm:pt-6">
          <p className="text-sm text-ink/60">
            {isPartner ? "Your client relationships, approvals, and live rate negotiations." : "Firm overview — everything in motion across pricing and BD."}
            <span className="@2xl:hidden"> {asOf}.</span>
          </p>

          {isPartner && (
            <section aria-label="Partner shortcuts" className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <Link href="/negotiations" className={`group flex items-center gap-4 p-4 transition-colors duration-200 hover:border-ink/25 ${CARD} ${FOCUS}`}>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-ink text-on-primary"><HiOutlineScale className="h-5 w-5" aria-hidden="true" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold tracking-tight text-ink">Rate negotiations</span>
                  <span className="block text-xs text-ink/60">Advise, counter, and close with clients</span>
                </span>
                <HiOutlineArrowRight className="h-4 w-4 shrink-0 text-ink/60 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <Link href="/approvals" className={`group flex items-center gap-4 p-4 transition-colors duration-200 hover:border-ink/25 ${CARD} ${FOCUS}`}>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold tracking-tight text-ink">Pricing approvals</span>
                  <span className="block text-xs text-ink/60">Scenarios waiting on your decision</span>
                </span>
                <HiOutlineArrowRight className="h-4 w-4 shrink-0 text-ink/60 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </section>
          )}

          {!data.hasData && (
            <section role="status" className={`flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between ${CARD}`}>
              <div>
                <p className="text-sm font-semibold text-ink">No priced matters yet</p>
                <p className="mt-1 text-sm text-ink/60">Fees, pipeline and win rate fill in as soon as the first matter is priced. The counts below are live.</p>
              </div>
              <Link href="/pricing-requests" className={`inline-flex min-h-11 items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-on-primary ${FOCUS}`}>
                Open pricing requests <HiOutlineArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </section>
          )}

          <HeroKpis kpis={kpis} trend={trend} focus={focus} onFocus={(id) => update({ focus: focus === id ? null : id }, true)} showTrend={showTrend} />

          {/* Fee and margin views are firm-wide financials, which a CRM-restricted viewer is not shown. The server omits the data; the panels come out with it rather than rendering empty axes. */}
          <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @4xl:grid-cols-12 sm:gap-5">
            <div className="min-w-0 @2xl:col-span-2 @4xl:col-span-8">
              <LiveBook
                stages={stages}
                matters={liveMatters}
                currency={currency}
                restricted={restricted}
                stage={stage}
                mode={mode}
                onStage={(s) => update({ stage: s }, true)}
                onMode={(m) => update({ mode: m === "count" ? null : m }, false)}
              />
            </div>
            <div className="min-w-0 @2xl:col-span-2 @4xl:col-span-4">
              <ThisWeek snapshot={snapshot} />
            </div>

            {!restricted && (
              <>
                <div className="min-w-0 @2xl:col-span-2 @4xl:col-span-7">
                  <FeesTrend key={focus ?? "none"} data={trend} currency={currency} initial={initialSeries} focused={focus === "won" || focus === "pipeline"} />
                </div>
                <div className="min-w-0 @2xl:col-span-1 @4xl:col-span-5">
                  <QualityTrend data={trend} focused={focus === "margin" || focus === "winRate"} />
                </div>
                <div className="min-w-0 @2xl:col-span-1 @4xl:col-span-12">
                  <PracticeMix data={practices} currency={currency} />
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
