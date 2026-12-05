"use client";

import Link from "next/link";
import type { DashboardSnapshot } from "../useFirmDashboard";
import { ClientFirstPassPanel } from "../ClientFirstPass";
import { count, parsePercent, weekRange } from "./format";
import { CARD, CountUp, FOCUS, SectionHeader } from "./ui";

function Tile({ label, value, href, attention }: { label: string; value: number; href: string; attention?: boolean }) {
  return (
    <li>
      <Link
        href={href}
        title={count(value)}
        className={`group flex h-full min-h-24 flex-col justify-between rounded-2xl border border-border/70 bg-field/50 p-3.5 transition-[background-color,border-color] duration-200 hover:border-ink/25 hover:bg-field ${FOCUS}`}
      >
        <span className="flex items-start justify-between gap-2 text-[11px] font-semibold leading-snug text-ink/70">
          {label}
          {attention && value > 0 && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-amber-600 dark:bg-amber-400" aria-label="Needs a decision" role="img" />}
        </span>
        <span className="text-2xl font-semibold tracking-tight text-ink"><CountUp text={count(value)} /></span>
      </Link>
    </li>
  );
}

function Meter({ label, value, note }: { label: string; value: string; note?: string }) {
  const p = parsePercent(value);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-xs font-medium leading-snug text-ink/70">{label}</p>
        <p className="shrink-0 text-sm font-semibold tabular-nums text-ink">{value}</p>
      </div>
      <div role="img" aria-label={p === null ? "No figure to chart" : `${value} of the way to 100%`} className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/[0.08]">
        {p !== null && <div className="h-full rounded-full bg-ink transition-[width] duration-500 ease-out motion-reduce:transition-none" style={{ width: `${p}%` }} />}
      </div>
      {note && <p className="mt-1.5 text-[11px] leading-snug text-ink/60">{note}</p>}
    </div>
  );
}

/**
 * This week: what is waiting and what moved, then the two first-pass rates, then the client drill-down.
 * The API gives counters for the week, not dated items, so this is a pulse and not a calendar; nothing
 * here is placed on a day it did not happen on.
 */
export function ThisWeek({ snapshot }: { snapshot: DashboardSnapshot }) {
  const byCurrency = snapshot.invoiceFirstPassByCurrency ?? [];
  return (
    <section aria-labelledby="this-week-title" className={`${CARD} @container flex h-full flex-col gap-6 p-5 sm:p-6`}>
      <SectionHeader
        id="this-week-title"
        eyebrow="This week"
        title="Operating snapshot"
        aside={<span className="rounded-full border border-border bg-field/60 px-3 py-1 text-[11px] font-semibold tabular-nums text-ink/70">{weekRange()}</span>}
      />

      <ul className="grid grid-cols-2 gap-2.5 @xl:grid-cols-4" aria-label="Counts this week">
        <Tile label="Open pricing requests" value={snapshot.openRequests} href="/pricing-requests" />
        <Tile label="Awaiting partner" value={snapshot.awaitingPartner} href="/approvals" attention />
        <Tile label="Scenarios generated" value={snapshot.scenariosThisWeek} href="/pricing-requests" />
        <Tile label="Partner decisions" value={snapshot.approvalsThisWeek} href="/approvals" />
      </ul>

      <div className="space-y-4">
        <Meter label={snapshot.scenarioFirstPassLabel || "Pricing scenarios approved first time (not invoices)"} value={snapshot.firstPassAccept} />
        <Meter label="Invoices accepted first time" value={snapshot.invoiceFirstPass} />
        <div className="flex items-baseline justify-between gap-3 border-t border-border/50 pt-3">
          <p className="text-xs font-medium text-ink/70">Comps used in pricing</p>
          <p className="text-sm font-semibold tabular-nums text-ink">{count(snapshot.compsUsed)}</p>
        </div>
      </div>

      <div className="space-y-3 text-[11px] leading-relaxed text-ink/60">
        <p>
          Invoices accepted first time: {snapshot.invoiceFirstPassNote}. {(snapshot.invoiceFirstPassScope || "Counts every currency, firm-wide").replace(/\.?$/, ".")}{byCurrency.length > 1 ? ` By currency: ${byCurrency.map((c) => `${c.currency} ${c.accepted} of ${c.decided}`).join(", ")}.` : ""} It reads the same outcome ledger as
          Analytics and the Preflight reports; a reduced invoice does not count as first time.
        </p>
        <p>Deep cuts by matter, client, and discount land in Analytics — this page stays the firm-wide pulse.</p>
      </div>

      {/* The client drill-down: pick a client and the same figure appears beside Analytics, the volume programme and the check report. */}
      <div id="client-lens" className="-mx-1 scroll-mt-28 rounded-2xl border border-border/70 bg-field/40 p-4 [&>div]:mt-0 [&>div]:border-0 [&>div]:pt-0">
        <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.16em] text-ink/60">Drill into a client</p>
        <ClientFirstPassPanel firmWide={{ value: snapshot.invoiceFirstPass === "--" ? snapshot.invoiceFirstPassNote : `${snapshot.invoiceFirstPass} (${snapshot.invoiceFirstPassNote})`, note: snapshot.invoiceFirstPassScope ?? "" }} />
      </div>
    </section>
  );
}
