"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { getClientFirstPass, listFirstPassClients, type ClientFirstPass, type FirstPassClientOption } from "@/lib/api/modules/dashboard-first-pass.api";
import { getMeasuredOutcomes, type MeasuredOutcomes } from "@/lib/api/modules/outcome-feedback.api";
import { getPreflightReport } from "@/lib/api/modules/preflight-reports.api";
import { volumeDiscountApi } from "@/lib/api/modules/volumeDiscount.api";
import { useAnalyticsScope } from "@/modules/analytics/useAnalyticsScope";
import { Skeleton, SkeletonInline } from "@/components/ui/Skeleton";
import { usePermission } from "@/hooks/usePermission";
import { PERMISSIONS } from "@/lib/utils/permissions";
import { figureLabelText, groupScopeLine, serverMessageOr } from "@/modules/dashboard/firstPassText";
import type { PreflightReport } from "@/modules/commercial-billing/reports/preflight-reports.types";
import type { VolumeDiscountDashboard, VolumeDiscountProgram } from "@/modules/volume-discount/types";
import { TIER_SPEND_DEFINITION, TIER_SPEND_LABEL } from "@/modules/volume-discount/tier-copy";

type Part<T> = { state: "idle" | "loading" | "error" | "none"; data?: T };

const pct = (v: number | null | undefined) => (v == null ? null : `${v.toFixed(1)}%`);
const soFar = (n: number) => (n === 0 ? "none so far" : `${n} so far`);
const tooFew = (min: number, n: number) => `Too few invoices: needs ${min} with an outcome; ${soFar(n)}`;
const PICKER_CAP = 50;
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
  const [active, setActive] = useState(0);
  const listId = useId();
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      listFirstPassClients(query.trim(), controller.signal).then(
        (rows) => { setOptions(rows); setFailed(false); setActive(query.trim() && rows.length > 0 ? 1 : 0); },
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

  // "All clients" is always the first option; the server's matches follow it.
  const rows: FirstPassClientOption[] = [{ uid: "", name: "All clients" }, ...(options ?? [])];
  const activeIndex = Math.min(active, rows.length - 1);
  const optionId = (i: number) => `${listId}-opt-${i}`;

  useEffect(() => {
    if (open) document.getElementById(optionId(activeIndex))?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, activeIndex, options]);

  const pick = (uid: string, name: string) => { onChange(uid, name); setOpen(false); setQuery(""); };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") { if (open) { e.preventDefault(); e.stopPropagation(); setOpen(false); } return; }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) { setOpen(true); setQuery(""); return; }
      setActive((i) => (e.key === "ArrowDown" ? Math.min(i + 1, rows.length - 1) : Math.max(i - 1, 0)));
    } else if (e.key === "Home" && open) {
      e.preventDefault(); setActive(0);
    } else if (e.key === "End" && open) {
      e.preventDefault(); setActive(rows.length - 1);
    } else if (e.key === "Enter" && open) {
      e.preventDefault();
      const row = rows[activeIndex];
      if (row) pick(row.uid, row.name);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  const capped = (options?.length ?? 0) >= PICKER_CAP;

  return (
    <div ref={box} className="relative">
      <label className="text-[10px] font-bold uppercase tracking-wider text-ink/60" htmlFor={`${listId}-input`}>Client</label>
      <input
        id={`${listId}-input`}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open ? optionId(activeIndex) : undefined}
        autoComplete="off"
        className="mt-1 h-11 w-full rounded-full border border-border bg-field/60 px-4 text-sm text-ink placeholder:text-ink/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ink"
        placeholder="Search clients"
        value={open ? query : label}
        onFocus={() => { setOpen(true); setQuery(""); }}
        onClick={() => setOpen(true)}
        onChange={(e) => { setOpen(true); setQuery(e.target.value); }}
        onKeyDown={onKeyDown}
      />
      {open && (
        <ul ref={list} id={listId} role="listbox" aria-label="Clients" className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-2xl border border-border bg-surface p-1 shadow-lg">
          {rows.map((o, i) => {
            const selected = o.uid === value;
            return (
              <li
                key={o.uid || "all"}
                id={optionId(i)}
                role="option"
                aria-selected={selected}
                className={`cursor-pointer rounded-xl px-3 py-2.5 text-sm text-ink ${i === 0 || selected ? "font-semibold" : ""} ${i === activeIndex ? "bg-field" : "hover:bg-field/70"}`}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => { e.preventDefault(); pick(o.uid, o.name); }}
              >
                {o.name}
              </li>
            );
          })}
          {failed && <li role="presentation" className="px-3 py-1.5 text-xs text-ink/60">Could not load clients.</li>}
          {!failed && options !== null && options.length === 0 && <li role="presentation" className="px-3 py-1.5 text-xs text-ink/60">No client matches.</li>}
          {!failed && capped && <li role="presentation" className="px-3 py-1.5 text-[11px] text-ink/60">Showing first {PICKER_CAP}, type to search</li>}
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
  // The programme figures are fee data some roles (CRM) are refused with a 403: hide the row for them, no error text.
  const [programmeForbidden, setProgrammeForbidden] = useState(false);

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
          }).catch((e: unknown) => {
            if (controller.signal.aborted) return;
            if (status(e) === 403) { setProgrammeForbidden(true); setProgramme({ state: "none" }); } else setProgramme({ state: "error" });
          });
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
  const dashboardText = first ? (first.insufficientInvoices ? serverMessageOr(first.message, tooFew(first.minimumInvoices, first.decided)) : pct(first.firstPassAcceptance)) : null;

  const reportRate = report.data?.overall.firstPassAcceptance;
  const reportText = reportRate ? (reportRate.sufficient && reportRate.percent !== null ? pct(reportRate.percent) : serverMessageOr(report.data?.overall.firstPassMessage, tooFew(report.data?.minimumSample ?? 3, reportRate.n))) : null;
  const analyticsTotals = analytics.data?.totalsByCurrency ?? [];
  const analyticsDecided = analyticsTotals.reduce((n, r) => n + r.completeness.decidedInvoices, 0);
  const singleCurrency = analyticsTotals.length <= 1;
  const analyticsMin = analytics.data?.minimumSample ?? 3;
  const analyticsFigure = (r: (typeof analyticsTotals)[number]) => (r.firstPassAcceptancePct != null ? pct(r.firstPassAcceptancePct) : serverMessageOr(r.firstPassMessage, tooFew(analyticsMin, r.completeness.decidedInvoices)));
  const analyticsText = analytics.data ? (singleCurrency ? (analyticsTotals[0] ? analyticsFigure(analyticsTotals[0]) : tooFew(analyticsMin, analyticsDecided)) : null) : null;

  // Compare like with like. The dashboard and the report count every currency together; Analytics counts one currency
  // at a time, so it only joins the comparison when the client has a single currency.
  const compared: { name: string; text: string }[] = [];
  if (dashboardText) compared.push({ name: "Dashboard", text: dashboardText });
  if (analyticsText) compared.push({ name: "Analytics", text: analyticsText });
  if (reportText) compared.push({ name: "check report", text: reportText });
  const allEqual = compared.length > 1 && new Set(compared.map((c) => c.text)).size === 1;
  const names = compared.map((c) => c.name);
  const namesText = names.length > 2 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names.join(" and ");
  const basis = "";
  const noStop = (s: string) => s.replace(/\.+\s*$/, "");
  const perCurrency = !singleCurrency && analytics.data
    ? ` Analytics is per currency: ${analyticsTotals.map((r) => `${r.currency} ${r.firstPassAcceptancePct != null ? pct(r.firstPassAcceptancePct) : "too few invoices"}`).join(", ")}.`
    : "";
  const agreementLine = compared.length > 1
    ? (allEqual ? `${namesText} agree${basis}: ${noStop(compared[0].text)}.${perCurrency}` : `${namesText} differ${basis}: ${compared.map((c) => `${c.name} ${noStop(c.text)}`).join("; ")}.${perCurrency}`)
    : perCurrency.trim() || null;
  const agree = compared.length > 1 ? allEqual : null;

  // A group programme counts subsidiaries, so it can show a figure while this client alone has too few invoices.
  const groupGap = !!(first && programme.data?.dash.scope?.includesSubsidiaries && first.insufficientInvoices && !programme.data.dash.insufficientInvoices);

  return (
    <div className="pt-2" data-testid="client-first-pass">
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
              <p className="mt-1 text-sm font-semibold text-ink" data-testid="first-pass-value">{serverMessageOr(first.message, tooFew(first.minimumInvoices, first.decided))}</p>
            ) : (
              <>
                <p className="mt-1 text-2xl font-bold tabular-nums text-ink" data-testid="first-pass-value">{pct(first.firstPassAcceptance)}{figureLabelText(first.figureLabel) && <span className="ml-2 text-xs font-normal text-ink/60" data-testid="first-pass-label">({figureLabelText(first.figureLabel)})</span>}</p>
                <p className="text-xs text-ink/60 tabular-nums">{first.accepted} of {first.decided} invoices accepted first time</p>
              </>
            )}
            {groupScopeLine(first.includesSubsidiaries, first.scope) && (
              <p className="mt-1 text-[11px] text-ink/60" data-testid="first-pass-scope">{groupScopeLine(first.includesSubsidiaries, first.scope)}{first.restrictedView ? " Some entities are restricted for you and are not counted." : ""}</p>
            )}
            {first.currencyBreakdown.length > 0 && (
              <p className="mt-1 text-[11px] text-ink/60 tabular-nums">
                {first.currencyBreakdown.length > 1 ? "Each currency is counted on its own; nothing is converted. " : ""}By currency: {first.currencyBreakdown.map((c) => `${c.currency} ${c.accepted} of ${c.decided}`).join(", ")}.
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
                        {r.currency}: first pass: {analyticsFigure(r)}; realisation {r.measuredRealisation != null ? pct(r.measuredRealisation * 100) : `— (${serverMessageOr(r.realisationMessage, `needs ${analyticsMin} reconciled invoices; ${soFar(r.completeness.reconciledInvoices)}`)})`}
                      </span>
                    ))}
                  </dd>
                </div>
              )}

              {canProgramme && !programmeForbidden && (
                <div>
                  <dt className="text-[11px] font-semibold text-ink/60">Volume programme{programme.data ? <> <Link className="underline underline-offset-2" href={`/settings/volume-discounts/${programme.data.program.uid}`}>open</Link></> : null}</dt>
                  <dd className="text-ink">
                    {programme.state === "loading" ? <SkeletonInline label="Loading volume programme" className="w-40" /> : programme.state === "error" ? "Could not load." : programme.state === "none" ? "No volume programme for this client" : programme.data ? (
                      programme.data.dash.insufficientInvoices || programme.data.dash.cumulativeSpend == null ? (
                        <span>{serverMessageOr(programme.data.dash.insufficientInvoicesMessage ?? programme.data.dash.manualSpendNote, tooFew(programme.data.dash.minimumInvoices ?? 3, programme.data.dash.decidedInvoiceCount ?? 0))}</span>
                      ) : (
                        <span className="tabular-nums">{TIER_SPEND_LABEL} {money(programme.data.dash.cumulativeSpend, programme.data.dash.currency)}, tier {programme.data.dash.currentTierName ?? "none so far"}{programme.data.dash.currentDiscountPct != null ? ` (${programme.data.dash.currentDiscountPct}%)` : ""} · {programme.data.dash.decidedInvoiceCount ?? 0} invoices</span>
                      )
                    ) : null}
                    {programme.data && <p className="mt-1 text-xs text-ink/60">{TIER_SPEND_DEFINITION}</p>}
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
            {agreementLine && (
              <p className={`mt-3 rounded-xl px-3 py-2 text-xs leading-relaxed ${agree ? "bg-emerald-500/10 font-semibold text-ink" : "bg-field/70 text-ink/80"}`} data-testid="first-pass-agreement">
                {agreementLine}
              </p>
            )}
            {groupGap && first && programme.data && (
              <p role="note" className="mt-2 rounded-xl border border-amber-600/30 bg-amber-500/10 px-3 py-2 text-xs font-semibold leading-relaxed text-ink" data-testid="programme-group-gap">
                Programme includes subsidiaries ({programme.data.dash.decidedInvoiceCount ?? 0} decided) so it can show a figure while {first.clientName ?? "this client"} alone has too few ({first.decided} decided).
              </p>
            )}
            <p className="mt-2 text-[11px] leading-relaxed text-ink/60">
              {first.scopeNote}
              {canAnalytics && !singleCurrency ? " This client has more than one currency, so Analytics shows one first-pass figure per currency; the dashboard and the report show the same figure for the currency named beside it." : ""}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
