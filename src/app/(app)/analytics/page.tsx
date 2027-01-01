"use client";

import React, { useState } from "react";
import Link from "next/link";
import { HiChevronRight, HiOutlineTrendingUp } from "react-icons/hi";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/components/ui/EmptyState";
import { useAnalyticsScope } from "@/modules/analytics/useAnalyticsScope";
import {
  useFirmSummary,
  usePracticeAreaMarginRows,
  useTopClients,
} from "@/modules/analytics/hooks/useAnalytics";
import { PeriodFilter, defaultPeriod } from "@/modules/analytics/components/PeriodFilter";
import { AnalyticsExportButtons } from "@/modules/analytics/components/AnalyticsExportButtons";
import { KpiCard, PageSkeleton } from "@/modules/analytics/components/KpiCard";
import {
  formatMoney,
  formatPct,
  formatNumber,
  formatDays,
  formatDelta,
} from "@/modules/analytics/utils/format";
import type { PeriodParams } from "@/modules/analytics/types";
import { MeasuredOutcomesSection } from "@/modules/analytics/components/MeasuredOutcomesSection";
import { usePermission } from "@/hooks/usePermission";
import { PERMISSIONS } from "@/lib/utils/permissions";

export default function AnalyticsFirmHealthPage() {
  const { crmRestricted, firmWide } = useAnalyticsScope();
  const financeView = usePermission(PERMISSIONS.ANALYTICS_FINANCE_VIEW);
  const canSeeMeasured = firmWide || financeView;


  const [period, setPeriod] = useState<PeriodParams>(() => defaultPeriod());

  return (
    <div className="flex flex-col gap-8">
      {/* Header */}
      <div className="flex flex-col gap-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-ink tracking-tight">Analytics</h1>
            <p className="text-sm text-ink/60 mt-1">
              See fees won, projected margin, win rate and cycle time for the selected period. The billing
              outcomes section shows invoiced amounts and realisation from the outcome ledger.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PeriodFilter period={period} onChange={setPeriod} />
            <span className="hidden h-6 w-px bg-border sm:block" />
            <AnalyticsExportButtons period={period} />
          </div>
        </div>
      </div>

      {/* Firm health is firm-wide financial data the server refuses for CRM users. Those panels are left
          out for them (PT-33) instead of redirecting the whole page away, which made the Analytics link
          look broken; the views they can load stay one click away. */}
      {crmRestricted ? (
        <div className="rounded-[2rem] border border-border/70 bg-surface p-5">
          <p className="text-sm font-semibold text-ink">Firm-wide margins and revenue are limited to firm-wide roles.</p>
          <p className="mt-1 text-sm text-ink/60">Your role can use proposal performance and rate recommendations.</p>
          <div className="mt-3 flex flex-wrap gap-4">
            <Link href="/analytics/win-rate" className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline">
              Proposal performance & win rates <HiChevronRight className="w-3.5 h-3.5" />
            </Link>
            <Link href="/analytics/rate-recommendations" className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline">
              Rate recommendations <HiChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <FirmHealthPanels period={period} />
      )}

      {/* Stage 6: what billing outcomes measured, beside the projected-at-pricing figures above. */}
      {canSeeMeasured && <MeasuredOutcomesSection period={period} allowClientFilter />}
    </div>
  );
}

function FirmHealthPanels({ period }: { period: PeriodParams }) {
  const { data: summary, isLoading, error } = useFirmSummary(period);
  const { data: paRows, isLoading: paLoading } = usePracticeAreaMarginRows(period);
  // Top clients rely on per-client metrics — finance-sensitive, gated.
  const { data: topClients, isLoading: clientsLoading } = useTopClients(period);

  const prior = summary?.priorPeriod ?? null;

  return (
    <>
      {error && <Alert variant="error" message={error} />}

      {isLoading && !summary ? (
        <PageSkeleton />
      ) : summary && summary.hasData ? (
        <>
          {/* KPI row with YoY deltas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <KpiCard
              label="Fees won"
              value={formatMoney(summary.revenueBilled, true)}
              caption="Accepted preferred scenarios at quoted gross fees"
              delta={prior ? formatDelta(prior.revenueDeltaPct, "pct") : undefined}
              deltaValue={prior?.revenueDeltaPct}
            />
            <KpiCard
              label="Avg margin"
              value={formatPct(summary.avgMarginPct)}
              caption="Across priced work"
              delta={prior ? formatDelta(prior.marginDeltaPts, "pts") : undefined}
              deltaValue={prior?.marginDeltaPts}
            />
            <KpiCard
              label="Win rate"
              value={formatPct(summary.winRatePct, 0)}
              caption={`${summary.proposalsWon} of ${
                summary.proposalsDecided ?? summary.proposalsWon + summary.proposalsLost
              } proposals sent in period`}
              delta={prior ? formatDelta(prior.winRateDeltaPts, "pts") : undefined}
              deltaValue={prior?.winRateDeltaPts}
            />
            <KpiCard
              label="Avg proposal cycle"
              value={formatDays(summary.avgProposalDays)}
              caption="Sent → decision"
              delta={prior ? formatDelta(prior.proposalDaysDelta, "days") : undefined}
              deltaValue={prior?.proposalDaysDelta}
              invert
            />
            <KpiCard
              label="Matters priced"
              value={formatNumber(summary.mattersPriced)}
              caption={`${summary.proposalsSent} proposals sent`}
              delta={prior ? formatDelta(prior.mattersPricedDeltaPct, "count") : undefined}
              deltaValue={prior?.mattersPricedDeltaPct}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            {/* Practice-area margin list */}
            <div className="lg:col-span-3 bg-surface border border-border/70 rounded-[2rem] p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/60">
                    Profitability
                  </p>
                  <h3 className="mt-1 text-base font-semibold text-ink tracking-tight">
                    Practice area margins
                  </h3>
                </div>
              </div>

              {paLoading && !paRows ? (
                <div className="h-56 bg-field rounded-xl animate-pulse" />
              ) : !paRows || paRows.length === 0 ? (
                <EmptyState
                  title="No practice area activity"
                  description="No priced work found for this period."
                />
              ) : (
                <div className="flex flex-col">
                  {paRows.map((row) => {
                    const belowTarget =
                      row.marginVsTargetPts != null && row.marginVsTargetPts < 0;
                    return (
                      <Link
                        key={row.practiceAreaUid}
                        href={`/analytics/practice-areas/${row.practiceAreaUid}`}
                        className="group flex items-center gap-4 px-3 py-3 rounded-xl hover:bg-field/60 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-ink truncate">
                            {row.practiceAreaName}
                          </p>
                          <p className="text-[11px] text-ink/60 mt-0.5">
                            {formatNumber(row.mattersPriced)}{" "}
                            {row.mattersPriced === 1 ? "matter" : "matters"} · win rate{" "}
                            {formatPct(row.winRatePct, 0)}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-bold tabular-nums text-ink">
                            {formatPct(row.avgMarginPct)}
                          </p>
                          <p className="text-[11px] text-ink/60 mt-0.5">
                            {formatMoney(row.revenueBilled, true)} won
                          </p>
                        </div>
                        {belowTarget ? (
                          <span
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-red-700 bg-red-50 border border-red-200 rounded-full px-2 py-0.5 shrink-0"
                            title={`Below target by ${Math.abs(row.marginVsTargetPts ?? 0).toFixed(1)} pts`}
                          >
                            {formatDelta(row.marginVsTargetPts, "pts")} vs target
                          </span>
                        ) : row.marginVsTargetPts != null ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5 shrink-0">
                            {formatDelta(row.marginVsTargetPts, "pts")} vs target
                          </span>
                        ) : null}
                        <HiChevronRight className="w-4 h-4 text-ink/60 group-hover:text-ink shrink-0 transition-colors" />
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Top clients by revenue */}
            <div className="lg:col-span-2 bg-surface border border-border/70 rounded-[2rem] p-5">
              <div className="mb-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/60">
                  Client concentration
                </p>
                <h3 className="mt-1 text-base font-semibold text-ink tracking-tight">
                  Top clients by fees won
                </h3>
              </div>

              {clientsLoading && !topClients ? (
                <div className="h-56 bg-field rounded-xl animate-pulse" />
              ) : !topClients || topClients.length === 0 ? (
                <EmptyState
                  title="No client revenue yet"
                  description="Won work per client will appear here."
                  icon={<HiOutlineTrendingUp className="w-5 h-5" />}
                />
              ) : (
                <div className="flex flex-col">
                  {topClients.map((client, index) => (
                    <div
                      key={client.clientProfileUid}
                      className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-field/60 transition-colors"
                    >
                      <span className="w-6 h-6 rounded-full bg-field border border-border text-[10px] font-bold text-ink/60 flex items-center justify-center shrink-0">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-ink truncate">{client.clientName}</p>
                        <p className="text-[11px] text-ink/60 mt-0.5">
                          margin {formatPct(client.avgMarginPct)} · win rate{" "}
                          {formatPct(client.winRatePct, 0)}
                        </p>
                      </div>
                      <p className="text-sm font-bold tabular-nums text-ink shrink-0">
                        {formatMoney(client.revenueBilled, true)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Deep dive entry point */}
          <div className="flex justify-end">
            <Link
              href="/analytics/win-rate"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline py-1.5 -my-1.5"
            >
              Proposal performance & win rates
              <HiChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </>
      ) : (
        <EmptyState
          title="No analytics available"
          description="Pricing metrics will appear once matters are priced."
        />
      )}
    </>
  );
}
