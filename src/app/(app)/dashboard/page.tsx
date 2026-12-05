"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import {
  FeesTrendChart,
  MarginWinRateChart,
  PipelineStagesChart,
  PracticeMixChart,
} from "@/modules/dashboard/charts";
import { useFirmDashboard } from "@/modules/dashboard/useFirmDashboard";
import { DashboardSkeleton } from "@/modules/dashboard/DashboardSkeleton";
import { LoadError } from "@/components/ui/Skeleton";
import { WorkspaceDashboard } from "@/modules/dashboard/WorkspaceDashboard";
import { LiveBookCard } from "@/modules/dashboard/LiveBookCard";
import { ThisWeekCard } from "@/modules/dashboard/ThisWeekCard";
import { canViewFirmDashboard } from "@/lib/utils/dashboardAccess";
import { HiOutlineArrowRight, HiOutlineScale } from "react-icons/hi";

function greetingForHour(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default function DashboardPage() {
  const { user } = useAuth();
  // The greeting uses the person's full name, not only the first.
  const firstName = [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "there";
  const greeting = greetingForHour(new Date().getHours());
  const today = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  const roles = user?.roles || [];
  const isPartner =
    roles.includes("PARTNER") &&
    !roles.includes("ADMIN") &&
    !roles.includes("SUPER_ADMIN");

  const firmMetrics = !!user && canViewFirmDashboard(user.roles, user.permissions);
  const { data, loading, error, reload } = useFirmDashboard(firmMetrics);

  if (user && !firmMetrics) {
    return <WorkspaceDashboard firstName={firstName} greeting={greeting} today={today} permissions={user.permissions} />;
  }

  if (loading || !user) {
    return <DashboardSkeleton />;
  }

  if (error || !data) {
    return <LoadError title="Firm overview unavailable" message={error} onRetry={() => void reload()} className="min-h-[60vh] max-w-[1400px]" />;
  }

  const { kpis, trend, stages, practices, liveMatters, snapshot, firmName, currency, restricted } = data;
  // Says what the figures are, and when. It used to read "Live overview - demo data" on a
  // screen that was exactly that.
  const asOf = !data.hasData
    ? "No priced matters yet"
    : restricted
      ? "Live · proposal activity"
      : `Live · ${currency} · year to date`;

  return (
    <div className="relative min-h-full pb-12">
      <div
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          background:
            "radial-gradient(ellipse 70% 40% at 15% 0%, rgba(10,10,10,0.05), transparent 55%)",
        }}
      />

      {/* No opacity-from-zero entrance animation here or on the KPI cards: the content stayed
          invisible wherever the animation clock does not advance (a background or hidden tab,
          a headless capture), so the dashboard read as blank with all of its data loaded. */}
      <div className="relative mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-5 pt-6 sm:gap-7 sm:px-8 sm:pt-8">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink/60">
              {firmName} · {today}
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              {greeting}, {firstName}
            </h1>
            <p className="mt-1.5 text-sm text-ink/60">
              {isPartner
                ? "Your client relationships, approvals, and live rate negotiations."
                : "Firm overview — everything in motion across pricing and BD."}
            </p>
          </div>
          <p className="shrink-0 text-[11px] font-semibold text-ink/60">{asOf}</p>
        </header>

        {isPartner && (
          <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <Link
              href="/negotiations"
              className="group flex items-start gap-4 rounded-[2rem] border border-border/70 bg-surface p-5 transition-colors hover:border-ink/20"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-ink text-canvas">
                <HiOutlineScale className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">
                  Rate negotiations
                </p>
                <h2 className="mt-1 text-base font-semibold tracking-tight text-ink">
                  Advise, counter, and close with clients
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-ink/60">
                  Open live proposals, use the negotiation advisor, and protect
                  margin while you keep the relationship warm.
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-ink transition-all group-hover:gap-2">
                  Open negotiations
                  <HiOutlineArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
            <Link
              href="/approvals"
              className="group flex items-start gap-4 rounded-[2rem] border border-border/70 bg-field/80 p-5 transition-colors hover:border-ink/20"
            >
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">
                  Pricing approvals
                </p>
                <h2 className="mt-1 text-base font-semibold tracking-tight text-ink">
                  Scenarios waiting on your decision
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-ink/60">
                  Review preferred scenarios before they go out as client fee
                  proposals.
                </p>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-ink transition-all group-hover:gap-2">
                  Open approvals
                  <HiOutlineArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          </section>
        )}

        <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {kpis.map((kpi) => (
            <article
              key={kpi.id}
              className="rounded-[2rem] border border-border/70 bg-surface p-4"
            >
              <p className="text-[10px] font-bold uppercase leading-tight tracking-[0.11em] text-ink/60">
                {kpi.label}
              </p>
              <p className="mt-2 text-xl font-semibold tracking-tight text-ink tabular-nums sm:text-2xl">
                {kpi.value}
              </p>
              <p
                className={`mt-1.5 text-[11px] font-semibold ${
                  kpi.delta === null
                    ? "text-ink/60"
                    : kpi.positive
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-amber-700 dark:text-amber-400"
                }`}
              >
                {kpi.delta ?? "no prior period"}
              </p>
              <p className="mt-1 text-[10px] leading-snug text-ink/60">{kpi.caption}</p>
            </article>
          ))}
        </section>

        {/* Fee and margin views are firm-wide financials, which a CRM-restricted viewer is not
            shown. The server omits the data; the panels come out with it rather than rendering
            empty axes that look like a firm with no revenue. */}
        {!restricted && (
          <div className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-12">
            <section className="rounded-[2rem] border border-border/70 bg-surface p-5 sm:p-6 xl:col-span-7">
              <FeesTrendChart data={trend} currency={currency} />
            </section>
            <section className="rounded-[2rem] border border-border/70 bg-surface p-5 sm:p-6 xl:col-span-5">
              <MarginWinRateChart data={trend} />
            </section>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-12">
          <section className={`rounded-[2rem] border border-border/70 bg-surface p-5 sm:p-6 ${restricted ? "xl:col-span-12" : "xl:col-span-5"}`}>
            <PipelineStagesChart data={stages} currency={currency} />
          </section>
          {!restricted && (
            <section className="rounded-[2rem] border border-border/70 bg-surface p-5 sm:p-6 xl:col-span-7">
              <PracticeMixChart data={practices} currency={currency} />
            </section>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
          <LiveBookCard matters={liveMatters} currency={currency} restricted={restricted} />

          <ThisWeekCard snapshot={snapshot} />
        </div>
      </div>
    </div>
  );
}
