"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { HiOutlineArrowRight, HiOutlineChevronDown } from "react-icons/hi";
import { ClientFirstPassPanel } from "./ClientFirstPass";
import type { DashboardSnapshot } from "./useFirmDashboard";

/** A figure like "91%" or "61.5%" as a 0-100 number; anything else ("--") is no figure, so the meter stays empty. */
function percentOf(text: string): number | null {
  const n = Number.parseFloat(text);
  return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : null;
}

/** Two counts drawn to one scale (the larger fills the track). Real numbers only; it implies no ratio between them. */
function PairBars({ title, a, b }: { title: string; a: { label: string; value: number }; b: { label: string; value: number } }) {
  const max = Math.max(a.value, b.value, 1);
  return (
    <div role="img" aria-label={`${title}: ${a.value} ${a.label}, ${b.value} ${b.label}`} className="space-y-2">
      {[a, b].map((x, i) => (
        <div key={x.label} className="flex items-center gap-3">
          <span aria-hidden="true" className="w-[7.5rem] shrink-0 truncate text-[11px] font-medium text-ink/60">{x.label}</span>
          <span aria-hidden="true" className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-field">
            <span
              className={`block h-full rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none ${i === 0 ? "bg-ink" : "bg-ink/45"}`}
              style={{ width: x.value === 0 ? "0%" : `${Math.max(3, (x.value / max) * 100)}%` }}
            />
          </span>
          <span aria-hidden="true" className="w-9 shrink-0 text-right text-xs font-semibold tabular-nums text-ink">{x.value}</span>
        </div>
      ))}
    </div>
  );
}

function Tile({ label, value, href, wide, hint }: { label: string; value: number; href: string; wide?: boolean; hint: string }) {
  return (
    <Link
      href={href}
      aria-label={`${label}: ${value}. ${hint}`}
      className={`group flex min-h-[5.5rem] flex-col justify-between rounded-2xl border border-border/70 bg-field/50 p-4 transition-colors duration-150 hover:border-ink/25 hover:bg-field focus:outline-none focus-visible:ring-2 focus-visible:ring-ink ${wide ? "col-span-2" : ""}`}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-medium leading-snug text-ink/60">{label}</span>
        <HiOutlineArrowRight aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink/30 transition-all duration-150 group-hover:translate-x-0.5 group-hover:text-ink motion-reduce:transition-none" />
      </span>
      <span className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-ink">{value}</span>
    </Link>
  );
}

function Meter({ label, value }: { label: string; value: string }) {
  const pctValue = percentOf(value);
  return (
    <div className="rounded-2xl border border-border/70 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-xs font-medium leading-snug text-ink/60">{label}</p>
        <p className="text-lg font-semibold tabular-nums text-ink">{value}</p>
      </div>
      <div aria-hidden="true" className="mt-3 h-1.5 overflow-hidden rounded-full bg-field">
        <div
          className="h-full rounded-full bg-ink transition-[width] duration-300 ease-out motion-reduce:transition-none"
          style={{ width: `${pctValue ?? 0}%` }}
        />
      </div>
    </div>
  );
}

export function ThisWeekCard({ snapshot }: { snapshot: DashboardSnapshot }) {
  const [drillOpen, setDrillOpen] = useState(false);
  const drillId = useId();
  const byCurrency = snapshot.invoiceFirstPassByCurrency ?? [];

  return (
    <section aria-labelledby="this-week-title" className="@container rounded-[2rem] border border-border/70 bg-surface p-5 sm:p-6 lg:col-span-4">
      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/60">This week</p>
      <h2 id="this-week-title" className="mt-1 text-base font-semibold tracking-tight text-ink">
        Operating snapshot
      </h2>

      <div className="mt-5 space-y-4 rounded-2xl border border-border/70 p-4">
        <PairBars
          title="Requests"
          a={{ label: "Open requests", value: snapshot.openRequests }}
          b={{ label: "Awaiting partner", value: snapshot.awaitingPartner }}
        />
        <div aria-hidden="true" className="border-t border-border/50" />
        <PairBars
          title="Scenarios"
          a={{ label: "Scenarios generated", value: snapshot.scenariosThisWeek }}
          b={{ label: "Partner decisions", value: snapshot.approvalsThisWeek }}
        />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <Tile label="Open pricing requests" value={snapshot.openRequests} href="/pricing-requests" hint="Opens pricing requests" />
        <Tile label="Awaiting partner" value={snapshot.awaitingPartner} href="/approvals" hint="Opens approvals" />
        <Tile label="Scenarios generated" value={snapshot.scenariosThisWeek} href="/pricing-requests" hint="Opens pricing requests" />
        <Tile label="Partner decisions" value={snapshot.approvalsThisWeek} href="/approvals" hint="Opens approvals" />
        <Tile wide label="Comps used in pricing" value={snapshot.compsUsed} href="/analytics" hint="Opens analytics" />
      </div>

      <div className="mt-3 grid gap-3">
        <Meter label={snapshot.scenarioFirstPassLabel || "Pricing scenarios approved first time (not invoices)"} value={snapshot.firstPassAccept} />
        <Meter label="Invoices accepted first time" value={snapshot.invoiceFirstPass} />
      </div>

      <p className="mt-4 text-[11px] leading-relaxed text-ink/60">
        Invoices accepted first time: {snapshot.invoiceFirstPassNote}. {(snapshot.invoiceFirstPassScope || "Counts every currency, firm-wide").replace(/\.?$/, ".")}{byCurrency.length > 1 ? ` By currency: ${byCurrency.map((c) => `${c.currency} ${c.accepted} of ${c.decided}`).join(", ")}.` : ""} It reads the same outcome ledger as
        Analytics and the Preflight reports; a reduced invoice does not count as first time.
      </p>

      <div className="mt-5 border-t border-border/40 pt-3">
        <button
          type="button"
          aria-expanded={drillOpen}
          aria-controls={drillId}
          onClick={() => setDrillOpen((v) => !v)}
          className="flex min-h-11 w-full items-center justify-between gap-3 rounded-full px-1 text-left text-sm font-semibold text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-ink"
        >
          Drill into a client
          <HiOutlineChevronDown aria-hidden="true" className={`h-4 w-4 text-ink/60 transition-transform duration-200 motion-reduce:transition-none ${drillOpen ? "rotate-180" : ""}`} />
        </button>
        {/* Kept mounted while closed so a chosen client and its figures survive a collapse. */}
        <div id={drillId} hidden={!drillOpen}>
          <ClientFirstPassPanel
            firmWide={{
              value: snapshot.invoiceFirstPass === "--" ? snapshot.invoiceFirstPassNote : `${snapshot.invoiceFirstPass} (${snapshot.invoiceFirstPassNote})`,
              note: snapshot.invoiceFirstPassScope ?? "",
            }}
          />
        </div>
      </div>

      <p className="mt-4 text-[11px] leading-relaxed text-ink/60">
        Deep cuts by matter, client, and discount land in Analytics — this
        page stays the firm-wide pulse.
      </p>
    </section>
  );
}
