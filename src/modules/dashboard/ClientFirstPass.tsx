"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { getClientFirstPass, listFirstPassClients, type ClientFirstPass, type FirstPassClientOption } from "@/lib/api/modules/dashboard-first-pass.api";
import { getMeasuredOutcomes, type MeasuredOutcomes } from "@/lib/api/modules/outcome-feedback.api";
import { getPreflightReport } from "@/lib/api/modules/preflight-reports.api";
import { volumeDiscountApi } from "@/lib/api/modules/volumeDiscount.api";
import { useAnalyticsScope } from "@/modules/analytics/useAnalyticsScope";
import { Skeleton, SkeletonInline } from "@/components/ui/Skeleton";
import { usePermission } from "@/hooks/usePermission";
import { PERMISSIONS } from "@/lib/utils/permissions";
import type { PreflightReport } from "@/modules/commercial-billing/reports/preflight-reports.types";
import type { VolumeDiscountDashboard, VolumeDiscountProgram } from "@/modules/volume-discount/types";

type Part<T> = { state: "idle" | "loading" | "error" | "none"; data?: T };

const pct = (v: number | null | undefined) => (v == null ? null : `${v.toFixed(1)}%`);
const tooFew = (min: number, n: number) => `Too few invoices: needs ${min} with an outcome; ${n} so far`;
const money = (v: number | null | undefined, currency: string) => {
  if (v == null) return "—";
  try {
    return new Intl.NumberFormat("en-GB", { style: "currency", currency, maximumFractionDigits: 0 }).format(v);
  } catch {
    return `${v.toFixed(0)} ${currency}`;
  }
};
const status = (e: unknown) => (typeof e === "object" && e !== null && "response" in e ? (e as { response?: { status?: number } }).response?.status : undefined);

/** A searchable client picker; "All clients" is the default. The list comes from the server, which leaves walled clients out. */
function ClientPicker({ value, label, onChange }: { value: string; label: string; onChange: (uid: string, name: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<FirstPassClientOption[] | null>(null);
  const [failed, setFailed] = useState(false);
  const listId = useId();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      listFirstPassClients(query.trim(), controller.signal).then(
        (rows) => { setOptions(rows); setFailed(false); },
        () => { if (!controller.signal.aborted) setFailed(true); },
      );
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, query]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const pick = (uid: string, name: string) => { onChange(uid, name); setOpen(false); setQuery(""); };

  return (
    <div ref={box} className="relative">
      <label className="text-[10px] font-bold uppercase tracking-wider text-ink/60" htmlFor={`${listId}-input`}>Client</label>
      <input
        id={`${listId}-input`}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        className="mt-1 h-9 w-full rounded-full border border-border bg-field/60 px-3 text-sm text-ink placeholder:text-ink/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ink"
        placeholder="Search clients"
        value={open ? query : label}
        onFocus={() => { setOpen(true); setQuery(""); }}
        onChange={(e) => { setOpen(true); setQuery(e.target.value); }}
        onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}
      />
      {open && (
        <ul id={listId} role="listbox" aria-label="Clients" className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-2xl border border-border bg-surface p-1 shadow-lg">
          <li role="option" aria-selected={value === ""} className="cursor-pointer rounded-xl px-3 py-1.5 text-sm font-semibold text-ink hover:bg-field/70" onMouseDown={(e) => { e.preventDefault(); pick("", "All clients"); }}>
            All clients
          </li>
          {(options ?? []).map((o) => (
            <li key={o.uid} role="option" aria-selected={o.uid === value} className="cursor-pointer rounded-xl px-3 py-1.5 text-sm text-ink hover:bg-field/70" onMouseDown={(e) => { e.preventDefault(); pick(o.uid, o.name); }}>
              {o.name}
            </li>
          ))}
          {failed && <li className="px-3 py-1.5 text-xs text-ink/60">Could not load clients.</li>}
          {!failed && options !== null && options.length === 0 && <li className="px-3 py-1.5 text-xs text-ink/60">No client matches.</li>}
        </ul>
      )}
    </div>
  );
}

/**
 * UAT 4 item 4. Pick a client and the dashboard shows that client's invoice first-pass figure by the same rule, minimum
 * and window as Analytics and the check report, with the other three figures for the same client and day beside it.
 * Each part is fetched on its own and hidden for a role that cannot open it, so a role that sees only the dashboard
 * still sees the dashboard figure and no 403 anywhere.
 */
export function ClientFirstPassPanel({ firmWide }: { firmWide: { value: string; note: string } }) {
  const [clientUid, setClientUid] = useState("");
  const [clientLabel, setClientLabel] = useState("All clients");
  const [pass, setPass] = useState<Part<ClientFirstPass>>({ state: "idle" });
  const [notFound, setNotFound] = useState(false);
  const [analytics, setAnalytics] = useState<Part<MeasuredOutcomes>>({ state: "idle" });
  const [programme, setProgramme] = useState<Part<{ program: VolumeDiscountProgram; dash: VolumeDiscountDashboard }>>({ state: "idle" });
  const [report, setReport] = useState<Part<PreflightReport>>({ state: "idle" });

  const { firmWide: roleFirmWide } = useAnalyticsScope();
  const financeView = usePermission(PERMISSIONS.ANALYTICS_FINANCE_VIEW);
  const canAnalytics = roleFirmWide || financeView;
  const canProgramme = usePermission(PERMISSIONS.VOLUME_DISCOUNT_PROGRAM_READ);
  const canReport = usePermission(PERMISSIONS.PREFLIGHT_READ);

  useEffect(() => {
    if (!clientUid) return;
    const controller = new AbortController();
    getClientFirstPass({ clientProfileUid: clientUid }, controller.signal).then(
      (first) => {
        setPass({ state: "idle", data: first });
        const window = { from: first.from, to: first.to, clientProfileUid: clientUid };
        if (canAnalytics) {
          getMeasuredOutcomes(window, controller.signal).then(
            (data) => setAnalytics({ state: "idle", data }),
            () => { if (!controller.signal.aborted) setAnalytics({ state: "error" }); });
        }
        if (canReport) {
          getPreflightReport({ ...window, groupBy: "CLIENT" }, controller.signal).then(
            (data) => setReport({ state: "idle", data }),
            () => { if (!controller.signal.aborted) setReport({ state: "error" }); });
        }
        if (canProgramme) {
          volumeDiscountApi.listPrograms(clientUid).then(async (programs) => {
            const program = programs.find((p) => p.status === "ACTIVE") ?? programs[0];
            if (!program) { setProgramme({ state: "none" }); return; }
            const dash = await volumeDiscountApi.getDashboard(program.uid);
            if (!controller.signal.aborted) setProgramme({ state: "idle", data: { program, dash } });
          }).catch(() => { if (!controller.signal.aborted) setProgramme({ state: "error" }); });
        }
      },
      (e: unknown) => {
        if (controller.signal.aborted) return;
        setNotFound(status(e) === 404);
        setPass({ state: "error" });
      },
    );
    return () => controller.abort();
  }, [clientUid, canAnalytics, canProgramme, canReport]);

  /** Choosing a client starts every part loading in the handler, so the effect only fetches. */
  const choose = (uid: string, name: string) => {
    setClientUid(uid);
    setClientLabel(name);
    setNotFound(false);
    setPass({ state: uid ? "loading" : "idle" });
    setAnalytics({ state: uid && canAnalytics ? "loading" : "none" });
    setProgramme({ state: uid && canProgramme ? "loading" : "none" });
    setReport({ state: uid && canReport ? "loading" : "none" });
  };

  const first = pass.data;
  const dashboardText = first ? (first.insufficientInvoices ? tooFew(first.minimumInvoices, first.decided) : pct(first.firstPassAcceptance)) : null;

  // The three first-pass figures agree when they are the same percentage, or all withheld for the same reason.
  const reportRate = report.data?.overall.firstPassAcceptance;
  const reportText = reportRate ? (reportRate.sufficient && reportRate.percent !== null ? pct(reportRate.percent) : tooFew(report.data?.minimumSample ?? 3, reportRate.n)) : null;
  const analyticsTotals = analytics.data?.totalsByCurrency ?? [];
  const analyticsDecided = analyticsTotals.reduce((n, r) => n + r.completeness.decidedInvoices, 0);
  const singleCurrency = analyticsTotals.length <= 1;
  const analyticsText = analytics.data ? (singleCurrency
    ? (analyticsTotals[0]?.firstPassAcceptancePct != null ? pct(analyticsTotals[0].firstPassAcceptancePct) : tooFew(analytics.data.minimumSample, analyticsDecided))
    : null) : null;
  const compared = [dashboardText, reportText, singleCurrency ? analyticsText : null].filter((t): t is string => t != null);
  const agree = first && compared.length > 1 ? new Set(compared).size === 1 : null;

  return (
    <div className="mt-5 border-t border-border/40 pt-4" data-testid="client-first-pass">
      <div className="grid gap-2">
        <ClientPicker value={clientUid} label={clientLabel} onChange={choose} />
        <p className="text-[11px] leading-relaxed text-ink/60">
          {clientUid ? "Last 12 months (UTC days), the same window as the firm figure." : "Pick a client to see its first-pass figure beside the same client in Analytics, the volume programme and the check report."}
        </p>
      </div>

      {!clientUid ? (
        <p className="mt-3 text-[11px] leading-relaxed text-ink/60" data-testid="first-pass-all">All clients: {firmWide.value}.</p>
      ) : pass.state === "loading" ? (
        <div role="status" aria-busy="true" className="mt-3"><span className="sr-only">Loading first-pass figures</span><Skeleton className="h-16 w-full rounded-2xl" /></div>
      ) : pass.state === "error" ? (
        <p role="alert" className="mt-3 text-sm text-ink/70">{notFound ? "That client was not found." : "Could not load this client's first-pass figure."}</p>
      ) : first ? (
        <div className="mt-3 space-y-3" aria-live="polite">
          <div className="rounded-2xl border border-border bg-field/40 p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-ink/60">{first.clientName ?? "Client"} · invoices accepted first time</p>
            {first.insufficientInvoices ? (
              <p className="mt-1 text-sm font-semibold text-ink" data-testid="first-pass-value">{first.message}</p>
            ) : (
              <>
                <p className="mt-1 text-2xl font-bold tabular-nums text-ink" data-testid="first-pass-value">{pct(first.firstPassAcceptance)}</p>
                <p className="text-xs text-ink/60 tabular-nums">{first.accepted} of {first.decided} invoices accepted first time</p>
              </>
            )}
            {first.currencyBreakdown.length > 0 && (
              <p className="mt-1 text-[11px] text-ink/60 tabular-nums">
                {first.currencyBreakdown.length > 1 ? "All currencies counted together. " : ""}By currency: {first.currencyBreakdown.map((c) => `${c.currency} ${c.accepted} of ${c.decided}`).join(", ")}.
              </p>
            )}
            <p className="mt-1 text-[11px] text-ink/60">{first.from} to {first.to}. Decided invoices only; a reduced invoice does not count as first time.</p>
          </div>

          <div className="rounded-2xl border border-border p-4" data-testid="same-client-same-day">
            <p className="text-[10px] font-bold uppercase tracking-wider text-ink/60">Same client, same day</p>
            <dl className="mt-2 grid gap-3 text-sm">
              <div><dt className="text-[11px] font-semibold text-ink/60">Dashboard first pass</dt><dd className="font-semibold text-ink">{dashboardText}</dd></div>

              {canAnalytics && (
                <div>
                  <dt className="text-[11px] font-semibold text-ink/60">Analytics <Link className="underline underline-offset-2" href="/analytics">open</Link></dt>
                  <dd className="text-ink">
                    {analytics.state === "loading" ? <SkeletonInline label="Loading measured outcomes" className="w-40" /> : analytics.state === "error" ? "Could not load." : analytics.data && analyticsTotals.length === 0 ? "No measured outcomes yet" : analyticsTotals.map((r) => (
                      <span key={r.currency} className="block tabular-nums">
                        {r.currency}: first pass {r.firstPassAcceptancePct != null ? pct(r.firstPassAcceptancePct) : tooFew(analytics.data!.minimumSample, r.completeness.decidedInvoices)}, realisation {r.measuredRealisation != null ? pct(r.measuredRealisation * 100) : "—"}
                      </span>
                    ))}
                  </dd>
                </div>
              )}

              {canProgramme && (
                <div>
                  <dt className="text-[11px] font-semibold text-ink/60">Volume programme{programme.data ? <> <Link className="underline underline-offset-2" href={`/settings/volume-discounts/${programme.data.program.uid}`}>open</Link></> : null}</dt>
                  <dd className="text-ink">
                    {programme.state === "loading" ? <SkeletonInline label="Loading volume programme" className="w-40" /> : programme.state === "error" ? "Could not load." : programme.state === "none" ? "No volume programme for this client" : programme.data ? (
                      programme.data.dash.insufficientInvoices ? (
                        <span>{programme.data.dash.insufficientInvoicesMessage ?? tooFew(programme.data.dash.minimumInvoices ?? 3, programme.data.dash.decidedInvoiceCount ?? 0)}</span>
                      ) : (
                        <span className="tabular-nums">Billed spend {money(programme.data.dash.cumulativeSpend, programme.data.dash.currency)}, tier {programme.data.dash.currentTierName ?? "none yet"}{programme.data.dash.currentDiscountPct != null ? ` (${programme.data.dash.currentDiscountPct}%)` : ""} · {programme.data.dash.decidedInvoiceCount ?? 0} invoices</span>
                      )
                    ) : null}
                    {programme.data?.dash.scope?.includesSubsidiaries && (
                      <span className="block text-[11px] text-ink/60">
                        Group programme: counts the group&apos;s clients, not only this one ({programme.data.dash.scope.clients.map((c) => `${c.name} ${c.decidedInvoices}`).join(", ")} decided invoices).
                      </span>
                    )}
                    {(programme.data?.dash.skippedForCurrency?.count ?? 0) > 0 && (
                      <span className="block text-[11px] text-ink/60">
                        {programme.data?.dash.skippedForCurrency?.count} invoice(s) in another currency left out, never converted ({programme.data?.dash.skippedForCurrency?.byCurrency.map((c) => c.currency).join(", ")}).
                      </span>
                    )}
                  </dd>
                </div>
              )}

              {canReport && (
                <div>
                  <dt className="text-[11px] font-semibold text-ink/60">Check report <Link className="underline underline-offset-2" href="/commercial-billing?view=reports">open</Link></dt>
                  <dd className="text-ink">{report.state === "loading" ? <SkeletonInline label="Loading preflight report" className="w-40" /> : report.state === "error" ? "Could not load." : reportText}</dd>
                </div>
              )}
            </dl>
            {agree !== null && (
              <p className={`mt-2 text-[11px] font-semibold ${agree ? "text-ink" : "text-ink/70"}`} data-testid="first-pass-agreement">
                {agree ? "The figures above agree." : "The figures above differ: see the note below."}
              </p>
            )}
            <p className="mt-2 text-[11px] leading-relaxed text-ink/60">
              {first.scopeNote}
              {canAnalytics && !singleCurrency ? " This client has more than one currency, so Analytics shows one first-pass figure per currency while the dashboard and the report count all currencies together." : ""}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
