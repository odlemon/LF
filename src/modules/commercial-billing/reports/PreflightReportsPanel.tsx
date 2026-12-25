"use client";

import { useCallback, useState } from "react";
import type { ReactNode } from "react";
import { HiDownload } from "react-icons/hi";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { DatePicker } from "@/components/ui/DatePicker";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/Select";
import { Tabs } from "@/components/ui/Tabs";
import { getPreflightReport } from "@/lib/api/modules/preflight-reports.api";
import {
  Button, EmptyNote, PanelHeader, QueryFeedback, TableCard, helpClassName, labelClassName, money, panelClassName,
  tableHeadRowClassName, tdClassName, thClassName, useBillingQuery,
} from "../billing-ui";
import { BeforeAfterReport } from "./BeforeAfterReport";
import { amountsText, cashDelayCsv, filterAssociatedFindings, filterThemes, outcomeCsv } from "./outcome-report";
import { saveCsv } from "./report-csv";
import type { CsvCell } from "./report-csv";
import type {
  AmountByCurrency, PreflightReport, ReportBasis, ReportDuration, ReportGroupBy, ReportGroupRow, ReportRate,
} from "./preflight-reports.types";
import { formatDateTime } from "@/lib/utils/format";

const GROUP_TABS: { id: ReportGroupBy; label: string }[] = [
  { id: "CLIENT", label: "By client" },
  { id: "PLATFORM", label: "By platform" },
  { id: "BILLER", label: "By biller" },
];
const GROUP_NOUN: Record<ReportGroupBy, string> = { CLIENT: "Client", PLATFORM: "Platform", BILLER: "Biller" };

function isoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function defaultWindow() {
  const to = new Date();
  const from = new Date(to);
  from.setFullYear(from.getFullYear() - 1);
  return { from: isoDate(from), to: isoDate(to) };
}

/* ---------- Small presentational pieces ---------- */

/** Every figure says where it comes from. RECORDED is solid, ESTIMATE is dashed: never the same number. */
function BasisTag({ basis }: { basis: ReportBasis }) {
  return basis === "RECORDED"
    ? <Badge className="!border-ink/70 !bg-transparent !text-ink">Recorded</Badge>
    : <Badge className="!border-dashed !border-ink/40 !bg-transparent !text-ink/60">Estimate</Badge>;
}

function Bar({ percent, label }: { percent: number; label: string }) {
  const width = Math.max(0, Math.min(100, percent));
  return (
    <div role="img" aria-label={label} className="h-1.5 w-full min-w-16 overflow-hidden rounded-full bg-hover">
      <div className="h-full rounded-full bg-ink" style={{ width: `${width}%` }} />
    </div>
  );
}

function Insufficient({ n, min, message }: { n: number; min: number; message?: string | null }) {
  // D-103: the server words the too-few state; its message is shown verbatim when it sent one.
  if (message) return <span className="text-xs text-ink/50" title={`At least ${min} invoices with an outcome are needed`}>{message}</span>;
  return <span className="whitespace-nowrap text-xs text-ink/50" title={`At least ${min} invoices with an outcome are needed`}>Insufficient data: needs {min} invoices with an outcome; {n} so far</span>;
}

function RateCell({ rate, min, withBar = false, message }: { rate: ReportRate; min: number; withBar?: boolean; message?: string | null }) {
  if (!rate.sufficient || rate.percent === null) return <Insufficient n={rate.n} min={min} message={message} />;
  return (
    <div className="flex min-w-28 flex-col gap-1.5">
      <span className="whitespace-nowrap font-semibold tabular-nums text-ink">{rate.percent.toFixed(1)}% <span className="text-xs font-normal text-ink/50">{rate.count} of {rate.n}</span></span>
      {withBar && <Bar percent={rate.percent} label={`${rate.percent.toFixed(1)} percent`} />}
    </div>
  );
}

function days(value: number | null) {
  return value === null ? "" : `${value.toFixed(1)} d`;
}

function DurationCells({ duration, min }: { duration: ReportDuration; min: number }) {
  if (!duration.sufficient) {
    return <><td className={`${tdClassName} text-right`} colSpan={2}><Insufficient n={duration.n} min={min} /></td><td className={`${tdClassName} text-right tabular-nums text-ink/60`}>{duration.n}</td></>;
  }
  return (
    <>
      <td className={`${tdClassName} text-right font-semibold tabular-nums`}>{days(duration.medianDays)}</td>
      <td className={`${tdClassName} text-right tabular-nums text-ink/70`}>{days(duration.p90Days)}</td>
      <td className={`${tdClassName} text-right tabular-nums text-ink/60`}>{duration.n}</td>
    </>
  );
}

function Amounts({ amounts }: { amounts: AmountByCurrency[] }) {
  if (amounts.length === 0) return <span className="text-ink/40">—</span>;
  return <span className="flex flex-col tabular-nums">{amounts.map((a) => <span key={a.currency} className="whitespace-nowrap">{money(a.amount, a.currency)}</span>)}</span>;
}

function rateText(rate: ReportRate) {
  return rate.sufficient && rate.percent !== null ? rate.percent.toFixed(1) : "insufficient data";
}

function Section({ title, bases, description, onExport, children }: {
  title: string;
  bases: ReportBasis[];
  description?: ReactNode;
  onExport?: () => void;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold tracking-tight text-ink">{title}</h3>
            {bases.map((basis) => <BasisTag key={basis} basis={basis} />)}
          </div>
          {description && <p className={`max-w-3xl ${helpClassName}`}>{description}</p>}
        </div>
        {onExport && <Button variant="secondary" onClick={onExport}><HiDownload aria-hidden="true" className="h-4 w-4" />CSV</Button>}
      </div>
      {children}
    </section>
  );
}

function Kpi({ label, basis, children, note }: { label: string; basis: ReportBasis; children: ReactNode; note?: ReactNode }) {
  return (
    <div className="flex min-w-0 rounded-[2rem] border border-border/70 bg-surface p-4 flex-col">
      <div className="flex items-start justify-between gap-2"><span className="min-w-0 text-[10px] font-bold uppercase leading-tight tracking-[0.11em] text-ink/60">{label}</span><BasisTag basis={basis} /></div>
      <div className="min-w-0 overflow-hidden text-ellipsis whitespace-nowrap mt-2 text-xl font-semibold tracking-tight text-ink tabular-nums sm:text-2xl">{children}</div>
      {note && <p className="mt-1 text-[10px] leading-snug text-ink/60">{note}</p>}
    </div>
  );
}

/**
 * One filter in the wrapping filter bar. Full width on phones; from sm up each field takes a
 * sensible share of the row (never narrower than a full date / "All platforms" label) and the
 * row wraps to a new line instead of squeezing the pills into ovals.
 */
const filterFieldClassName = "w-full min-w-0 sm:w-auto sm:flex-1 sm:basis-44 sm:min-w-[10rem] sm:max-w-[15rem]";

function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return <div className={`flex flex-col gap-1.5 ${filterFieldClassName}`}><span className={`truncate whitespace-nowrap pl-1 ${labelClassName}`} title={label}>{label}</span>{children}</div>;
}

/* ---------- Panel ---------- */

export function PreflightReportsPanel() {
  const [period, setPeriod] = useState<{ from: string; to: string }>(defaultWindow);
  const [clientUid, setClientUid] = useState("");
  const [platform, setPlatform] = useState("");
  const [billerUid, setBillerUid] = useState("");
  const [groupBy, setGroupBy] = useState<ReportGroupBy>("CLIENT");
  const invalidWindow = Boolean(period.from && period.to && period.from > period.to);

  const load = useCallback((signal: AbortSignal) => getPreflightReport({
    from: period.from || undefined, to: period.to || undefined, clientProfileUid: clientUid || undefined,
    platform: platform || undefined, billerUid: billerUid || undefined, groupBy,
  }, signal), [period.from, period.to, clientUid, platform, billerUid, groupBy]);
  const query = useBillingQuery(load);

  // Keep the last report on screen while the next one loads, so filters do not flicker.
  const [kept, setKept] = useState<PreflightReport>();
  if (query.data && query.data !== kept) setKept(query.data);
  const report = query.data ?? kept;
  const min = report?.minimumSample ?? 3;
  const filtered = Boolean(clientUid || platform || billerUid);

  function reset() {
    setPeriod(defaultWindow());
    setClientUid("");
    setPlatform("");
    setBillerUid("");
  }

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Preflight reports" className={panelClassName}>
        <PanelHeader
          eyebrow="Preflight"
          title="Reports"
          description="First-pass acceptance, cycle time, cash timing, rejections and recurring guideline themes for invoices first checked in the period. Recorded figures come from outcomes and checks stored in Lysp; estimates come from findings and are never added to recorded amounts."
        />

        <div className="mt-6 flex flex-wrap items-end gap-3">
          <FilterField label="First checked from">
            <DatePicker value={period.from} onChange={(from) => setPeriod((current) => ({ ...current, from }))} placeholder="Any date" />
          </FilterField>
          <FilterField label="First checked to">
            <DatePicker value={period.to} onChange={(to) => setPeriod((current) => ({ ...current, to }))} placeholder="Any date" error={invalidWindow ? "Must be after the start date" : undefined} />
          </FilterField>
          <Select className={filterFieldClassName} label="Client" ariaLabel="Client" value={clientUid} onChange={setClientUid}
            options={[{ value: "", label: "All clients" }, ...(report?.options.clients ?? [])]} />
          <Select className={filterFieldClassName} label="Platform" ariaLabel="Platform" value={platform} onChange={setPlatform}
            options={[{ value: "", label: "All platforms" }, ...(report?.options.platforms ?? [])]} />
          <Select className={filterFieldClassName} label="Biller" ariaLabel="Biller" value={billerUid} onChange={setBillerUid}
            options={[{ value: "", label: "All billers" }, ...(report?.options.billers ?? [])]} />
          <div className="flex shrink-0 gap-2">
            <Button variant="secondary" onClick={() => setPeriod({ from: "", to: "" })}>All time</Button>
            <Button variant="secondary" onClick={reset}>Reset</Button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-4 text-xs text-ink/60">
          <span className="flex min-w-0 items-center gap-2"><BasisTag basis="RECORDED" />Outcome events, check history and partner rulings stored in Lysp</span>
          <span className="flex min-w-0 items-center gap-2"><BasisTag basis="ESTIMATE" />Derived from findings; not a confirmed client decision</span>
          <span>Rates and times need at least {min} invoices.</span>
        </div>
      </section>

      {invalidWindow ? (
        <Alert variant="warning" message="The start date is after the end date. Choose a valid period." />
      ) : !report ? (
        <QueryFeedback {...query} />
      ) : (
        <div className={`flex flex-col gap-6 transition-opacity ${query.loading ? "opacity-60" : ""}`} aria-busy={query.loading}>
          {query.error && <QueryFeedback {...query} />}
          {report.truncated && <Alert variant="warning" message={`This period has more than ${report.invoiceLimit.toLocaleString()} checked invoices. Only the most recent ${report.invoiceLimit.toLocaleString()} are included; narrow the dates for complete figures.`} />}
          {report.overall.invoicesChecked === 0 ? (
            <EmptyState
              title={filtered ? "No invoices match these filters" : "No invoices were first checked in this period"}
              description={filtered ? "Clear a filter or widen the dates." : "Check invoices in Preflight, then record their outcomes to see first-pass acceptance and cycle time here."}
            />
          ) : (
            <ReportBody report={report} groupBy={groupBy} onGroupBy={setGroupBy} />
          )}
        </div>
      )}
      <BeforeAfterReport clientProfileUid={clientUid || undefined} platform={platform || undefined} />
    </div>
  );
}

function fileStem(report: PreflightReport) {
  const from = report.filter.from ?? "start";
  const to = report.filter.to ?? "today";
  return `preflight-${from}-to-${to}`;
}

/** One currency or several: with several, say plainly that the headline combines them and show each. */
function firstPassNote(row: ReportGroupRow) {
  const base = `Of ${row.decidedInvoices.toLocaleString()} invoices with a recorded decision${row.firstPassLabel ? ` (${row.firstPassLabel})` : ""}`;
  const currencies = row.firstPassByCurrency ?? [];
  if (currencies.length < 2) return base;
  const combined = row.firstPassAcceptance.sufficient && row.firstPassAcceptance.percent !== null
    ? `All currencies combined: ${row.firstPassAcceptance.percent.toFixed(1)}% (${row.firstPassAcceptance.count} of ${row.firstPassAcceptance.n}). ` : "";
  return `${combined}By currency: ${currencies.map((c) => `${c.currency} ${c.accepted} of ${c.decided}`).join(", ")}. Invoices in more than one currency are counted together here; nothing is converted.`;
}

function ReportBody({ report, groupBy, onGroupBy }: { report: PreflightReport; groupBy: ReportGroupBy; onGroupBy: (id: ReportGroupBy) => void }) {
  const { overall, groups, reasons, themes, minimumSample: min } = report;
  const [findingRuleKey, setFindingRuleKey] = useState("");
  const noun = GROUP_NOUN[report.filter.groupBy];
  const stem = fileStem(report);
  const visibleThemes = filterThemes(themes, findingRuleKey);
  const visibleAssociations = filterAssociatedFindings(reasons.associatedFindings, findingRuleKey);
  const findingRuleOptions = [...themes, ...reasons.associatedFindings].reduce<{ value: string; label: string }[]>((options, item) => {
    const value = `${item.code}:${item.ruleUid ?? ""}`;
    if (!options.some((option) => option.value === value)) {
      options.push({ value, label: item.ruleLabel ? `${item.label} · ${item.ruleLabel}` : item.label });
    }
    return options;
  }, []).sort((a, b) => a.label.localeCompare(b.label));
  const maxTheme = Math.max(1, ...visibleThemes.map((theme) => theme.invoices));

  return (
    <>
      {report.scopeNote && <p role="note" className="text-xs text-ink/60" data-testid="report-scope-note">{report.scopeNote}</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="First-pass acceptance" basis="RECORDED" note={firstPassNote(overall)}>
          {overall.firstPassAcceptance.sufficient && overall.firstPassAcceptance.percent !== null ? `${overall.firstPassAcceptance.percent.toFixed(1)}%` : <Insufficient n={overall.firstPassAcceptance.n} min={min} message={overall.firstPassMessage} />}
        </Kpi>
        <Kpi label="First check to decision" basis="RECORDED" note={overall.checkToOutcome.sufficient ? `Median · p90 ${days(overall.checkToOutcome.p90Days)} · n=${overall.checkToOutcome.n}` : "Median days to the first recorded decision"}>
          {overall.checkToOutcome.sufficient ? days(overall.checkToOutcome.medianDays) : <Insufficient n={overall.checkToOutcome.n} min={min} />}
        </Kpi>
        <Kpi label="Rejected or reduced" basis="RECORDED" note={`${overall.rejectedInvoices} rejected · ${overall.reducedInvoices} reduced of ${overall.invoicesChecked.toLocaleString()} checked`}>
          {(reasons.recorded.rejectedInvoices + reasons.recorded.reducedInvoices).toLocaleString()}
        </Kpi>
        <Kpi label="Potential exposure on latest checks" basis="ESTIMATE" note="Flagged by findings; not a recorded reduction">
          <span className="text-lg"><Amounts amounts={overall.estimatedExposure} /></span>
        </Kpi>
        <Kpi label="Days to cash" basis="RECORDED" note={overall.daysToCash.sufficient ? `Median · p90 ${days(overall.daysToCash.p90Days)} · n=${overall.daysToCash.n}` : "Median days from submission to final payment"}>
          {overall.daysToCash.sufficient ? days(overall.daysToCash.medianDays) : <Insufficient n={overall.daysToCash.n} min={min} />}
        </Kpi>
        <Kpi label="Client reductions" basis="RECORDED" note="Recorded reductions the client made">
          <span className="text-lg"><Amounts amounts={overall.recordedReductions} /></span>
        </Kpi>
        <Kpi label="Write-downs and write-offs" basis="RECORDED" note="Recorded by the firm; kept apart from client reductions">
          <span className="text-lg"><Amounts amounts={overall.writeDowns} /></span>
        </Kpi>
      </div>

      <div className={`${panelClassName} space-y-8`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs tabs={GROUP_TABS} activeId={groupBy} onChange={onGroupBy} />
          <span className="text-xs tabular-nums text-ink/60">{overall.invoicesChecked.toLocaleString()} invoices first checked in scope</span>
        </div>

        <Section
          title="First-pass acceptance"
          bases={["RECORDED"]}
          description="Share of invoices with a recorded decision (accepted, rejected or reduced) that were accepted on the first submitted revision with no rejection or reduction. Invoices still awaiting a decision are not counted."
          onExport={() => saveCsv(`${stem}-first-pass-by-${noun.toLowerCase()}.csv`,
            [noun, "Invoices checked", "Decided (n)", "First-pass accepted", "First-pass %", "Basis"],
            groups.map((row): CsvCell[] => [row.label, row.invoicesChecked, row.decidedInvoices, row.firstPassAcceptance.count, rateText(row.firstPassAcceptance), "RECORDED"]))}
        >
          {overall.decidedInvoices === 0 ? (
            <EmptyNote>No outcomes recorded yet. Record accepted, rejected or reduced outcomes on checked invoices to measure first-pass acceptance.</EmptyNote>
          ) : (
            <TableCard>
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead><tr className={tableHeadRowClassName}>
                  <th scope="col" className={thClassName}>{noun}</th>
                  <th scope="col" className={`${thClassName} text-right`}>Checked</th>
                  <th scope="col" className={`${thClassName} text-right`}>Decided (n)</th>
                  <th scope="col" className={`${thClassName} w-1/3`}>First-pass acceptance</th>
                </tr></thead>
                <tbody className="divide-y divide-border">
                  {groups.map((row) => (
                    <tr key={row.key} className="transition-colors hover:bg-field/50">
                      <td className={`${tdClassName} font-semibold text-ink`}>{row.label}</td>
                      <td className={`${tdClassName} text-right tabular-nums text-ink/70`}>{row.invoicesChecked.toLocaleString()}</td>
                      <td className={`${tdClassName} text-right tabular-nums text-ink/70`}>{row.decidedInvoices.toLocaleString()}</td>
                      <td className={tdClassName}><RateCell rate={row.firstPassAcceptance} min={min} withBar message={row.firstPassMessage} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableCard>
          )}
        </Section>

        <Section
          title="Cycle time"
          bases={["RECORDED"]}
          description="Rework: days from the first to the latest Preflight check, for invoices checked more than once. Decision: calendar days from the first check to the first recorded accepted, rejected or reduced date. Median and 90th percentile."
          onExport={() => saveCsv(`${stem}-cycle-time-by-${noun.toLowerCase()}.csv`,
            [noun, "Rework median days", "Rework p90 days", "Rework n", "Decision median days", "Decision p90 days", "Decision n", "Basis"],
            groups.map((row): CsvCell[] => [row.label, row.checkToLatestCheck.medianDays, row.checkToLatestCheck.p90Days, row.checkToLatestCheck.n,
              row.checkToOutcome.medianDays, row.checkToOutcome.p90Days, row.checkToOutcome.n, "RECORDED"]))}
        >
          <TableCard>
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className={tableHeadRowClassName}>
                  <th scope="col" rowSpan={2} className={thClassName}>{noun}</th>
                  <th scope="colgroup" colSpan={3} className={`${thClassName} border-l border-border text-center`}>First check → latest check</th>
                  <th scope="colgroup" colSpan={3} className={`${thClassName} border-l border-border text-center`}>First check → recorded decision</th>
                </tr>
                <tr className={tableHeadRowClassName}>
                  <th scope="col" className={`${thClassName} border-l border-border text-right`}>Median</th>
                  <th scope="col" className={`${thClassName} text-right`}>p90</th>
                  <th scope="col" className={`${thClassName} text-right`}>n</th>
                  <th scope="col" className={`${thClassName} border-l border-border text-right`}>Median</th>
                  <th scope="col" className={`${thClassName} text-right`}>p90</th>
                  <th scope="col" className={`${thClassName} text-right`}>n</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {groups.map((row) => (
                  <tr key={row.key} className="transition-colors hover:bg-field/50">
                    <td className={`${tdClassName} font-semibold text-ink`}>{row.label}</td>
                    <DurationCells duration={row.checkToLatestCheck} min={min} />
                    <DurationCells duration={row.checkToOutcome} min={min} />
                  </tr>
                ))}
              </tbody>
            </table>
          </TableCard>
        </Section>

        <Section
          title="Days to cash"
          bases={["RECORDED"]}
          description="Calendar days from the first recorded submission to the last payment for settled invoices with no reversal or refund. Rejected invoices are shown as cash delayed; they are not counted as reductions of invoice value."
          onExport={() => {
            const csv = cashDelayCsv(noun, groups);
            saveCsv(`${stem}-days-to-cash-by-${noun.toLowerCase()}.csv`, csv.header, csv.rows);
          }}
        >
          {groups.length === 0 ? (
            <EmptyNote>No grouped invoices to report.</EmptyNote>
          ) : (
            <>
              <div className="grid gap-3 lg:hidden">
                {groups.map((row) => (
                  <div key={row.key} className="min-w-0 space-y-3 rounded-2xl border border-border bg-surface p-4">
                    <p className="break-words font-semibold text-ink">{row.label}</p>
                    <dl className="grid grid-cols-1 gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
                      <div><dt className={labelClassName}>Settled invoices (n)</dt><dd className="mt-1 tabular-nums text-ink/70">{row.daysToCash.n.toLocaleString()}</dd></div>
                      <div><dt className={labelClassName}>Median days to cash</dt><dd className="mt-1 font-semibold tabular-nums text-ink">{row.daysToCash.sufficient ? days(row.daysToCash.medianDays) : `Insufficient data (${row.daysToCash.n}/${min})`}</dd></div>
                      <div><dt className={labelClassName}>p90 days to cash</dt><dd className="mt-1 tabular-nums text-ink/70">{row.daysToCash.sufficient ? days(row.daysToCash.p90Days) : `Insufficient data (${row.daysToCash.n}/${min})`}</dd></div>
                      <div><dt className={labelClassName}>Rejected invoices (cash delayed)</dt><dd className="mt-1 tabular-nums text-ink/70">{row.rejectedInvoices.toLocaleString()}</dd></div>
                    </dl>
                  </div>
                ))}
              </div>
              <TableCard className="hidden lg:block">
                <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                  <thead><tr className={tableHeadRowClassName}>
                    <th scope="col" className={thClassName}>{noun}</th>
                    <th scope="col" className={`${thClassName} text-right`}>Settled invoices (n)</th>
                    <th scope="col" className={`${thClassName} text-right`}>Median days to cash</th>
                    <th scope="col" className={`${thClassName} text-right`}>p90 days to cash</th>
                    <th scope="col" className={`${thClassName} text-right`}>Rejected invoices (cash delayed)</th>
                  </tr></thead>
                  <tbody className="divide-y divide-border">
                    {groups.map((row) => (
                      <tr key={row.key} className="transition-colors hover:bg-field/50">
                        <td className={`${tdClassName} font-semibold text-ink`}>{row.label}</td>
                        <td className={`${tdClassName} text-right tabular-nums text-ink/70`}>{row.daysToCash.n.toLocaleString()}</td>
                        <td className={`${tdClassName} text-right font-semibold tabular-nums`}>{row.daysToCash.sufficient ? days(row.daysToCash.medianDays) : <Insufficient n={row.daysToCash.n} min={min} />}</td>
                        <td className={`${tdClassName} text-right tabular-nums text-ink/70`}>{row.daysToCash.sufficient ? days(row.daysToCash.p90Days) : <Insufficient n={row.daysToCash.n} min={min} />}</td>
                        <td className={`${tdClassName} text-right tabular-nums text-ink/70`}>{row.rejectedInvoices.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableCard>
            </>
          )}
        </Section>

        <Section
          title="Rejections, reductions and write-downs"
          bases={["RECORDED"]}
          description={<>From recorded outcomes. {reasons.recorded.rejectionEvents.toLocaleString()} rejection and {reasons.recorded.reductionEvents.toLocaleString()} reduction events across {reasons.recorded.decidedInvoices.toLocaleString()} decided invoices. Client reductions and firm write-downs and write-offs are shown separately in each recorded currency.</>}
          onExport={() => {
            const csv = outcomeCsv(noun, groups);
            saveCsv(`${stem}-rejections-by-${noun.toLowerCase()}.csv`, csv.header, csv.rows);
          }}
        >
          {groups.length === 0 ? (
            <EmptyNote>No grouped outcomes to report.</EmptyNote>
          ) : (
            <>
              <div className="grid gap-3 lg:hidden">
                {groups.map((row) => (
                  <div key={row.key} className="min-w-0 space-y-3 rounded-2xl border border-border bg-surface p-4">
                    <p className="break-words font-semibold text-ink">{row.label}</p>
                    <dl className="grid grid-cols-1 gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
                      <div><dt className={labelClassName}>Decided (n)</dt><dd className="mt-1 tabular-nums text-ink/70">{row.decidedInvoices.toLocaleString()}</dd></div>
                      <div><dt className={labelClassName}>Rejected</dt><dd className="mt-1"><RateCell rate={row.rejectionRate} min={min} /></dd></div>
                      <div><dt className={labelClassName}>Reduced</dt><dd className="mt-1"><RateCell rate={row.reductionRate} min={min} /></dd></div>
                      <div><dt className={labelClassName}>Recorded reductions</dt><dd className="mt-1"><Amounts amounts={row.recordedReductions} /></dd></div>
                      <div><dt className={labelClassName}>Write-downs and write-offs</dt><dd className="mt-1"><Amounts amounts={row.writeDowns} /></dd></div>
                    </dl>
                  </div>
                ))}
              </div>
              <TableCard className="hidden lg:block">
                <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                  <thead><tr className={tableHeadRowClassName}>
                    <th scope="col" className={thClassName}>{noun}</th>
                    <th scope="col" className={`${thClassName} text-right`}>Decided (n)</th>
                    <th scope="col" className={thClassName}>Rejected</th>
                    <th scope="col" className={thClassName}>Reduced</th>
                    <th scope="col" className={`${thClassName} text-right`}>Recorded reductions</th>
                    <th scope="col" className={`${thClassName} text-right`}>Write-downs and write-offs</th>
                  </tr></thead>
                  <tbody className="divide-y divide-border">
                    {groups.map((row) => (
                      <tr key={row.key} className="transition-colors hover:bg-field/50">
                        <td className={`${tdClassName} font-semibold text-ink`}>{row.label}</td>
                        <td className={`${tdClassName} text-right tabular-nums text-ink/70`}>{row.decidedInvoices.toLocaleString()}</td>
                        <td className={tdClassName}><RateCell rate={row.rejectionRate} min={min} /></td>
                        <td className={tdClassName}><RateCell rate={row.reductionRate} min={min} /></td>
                        <td className={`${tdClassName} text-right`}><Amounts amounts={row.recordedReductions} /></td>
                        <td className={`${tdClassName} text-right`}><Amounts amounts={row.writeDowns} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableCard>
            </>
          )}
        </Section>

        <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-surface p-4">
          <Select
            className="w-full min-w-0 sm:max-w-2xl"
            label="Finding or guideline rule"
            ariaLabel="Filter finding and guideline rule associations"
            value={findingRuleKey}
            onChange={setFindingRuleKey}
            options={[{ value: "", label: "All findings and rules" }, ...findingRuleOptions]}
          />
          <p className="min-w-0 flex-1 pb-2 text-xs leading-relaxed text-ink/60">
            This filter applies to both finding associations and recurring guideline themes. Recorded outcome totals and cash timing remain for the full report scope.
          </p>
        </div>

        <Section
          title="Findings on rejected or reduced revisions"
          bases={["ESTIMATE"]}
          description="Lysp does not record the client's stated reason. These are the findings present on the exact revision the client rejected or reduced — a likely cause, not a confirmed one."
          onExport={visibleAssociations.length === 0 ? undefined : () => saveCsv(`${stem}-findings-on-rejected-revisions.csv`,
            ["Finding", "Code", "Guideline rule", "Rule UID", "Rejected invoices", "Reduced invoices", "Basis"],
            visibleAssociations.map((row): CsvCell[] => [row.label, row.code, row.ruleLabel, row.ruleUid, row.rejectedInvoices, row.reducedInvoices, "ESTIMATE"]))}
        >
          {visibleAssociations.length === 0 ? (
            <EmptyNote>{findingRuleKey ? "No rejected or reduced revision associations match this finding and rule." : reasons.recorded.rejectedInvoices + reasons.recorded.reducedInvoices === 0 ? "No rejected or reduced invoices in scope." : "The rejected or reduced revisions had no findings."}</EmptyNote>
          ) : (
            <TableCard>
              <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                <thead><tr className={tableHeadRowClassName}>
                  <th scope="col" className={thClassName}>Finding</th>
                  <th scope="col" className={thClassName}>Guideline rule</th>
                  <th scope="col" className={`${thClassName} text-right`}>Rejected invoices</th>
                  <th scope="col" className={`${thClassName} text-right`}>Reduced invoices</th>
                </tr></thead>
                <tbody className="divide-y divide-border">
                  {visibleAssociations.map((row) => (
                    <tr key={`${row.code}:${row.ruleUid ?? ""}`} className="transition-colors hover:bg-field/50">
                      <td className={`${tdClassName} font-semibold text-ink`}>{row.label}</td>
                      <td className={`${tdClassName} text-ink/70`}>{row.ruleLabel ?? <span className="text-ink/40">No linked rule</span>}</td>
                      <td className={`${tdClassName} text-right tabular-nums`}>{row.rejectedInvoices.toLocaleString()}</td>
                      <td className={`${tdClassName} text-right tabular-nums`}>{row.reducedInvoices.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableCard>
          )}
        </Section>

        <Section
          title="Recurring guideline themes"
          bases={["RECORDED", "ESTIMATE"]}
          description="The most frequent findings by number of invoices affected, across every revision. Counts and partner rulings are recorded; potential exposure is an estimate. An invoice flagged at both levels counts under Hold and Review."
          onExport={visibleThemes.length === 0 ? undefined : () => saveCsv(`${stem}-recurring-themes.csv`,
            ["Theme", "Code", "Guideline rule", "Invoices", "Hold", "Review", "On first revision", "Still on latest revision", "Partner verified compliant", "Partner not compliant", "Estimated exposure (ESTIMATE)"],
            visibleThemes.map((row): CsvCell[] => [row.label, row.code, row.ruleLabel, row.invoices, row.holdInvoices, row.reviewInvoices, row.firstRevisionInvoices, row.openOnLatestInvoices, row.partnerVerifiedCompliant, row.partnerNotCompliant, amountsText(row.estimatedExposure)]))}
        >
          {visibleThemes.length === 0 ? (
            <EmptyNote>{findingRuleKey ? "No recurring themes match this finding and rule." : "No findings on the invoices in scope."}</EmptyNote>
          ) : (
            <TableCard>
              <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                <thead><tr className={tableHeadRowClassName}>
                  <th scope="col" className={thClassName}>Theme</th>
                  <th scope="col" className={`${thClassName} w-40`}>Invoices</th>
                  <th scope="col" className={`${thClassName} text-right`}>Hold</th>
                  <th scope="col" className={`${thClassName} text-right`}>Review</th>
                  <th scope="col" className={`${thClassName} text-right`}>First revision</th>
                  <th scope="col" className={`${thClassName} text-right`}>Still open</th>
                  <th scope="col" className={`${thClassName} text-right`}>Partner rulings</th>
                  <th scope="col" className={`${thClassName} text-right`}>Exposure <span className="font-normal">(est.)</span></th>
                </tr></thead>
                <tbody className="divide-y divide-border">
                  {visibleThemes.map((row) => (
                    <tr key={`${row.code}:${row.ruleUid ?? ""}`} className="transition-colors hover:bg-field/50">
                      <td className={tdClassName}>
                        <p className="font-semibold text-ink">{row.label}</p>
                        {row.ruleLabel && <p className="mt-0.5 text-xs text-ink/60">{row.ruleLabel}</p>}
                      </td>
                      <td className={tdClassName}>
                        <div className="flex flex-col gap-1.5">
                          <span className="font-semibold tabular-nums">{row.invoices.toLocaleString()}</span>
                          <Bar percent={(row.invoices / maxTheme) * 100} label={`${row.invoices} invoices`} />
                        </div>
                      </td>
                      <td className={`${tdClassName} text-right tabular-nums`}>{row.holdInvoices.toLocaleString()}</td>
                      <td className={`${tdClassName} text-right tabular-nums`}>{row.reviewInvoices.toLocaleString()}</td>
                      <td className={`${tdClassName} text-right tabular-nums text-ink/70`}>{row.firstRevisionInvoices.toLocaleString()}</td>
                      <td className={`${tdClassName} text-right tabular-nums text-ink/70`}>{row.openOnLatestInvoices.toLocaleString()}</td>
                      <td className={`${tdClassName} text-right text-xs text-ink/70`}>
                        {row.ruleUid && (row.partnerVerifiedCompliant > 0 || row.partnerNotCompliant > 0)
                          ? <span className="whitespace-nowrap tabular-nums">{row.partnerVerifiedCompliant} compliant · {row.partnerNotCompliant} not</span>
                          : <span className="text-ink/40">—</span>}
                      </td>
                      <td className={`${tdClassName} text-right text-ink/70`}><Amounts amounts={row.estimatedExposure} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableCard>
          )}
        </Section>

        <p className={helpClassName}>
          Scope: invoices whose first Preflight check falls in the period. Platform is the billing route on the latest check; biller is the user who ran the first check. Generated {formatDateTime(report.generatedAt)}.
        </p>
      </div>
    </>
  );
}

