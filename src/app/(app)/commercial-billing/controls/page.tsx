"use client";

import { localToday } from "@/lib/utils/format";
import { PermissionGate } from "@/components/shared/PermissionGate";
import { StatCard } from "@/components/ui/StatCard";
import React, { useCallback, useEffect, useState } from "react";
import { Select } from "@/components/ui/Select";
import { humanLabel } from "@/modules/commercial-billing/billing-ui";
import { rejectionRowPresentation } from "@/modules/commercial-billing/rejectionRowPresentation";
import { PlatformPackReview } from "@/modules/commercial-billing/PlatformPackReview";
import { listClientCoverage } from "@/lib/api/modules/client-coverage.api";
import {
  completeRenewal,
  deleteRejectionLog,
  draftNotice,
  getRejectionBaseline,
  getRejectionCoverage,
  getRejectionRows,
  getRoutingSetting,
  saveRoutingSetting,
  type RoutingSetting,
  getRuleScorecard,
  importRejectionLog,
  listNotices,
  listRejectionLogs,
  listRenewals,
  lookupRates,
  publishNotice,
  readEngagementLetter,
  recheckRejectionLog,
  withdrawNotice,
  type BaselineRow,
  type ClientNotice,
  type LetterReading,
  type RatebookLookup,
  type RejectionCoverage,
  type RejectionImport,
  type RejectionRow,
  type RejectionRecheck,
  type RenewalTask,
  type Scorecard,
} from "@/lib/api/modules/billing-controls.api";
import { listChecks, listGuidelineSourceDocuments } from "@/lib/api/modules/preflight.api";
import { listIngestionRuns } from "@/lib/api/modules/guideline-ingestion.api";
import { formatDate as sharedFormatDate } from "@/lib/utils/format";
import { formatDate as fmtDate } from "@/lib/utils/format";
import { SkeletonLines } from "@/components/ui/Skeleton";
import { fieldClassName } from "@/components/ui/Input";
import { CheckboxCard } from "@/components/ui/CheckboxCard";
import { HiOutlineBell, HiOutlineCalendar, HiOutlineChartBar, HiOutlineDocumentSearch, HiOutlineDocumentText, HiOutlineExclamationCircle, HiOutlineScale, HiOutlineShieldCheck, HiOutlineUpload } from "react-icons/hi";

type CheckPage = Awaited<ReturnType<typeof listChecks>>;

function message(error: unknown, fallback: string) {
  return (error as { response?: { data?: { message?: string } } })?.response?.data?.message ?? fallback;
}

const field = fieldClassName;
const button =
  "inline-flex h-9 shrink-0 items-center justify-center rounded-full bg-ink px-4 text-xs font-bold text-on-primary transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-35";
const ghost =
  "inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface px-4 text-xs font-bold text-ink transition hover:border-ink/40 hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:opacity-35";
const fieldLabel = "flex min-w-0 flex-col gap-1.5 text-[10px] font-bold uppercase tracking-wider text-ink/55";
const th = "whitespace-nowrap px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-ink/50";
const td = "px-4 py-2.5";
const eyebrow = "text-[10px] font-bold uppercase tracking-[0.18em] text-ink/50";

function Card({ title, note, icon, aside, children }: {
  title: string; note?: string; icon?: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <section aria-label={title} className="flex h-full min-w-0 flex-col overflow-hidden rounded-[2rem] border border-border/70 bg-surface">
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 border-b border-border/70 px-5 py-4">
        <div className="flex min-w-[14rem] flex-1 items-start gap-3">
          {icon && <span aria-hidden className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl border border-border bg-field text-ink/75 [&>svg]:size-4">{icon}</span>}
          <div className="min-w-0">
            <h3 className="text-[15px] font-bold tracking-tight text-ink">{title}</h3>
            {note && <p className="mt-0.5 text-xs leading-5 text-ink/55">{note}</p>}
          </div>
        </div>
        {aside && <div className="shrink-0">{aside}</div>}
      </header>
      <div className="flex flex-1 flex-col gap-4 p-5">{children}</div>
    </section>
  );
}

function State({ text }: { text: string }) {
  return <p className="flex min-h-[3.25rem] items-center rounded-xl bg-field/70 px-4 py-3 text-xs leading-5 text-ink/55">{text}</p>;
}

function Problem({ text }: { text: string | null }) {
  if (!text) return null;
  return <p role="alert" className="rounded-xl border border-ink/25 bg-field/60 px-4 py-3 text-xs font-medium leading-5 text-ink">{text}</p>;
}

function FileInput({ id, label, accept, hint, onFile }: { id: string; label: string; accept: string; hint: string; onFile: (f: File | null) => void }) {
  const [name, setName] = useState<string | null>(null);
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <span className="text-[10px] font-bold uppercase tracking-wider text-ink/55">{label}</span>
      <label htmlFor={id} className="flex min-h-[3.25rem] cursor-pointer items-center gap-3 rounded-xl border border-dashed border-border bg-field/50 px-3.5 py-2.5 transition hover:border-ink/40 hover:bg-field has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink">
        <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-ink/70"><HiOutlineUpload className="size-4" /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-ink">{name ?? "Choose a file"}</span>
          <span className="block text-xs text-ink/50">{name ? "Click to choose another" : hint}</span>
        </span>
        <input
          id={id}
          type="file"
          accept={accept}
          className="sr-only"
          onChange={(e) => { const f = e.target.files?.[0] ?? null; setName(f?.name ?? null); onFile(f); }}
        />
      </label>
    </div>
  );
}

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-full border border-border bg-field p-0.5">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={`h-7 rounded-full px-3 text-[11px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink ${value === o.value ? "bg-ink text-on-primary" : "text-ink/60 hover:text-ink"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Stat({ label, value, caption }: { label: string; value: React.ReactNode; caption?: React.ReactNode }) {
  return <StatCard label={label} value={value} caption={caption} />;
}

function Section({ id, index, title, note, children }: { id: string; index: string; title: string; note: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="flex scroll-mt-24 flex-col gap-4">
      <div className="flex items-end justify-between gap-4 border-b border-border pb-3">
        <div>
          <p className={`${eyebrow} tabular-nums`}>{index}</p>
          <h2 id={`${id}-title`} className="mt-1 text-lg font-bold tracking-tight text-ink">{title}</h2>
        </div>
        <p className="hidden max-w-sm text-right text-xs leading-5 text-ink/55 md:block">{note}</p>
      </div>
      {children}
    </section>
  );
}

const money = (n: number) => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const words = humanLabel;

/* ------------------------------------------------------------------ Ratebook lookup, renewals, letter reading */

function RoutingSettingCard({ routing, onSaved }: { routing: RoutingSetting | null; onSaved: (value: RoutingSetting) => void }) {
  const [strategic, setStrategic] = useState(true);
  const [g30, setG30] = useState(true);
  const [team, setTeam] = useState("Pricing");
  const [strategicLabel, setStrategicLabel] = useState("");
  const [groupLabel, setGroupLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  // Copy a newly loaded or saved setting into the form while rendering, not in an effect.
  const [shown, setShown] = useState<RoutingSetting | null>(null);
  if (routing && routing !== shown) {
    setShown(routing);
    setStrategic(routing.routeStrategic);
    setG30(routing.routeG30);
    setTeam(routing.teamName);
    setStrategicLabel(routing.strategicLabel ?? "");
    setGroupLabel(routing.groupLabel ?? "");
  }
  const save = async () => {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      onSaved(await saveRoutingSetting({ routeStrategic: strategic, routeG30: g30, teamName: team, strategicLabel, groupLabel }));
      setSaved(true);
    } catch (e) {
      setError(message(e, "The routing setting could not be saved."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card title="Who handles routed clients" icon={<HiOutlineShieldCheck />} note="Choose which client groups are sent to a pricing request when someone without rate access looks them up, and which team handles them.">
      {!routing && <SkeletonLines label="Loading routing setting" className="py-1" />}
      {routing && (
        <>
          <p className="rounded-xl bg-field/70 px-4 py-3 text-sm font-semibold text-ink">{routing.sentence}</p>
          <div className="flex flex-wrap gap-3">
            <CheckboxCard label={strategicLabel.trim() || "First routing group"} description="Sent to a pricing request" checked={strategic} onChange={setStrategic} />
            <CheckboxCard label={groupLabel.trim() || "Second routing group"} description="Sent to a pricing request" checked={g30} onChange={setG30} />
          </div>
          <label className={fieldLabel}>
            First routing group name
            <input className={field} value={strategicLabel} maxLength={80} onChange={(e) => setStrategicLabel(e.target.value)} />
          </label>
          <label className={fieldLabel}>
            Second routing group name
            <input className={field} value={groupLabel} maxLength={80} onChange={(e) => setGroupLabel(e.target.value)} />
          </label>
          <label className={fieldLabel}>
            Team that handles them
            <input aria-label="Team that handles routed clients" className={field} value={team} maxLength={80} onChange={(e) => setTeam(e.target.value)} />
          </label>
          <Problem text={error} />
          <div className="flex items-center gap-3">
            <button type="button" className={button} disabled={busy || team.trim() === ""} onClick={save}>Save routing</button>
            {saved && <span className="text-xs font-semibold text-ink/60" role="status">Saved</span>}
          </div>
        </>
      )}
    </Card>
  );
}

function RateLookup({ client, routing }: { client: string; routing: RoutingSetting | null }) {
  const [result, setResult] = useState<RatebookLookup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loading = Boolean(client) && result === null && error === null;

  useEffect(() => {
    if (!client) return;
    const controller = new AbortController();
    lookupRates(client, controller.signal)
      .then(setResult)
      .catch((e) => !controller.signal.aborted && setError(message(e, "Rates could not be looked up.")));
    return () => controller.abort();
  }, [client]);

  return (
    <Card title="Rate lookup" icon={<HiOutlineScale />} note={`Agreed rates for the client. What you see follows your role. ${routing?.sentence ?? ""}`.trim()}>
      {!client && <State text="Choose a client to look up its agreed rates." />}
      {loading && <SkeletonLines label="Looking up rates" className="py-1" />}
      <Problem text={error} />
      {result && (
        <>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
            <span className="rounded-full border border-border px-2.5 py-1 text-ink/70">{words(result.view)} view</span>
            {result.strategic && <span className="rounded-full bg-ink px-2.5 py-1 text-on-primary">{routing?.strategicLabel || "First routing group"}</span>}
            {result.g30 && <span className="rounded-full bg-ink px-2.5 py-1 text-on-primary">{routing?.groupLabel || "Second routing group"}</span>}
          </div>
          {result.message && <Problem text={result.message} />}
          {result.routedToPricing && result.pricingRequest && (
            <a className={`${button} inline-flex w-fit items-center`} href={`/pricing-requests?new=1&client=${encodeURIComponent(result.pricingRequest.clientProfileUid)}`}>
              Open a pricing request
            </a>
          )}
          {result.agreements.length === 0 ? (
            <State text="No agreement is recorded for this client." />
          ) : (
            <ul className="flex flex-col gap-3">
              {result.agreements.map((a) => (
                <li key={a.agreementUid} className="rounded-xl border border-border p-4 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-ink">Version <span className="tabular-nums">{a.version}</span> <span className="font-normal text-ink/55">· {a.matterReference ?? "All matters"}</span></div>
                      <div className="mt-0.5 text-xs text-ink/55 tabular-nums">{a.effectiveFrom ? fmtDate(a.effectiveFrom) : "Open"} – {a.effectiveTo ? fmtDate(a.effectiveTo) : "open"}</div>
                    </div>
                    <span className="rounded-full border border-border px-2.5 py-0.5 text-[11px] font-bold text-ink/70">{words(a.status)}</span>
                  </div>
                  {Object.keys(a.gradeRates).length > 0 && (
                    <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 border-t border-border/70 pt-3 text-xs sm:grid-cols-2">
                      {Object.entries(a.gradeRates).map(([g, r]) => (
                        <div key={g} className="flex items-baseline justify-between gap-2">
                          <dt className="truncate text-ink/55">{words(g)}</dt>
                          <dd className="font-semibold tabular-nums text-ink">{a.currency} {money(r)}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}

function Renewals() {
  const [status, setStatus] = useState<"OPEN" | "DONE" | "ALL">("OPEN");
  const [tasks, setTasks] = useState<RenewalTask[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback((signal?: AbortSignal) => {
    listRenewals(status, signal)
      .then(setTasks)
      .catch((e) => !signal?.aborted && setError(message(e, "Renewal tasks could not be loaded.")));
  }, [status]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const complete = async (uid: string) => {
    setBusy(uid);
    try {
      await completeRenewal(uid);
      load();
    } catch (e) {
      setError(message(e, "The task could not be completed."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card title="Renewals" icon={<HiOutlineCalendar />} note="Raised six and three months before an agreement ends."
      aside={<Segmented label="Show renewal tasks" value={status}
        onChange={(value) => { if (value === status) return; setTasks(null); setError(null); setStatus(value); }}
        options={[{ value: "OPEN", label: "Open" }, { value: "DONE", label: "Done" }, { value: "ALL", label: "All" }]} />}>
      <Problem text={error} />
      {tasks === null && !error && <SkeletonLines label="Loading renewal tasks" className="py-1" />}
      {tasks?.length === 0 && <State text="No renewal tasks." />}
      {tasks && tasks.length > 0 && (
        <ul className="divide-y divide-border/60">
          {tasks.map((t) => (
            <li key={t.uid} className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3 text-sm">
                <span className="flex size-11 shrink-0 flex-col items-center justify-center rounded-xl border border-border bg-field/60 leading-none">
                  <span className="text-sm font-bold tabular-nums text-ink">{t.daysToExpiry}</span>
                  <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-ink/45">days</span>
                </span>
                <div className="min-w-0">
                  <div className="truncate font-semibold text-ink">{t.clientName ?? t.clientProfileUid}</div>
                  <div className="text-xs text-ink/55 tabular-nums">
                    {t.window === "SIX_MONTHS" ? "Six-month" : "Three-month"} notice · ends {fmtDate(t.effectiveTo)}
                  </div>
                </div>
              </div>
              {t.status === "OPEN" ? (
                <button type="button" className={ghost} disabled={busy === t.uid} onClick={() => complete(t.uid)}>
                  {busy === t.uid ? "Saving…" : "Mark done"}
                </button>
              ) : (
                <span className="w-fit rounded-full border border-border px-2.5 py-0.5 text-[11px] font-bold text-ink/55">Done</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function LetterReader({ client }: { client: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [reading, setReading] = useState<LetterReading | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const letterGrades = reading ? Object.keys(reading.gradeRates) : [];
  const chosen = letterGrades.map((g) => mapping[g] ?? "");
  const unmapped = letterGrades.filter((g) => !mapping[g]);
  const duplicated = chosen.filter((code, index) => code && chosen.indexOf(code) !== index);
  const mappingReady = letterGrades.length > 0 && unmapped.length === 0 && duplicated.length === 0;

  const run = async (create: boolean) => {
    if (!file || !client) return;
    setBusy(true);
    setError(null);
    try {
      const result = await readEngagementLetter(file, client, create, create ? mapping : undefined);
      setReading(result);
      if (!create) {
        // Start from Lysp's suggestion; the user confirms or changes each one before drafting.
        const suggested: Record<string, string> = {};
        for (const s of result.gradeMapping ?? []) if (s.suggestedCode) suggested[s.letterGrade] = s.suggestedCode;
        setMapping(suggested);
      }
    } catch (e) {
      setError(message(e, "The letter could not be read."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Read an engagement letter" icon={<HiOutlineDocumentText />} note="For matters not priced in Lysp. The draft goes through the usual agree and live confirmation.">
      <FileInput id="letter-file" label="Engagement letter" hint="Text PDF or .docx" accept=".pdf,.docx" onFile={setFile} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={ghost} disabled={!file || !client || busy} onClick={() => run(false)}>Read</button>
        <button type="button" className={button} disabled={!file || !client || busy || !reading || !mappingReady || Boolean(reading.draft)} onClick={() => run(true)}>
          Draft agreement
        </button>
      </div>
      {!client && <State text="Choose a client first." />}
      {busy && <SkeletonLines label="Reading the letter" className="py-1" />}
      <Problem text={error} />
      {reading && (
        <div className="flex flex-col gap-2 text-sm">
          <p className="text-xs text-ink/60">
            {reading.currency ?? "No currency"} · from {reading.effectiveFrom ? fmtDate(reading.effectiveFrom) : "not found"} · to {reading.effectiveTo ? fmtDate(reading.effectiveTo) : "not stated"} · matter {reading.matterReference ?? "all"}
          </p>
          {Object.keys(reading.gradeRates).length > 0 && (
            <ul className="divide-y divide-border/60">
              {reading.evidence.filter((e) => e.field.startsWith("rate:")).map((e) => (
                <li key={e.field} className="flex flex-col py-2">
                  <span className="text-ink">{words(e.field.slice(5))} <span className="tabular-nums">{e.value}</span></span>
                  <span className="text-xs text-ink/50">“{e.line}”</span>
                </li>
              ))}
            </ul>
          )}
          {letterGrades.length > 0 && !reading.draft && (
            <fieldset className="flex flex-col gap-3 rounded-xl border border-border bg-field/30 px-4 py-4">
              <legend className="px-1 text-xs font-semibold text-ink">Map letter grades to firm grades</legend>
              <p className="text-xs text-ink/55">Lysp suggests a grade where it can. Confirm or change each one; the draft uses your firm grades.</p>
              {(reading.firmGrades ?? []).length === 0 ? (
                <State text="The firm has no grades set up. Add fee earner levels before drafting from a letter." />
              ) : letterGrades.map((g) => {
                const suggestion = reading.gradeMapping?.find((s) => s.letterGrade === g);
                const isDuplicate = Boolean(mapping[g]) && duplicated.includes(mapping[g]);
                return (
                  <div key={g} className="grid grid-cols-1 gap-1 text-xs text-ink/60 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-center sm:gap-3">
                    <span className="min-w-0 truncate text-sm text-ink">{words(g)} <span className="tabular-nums text-ink/60">{money(reading.gradeRates[g])}</span></span>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <Select
                        ariaLabel={`Firm grade for ${words(g)}`}
                        placeholder="Choose a firm grade"
                        value={mapping[g] ?? ""}
                        onChange={(value) => setMapping({ ...mapping, [g]: value })}
                        options={reading.firmGrades.map((fg) => ({ value: fg.code, label: `${fg.name} (${fg.code})` }))}
                      />
                      <span className={isDuplicate ? "text-ink" : "text-ink/50"}>
                        {isDuplicate ? "Already used for another letter grade" : suggestion?.basis === "REMEMBERED" ? "Suggested: your last choice"
                          : suggestion?.basis ? "Suggested from the grade name" : "No suggestion; choose one"}
                      </span>
                    </span>
                  </div>
                );
              })}
            </fieldset>
          )}
          {reading.notFound.length > 0 && <p className="text-xs text-ink/60">Not found: {reading.notFound.join(", ")}.</p>}
          {reading.warnings.map((w) => <p key={w} className="text-xs text-ink">{w}</p>)}
          {reading.draft && (
            <a className={`${button} w-fit`} href={`/commercial-billing?view=ratebook&agreement=${encodeURIComponent(reading.draft.agreementUid)}`}>
              Draft agreement created — open it
            </a>
          )}
        </div>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ Client notices */

const NOTICE_TYPES = ["BLACKOUT", "ACCRUAL", "ENTITY_CHANGE", "ADDRESS_CHANGE", "MATTER_MOVED", "CURRENCY_CHANGE"];

function Notices({ client }: { client: string }) {
  const [notices, setNotices] = useState<ClientNotice[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ noticeType: "BLACKOUT", effectiveFrom: "", effectiveTo: "", detail: "", matterReference: "", sourceNote: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback((signal?: AbortSignal) => {
    if (!client) return;
    listNotices(client, signal)
      .then(setNotices)
      .catch((e) => !signal?.aborted && setError(message(e, "Notices could not be loaded.")));
  }, [client]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const act = async (fn: () => Promise<unknown>, fallback: string) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      load();
    } catch (e) {
      setError(message(e, fallback));
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    act(async () => {
      await draftNotice(client, {
        noticeType: form.noticeType,
        effectiveFrom: form.effectiveFrom,
        effectiveTo: form.effectiveTo || undefined,
        detail: form.detail || undefined,
        matterReference: form.matterReference || undefined,
        sourceNote: form.sourceNote,
      });
      setForm((f) => ({ ...f, detail: "", sourceNote: "" }));
    }, "The notice could not be saved.");
  };

  return (
    <Card title="Client notices" icon={<HiOutlineBell />} note="Blackouts, accruals, entity or address changes. A different person publishes; published notices apply to every bill check.">
      {!client ? (
        <State text="Choose a client to see its notices." />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <form onSubmit={submit} className="grid grid-cols-1 content-start gap-3 rounded-xl border border-border bg-field/30 p-4 sm:grid-cols-2">
            <p className={`${eyebrow} sm:col-span-2`}>New notice</p>
            <div className={fieldLabel}>
              <span>Type</span>
              <Select ariaLabel="Notice type" value={form.noticeType} onChange={(value) => setForm({ ...form, noticeType: value })}
                options={NOTICE_TYPES.map((t) => ({ value: t, label: words(t) }))} />
            </div>
            <label className={fieldLabel}>Matter (optional)
              <input className={field} value={form.matterReference} onChange={(e) => setForm({ ...form, matterReference: e.target.value })} />
            </label>
            <label className={fieldLabel}>From
              <input type="date" required className={field} value={form.effectiveFrom} onChange={(e) => setForm({ ...form, effectiveFrom: e.target.value })} />
            </label>
            <label className={fieldLabel}>To (optional)
              <input type="date" className={field} value={form.effectiveTo} onChange={(e) => setForm({ ...form, effectiveTo: e.target.value })} />
            </label>
            <label className={`${fieldLabel} sm:col-span-2`}>Detail (new entity, address or currency)
              <input className={field} value={form.detail} onChange={(e) => setForm({ ...form, detail: e.target.value })} />
            </label>
            <label className={`${fieldLabel} sm:col-span-2`}>Source (who told you, and how)
              <input required className={field} value={form.sourceNote} onChange={(e) => setForm({ ...form, sourceNote: e.target.value })} />
            </label>
            <div className="sm:col-span-2">
              <button type="submit" className={button} disabled={busy}>Save draft</button>
            </div>
          </form>
          <div className="flex min-w-0 flex-col gap-3">
          <p className={eyebrow}>Recorded notices</p>
          <Problem text={error} />
          {notices === null && !error && <SkeletonLines label="Loading notices" className="py-1" />}
          {notices?.length === 0 && <State text="No notices recorded for this client." />}
          {notices && notices.length > 0 && (
            <ul className="divide-y divide-border/60">
              {notices.map((n) => (
                <li key={n.uid} className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 text-sm">
                    <div className="flex flex-wrap items-center gap-2"><span className="font-semibold text-ink">{words(n.noticeType)}</span><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${n.status === "PUBLISHED" ? "bg-ink text-on-primary" : "border border-border text-ink/60"}`}>{words(n.status)}</span></div>
                    <div className="text-xs text-ink/55 tabular-nums">{fmtDate(n.effectiveFrom)} – {n.effectiveTo ? fmtDate(n.effectiveTo) : "open"}{n.matterReference ? ` · ${n.matterReference}` : ""}</div>
                    <div className="truncate text-xs text-ink/50">{n.sourceNote}</div>
                  </div>
                  <div className="flex gap-2">
                    {n.status === "DRAFT" && (
                      <button type="button" className={button} disabled={busy} onClick={() => act(() => publishNotice(n.uid), "The notice could not be published.")}>Publish</button>
                    )}
                    {n.status !== "WITHDRAWN" && (
                      <button type="button" className={ghost} disabled={busy} onClick={() => act(() => withdrawNotice(n.uid), "The notice could not be withdrawn.")}>Withdraw</button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          </div>
        </div>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ Rejection log, scorecard */

function RejectionLogs({ client }: { client: string }) {
  const [imports, setImports] = useState<RejectionImport[] | null>(null);
  const [coverage, setCoverage] = useState<RejectionCoverage | null>(null);
  const [baseline, setBaseline] = useState<BaselineRow[] | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [mapping, setMapping] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rechecking, setRechecking] = useState<string | null>(null);
  const [rechecked, setRechecked] = useState<Record<string, RejectionRecheck>>({});

  const recheck = async (uid: string) => {
    setRechecking(uid);
    setError(null);
    try {
      const result = await recheckRejectionLog(uid);
      setRechecked((previous) => ({ ...previous, [uid]: result }));
    } catch (e) {
      setError(message(e, "The bills could not be re-checked. This needs the rejection log and run-checks permissions."));
    } finally {
      setRechecking(null);
    }
  };

  const load = useCallback((signal?: AbortSignal) => {
    Promise.all([listRejectionLogs(signal), getRejectionCoverage(client || undefined, signal), getRejectionBaseline(client || undefined, signal)])
      .then(([i, c, b]) => {
        setImports(i);
        setCoverage(c);
        setBaseline(b);
      })
      .catch((e) => !signal?.aborted && setError(message(e, "Rejection logs could not be loaded. They need the rejection log permission.")));
  }, [client]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const act = async (fn: () => Promise<unknown>, fallback: string) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      load();
    } catch (e) {
      setError(message(e, fallback));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Rejection logs" icon={<HiOutlineExclamationCircle />} note="Import an e-billing rejection export to set a baseline and see which rejections Lysp would have caught. Lysp keeps each row's invoice, client, matter, date, outcome, amount, vendor and the platform's reason text (up to 2,000 characters). A rejection log holds no bill narratives. An import is deleted when the firm's retention period ends.">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <FileInput id="rejection-file" label="Rejection log" hint="CSV or Excel export" accept=".csv,.xlsx" onFile={setFile} />
        <label className={`${fieldLabel} flex-1`}>Column mapping (optional)
          <input className={field} placeholder="reason=Status Reasons" value={mapping} onChange={(e) => setMapping(e.target.value)} />
        </label>
        <button type="button" className={button} disabled={!file || busy} onClick={() => file && act(() => importRejectionLog(file, mapping || undefined), "The log could not be imported.")}>
          Import
        </button>
      </div>
      <Problem text={error} />
      {imports === null && !error && <SkeletonLines label="Loading rejection logs" className="py-1" />}
      {coverage && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(["CAUGHT", "CATCHABLE", "NOT_PREVENTABLE", "NOT_CLASSIFIED"] as const).map((g) => (
            <Stat key={g} label={words(g)} value={coverage.byGroup[g] ?? 0} />
          ))}
        </div>
      )}
      {coverage?.classificationNote && <p className="text-xs text-ink/50">{coverage.classificationNote}</p>}
      {baseline && baseline.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-left text-xs">
            <thead className="bg-field/60">
              <tr><th className={th}>Client</th><th className={th}>Month</th><th className={`${th} text-right`}>Bills</th><th className={`${th} text-right`}>Rejected</th><th className={`${th} text-right`}>Per 100</th></tr>
            </thead>
            <tbody className="divide-y divide-border/60 tabular-nums">
              {baseline.map((b) => (
                <tr key={`${b.clientProfileUid}-${b.month}`}>
                  <td className={`${td} font-semibold text-ink`}>{b.clientName ?? b.clientProfileUid}</td>
                  <td className={td}>{b.month}</td>
                  <td className={`${td} text-right`}>{b.bills}</td>
                  <td className={`${td} text-right`}>{b.rejected}</td>
                  <td className={`${td} text-right font-semibold text-ink`}>{b.rejectionsPer100}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {imports?.length === 0 && <State text="No rejection logs imported." />}
      {imports && imports.length > 0 && (
        <ul className="divide-y divide-border/70 rounded-xl border border-border px-4">
          {imports.map((i) => (
            <li key={i.uid} className="flex flex-col gap-2 py-2.5 text-sm">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span className="min-w-0 truncate text-ink"><span className="font-semibold">{i.sourceFormat}</span> <span className="text-ink/55">· <span className="tabular-nums">{i.rowCount}</span> rows · {sharedFormatDate(new Date(i.importedAt))}</span></span>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={button} disabled={busy || rechecking !== null} onClick={() => recheck(i.uid)}>
                    {rechecking === i.uid ? "Re-checking…" : "Re-check affected bills"}
                  </button>
                  <button type="button" className={ghost} disabled={busy || rechecking !== null} onClick={() => act(() => deleteRejectionLog(i.uid), "The log could not be deleted.")}>Delete</button>
                </div>
              </div>
              <RejectionRowsView uid={i.uid} />
              {rechecked[i.uid] && <RecheckSummary result={rechecked[i.uid]} />}
            </li>
          ))}
        </ul>
      )}
      {imports && <PlatformPackReview imports={imports} />}
      <p className="border-t border-border/70 pt-3 text-xs leading-5 text-ink/50">Re-checking runs today&apos;s rates, guidelines and notices against the stored lines of each bill named in the log that Lysp has checked, as a new revision. LEDES and Word bills need their file uploaded again.</p>
    </Card>
  );
}

function RejectionRowsView({ uid }: { uid: string }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<RejectionRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    getRejectionRows(uid, controller.signal)
      .then((result) => { setRows(result); setError(null); })
      .catch((e) => { if (!controller.signal.aborted) setError(message(e, "The classified rows could not be loaded.")); });
    return () => controller.abort();
  }, [uid, open, attempt]);
  return (
    <div className="min-w-0">
      <button type="button" className={ghost} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Hide classified rows" : "View classified rows"}
      </button>
      {open && (
        <div className="mt-3 space-y-2">
          {error && <><Problem text={error} /><button type="button" className={ghost} onClick={() => { setError(null); setAttempt(attempt + 1); }}>Retry</button></>}
          {!rows && !error && <SkeletonLines label="Loading classified rows" />}
          {rows?.length === 0 && <State text="This import has no classified rows." />}
          {rows && rows.length > 0 && (
            <ul className="divide-y divide-border rounded-[2rem] border border-border bg-surface px-4">
              {rows.map((row) => {
                const display = rejectionRowPresentation(row);
                return (
                <li key={row.rowNumber} className="space-y-1 py-3 text-xs">
                  <p className="font-semibold text-ink"><span className="tabular-nums">Row {row.rowNumber}</span> · {row.invoiceReference} · {display.group}</p>
                  <p className="break-words text-ink/75">{display.reason}</p>
                  {display.finding && <p className="text-ink/60">Finding: {humanLabel(display.finding)}</p>}
                  {display.note && <p className="text-ink/60">{display.note}</p>}
                  {row.matchedCheckUid && <p className="wrap-anywhere text-ink/60">
                    <a className="underline underline-offset-2" href={`/commercial-billing?view=preflight&check=${encodeURIComponent(row.matchedCheckUid)}`}>
                      Matched check{row.matchedRevision != null && <> · revision <span className="tabular-nums">{row.matchedRevision}</span></>}
                    </a>
                  </p>}
                </li>
              );})}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function RecheckSummary({ result }: { result: RejectionRecheck }) {
  const counts: [string, number][] = [
    ["Bills in log", result.invoicesInLog],
    ["Re-checked", result.rechecked],
    ["Never checked", result.withoutStoredCheck],
    ["Need the file", result.needsFile],
    ["Failed", result.failed],
  ];
  return (
    <div role="status" className="flex flex-col gap-3 rounded-xl bg-field/60 px-4 py-3">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-5">
        {counts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[10px] font-bold uppercase tracking-wider text-ink/50">{label}</dt>
            <dd className="mt-0.5 text-lg font-bold tabular-nums text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      {Object.keys(result.newVerdicts).length > 0 && (
        <p className="text-xs text-ink/60">New verdicts: {Object.entries(result.newVerdicts).map(([v, n]) => `${n} ${words(v)}`).join(" · ")}</p>
      )}
      {result.newCheckUids.length > 0 && (
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
          {result.newCheckUids.slice(0, 10).map((uid, index) => (
            <a key={uid} className="underline underline-offset-2" href={`/commercial-billing?view=preflight&check=${encodeURIComponent(uid)}`}>Open re-check {index + 1}</a>
          ))}
        </div>
      )}
      {result.invoicesInLog === 0 && <p className="text-xs text-ink/60">No row in this log matched a client and invoice number.</p>}
    </div>
  );
}

function RuleScorecardCard({ client }: { client: string }) {
  const [card, setCard] = useState<Scorecard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getRuleScorecard(client || undefined, controller.signal)
      .then(setCard)
      .catch((e) => !controller.signal.aborted && setError(message(e, "The scorecard could not be loaded.")));
    return () => controller.abort();
  }, [client]);

  return (
    <Card title="Rule scorecard" icon={<HiOutlineChartBar />} note="What each check predicted against what the client did. Only invoices with a recorded outcome count.">
      <Problem text={error} />
      {!card && !error && <SkeletonLines label="Loading scorecard" className="py-1" />}
      {card && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat label="Period" value={<span className="text-base">{fmtDate(card.from)} – {fmtDate(card.to)}</span>} />
            <Stat label="Decided invoices" value={card.decidedInvoices} />
            <Stat label="Ready, then rejected" value={card.readyThenRejected} />
          </div>
          {card.rules.length === 0 ? (
            <State text="No outcomes recorded in this period." />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-xs">
                <thead className="bg-field/60">
                  <tr><th className={th}>Rule</th><th className={`${th} text-right`}>Flagged</th><th className={`${th} text-right`}>Confirmed</th><th className={`${th} text-right`}>False alarms</th><th className={`${th} text-right`}>Missed</th><th className={`${th} text-right`}>Precision</th></tr>
                </thead>
                <tbody className="divide-y divide-border/60 tabular-nums">
                  {card.rules.map((r) => (
                    <tr key={r.code}>
                      <td className={`${td} font-semibold text-ink`}>{r.title}{r.keepsMissing && <span className="ml-2 whitespace-nowrap rounded-full border border-ink/40 px-2 py-0.5 text-[10px] font-bold text-ink">Keeps missing</span>}</td>
                      <td className={`${td} text-right`}>{r.flagged}</td>
                      <td className={`${td} text-right`}>{r.confirmed}</td>
                      <td className={`${td} text-right`}>{r.falseAlarms}</td>
                      <td className={`${td} text-right`}>{r.missed}</td>
                      <td className={`${td} text-right font-semibold text-ink`}>{r.precisionPercent == null ? "—" : `${r.precisionPercent}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!!card.coverageGaps?.length && (
            <section className="space-y-2" aria-label="Coverage observations">
              <h3 className="text-sm font-semibold text-ink">Coverage observations — excluded from precision</h3>
              <p className="text-xs text-ink/65">These observations belong to the decided checks in this period. They may remain after current coverage gaps are resolved.</p>
              <ul className="divide-y divide-border/60 rounded-xl border border-border">
                {card.coverageGaps.map((gap) => (
                  <li key={gap.code} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                    <span className="font-semibold text-ink">{gap.title}</span>
                    <span className="text-ink/65">{gap.invoices} decided {gap.invoices === 1 ? "invoice" : "invoices"}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ Paired PDF, risk register */

function PairedPdfLinks({ client }: { client: string }) {
  const [checks, setChecks] = useState<CheckPage | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!client) return;
    const controller = new AbortController();
    listChecks({ latestOnly: true, limit: 8, offset: 0, clientProfileUid: client }, controller.signal)
      .then(setChecks)
      .catch((e) => !controller.signal.aborted && setError(message(e, "Checks could not be loaded.")));
    return () => controller.abort();
  }, [client]);

  return (
    <Card title="Compare the bill PDF" icon={<HiOutlineDocumentSearch />} note="Done in the check itself: open a check and use Bill PDF comparison. A difference holds the bill until a corrected PDF matches or a partner accepts it.">
      {!client && <State text="Choose a client to list its latest checks." />}
      {client && checks === null && !error && <SkeletonLines label="Loading checks" className="py-1" />}
      <Problem text={error} />
      {checks?.items.length === 0 && <State text="No checks for this client yet." />}
      {checks && checks.items.length > 0 && (
        <ul className="divide-y divide-border/60">
          {checks.items.map((c) => (
            <li key={c.uid} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="min-w-0 truncate font-semibold text-ink">{c.invoiceReference} <span className="text-xs font-normal text-ink/55">· revision {c.revision} · {words(checks.effectiveVerdicts?.[c.uid] ?? c.verdict)}</span></span>
              <a className={ghost + " inline-flex items-center"} href={`/commercial-billing?view=preflight&check=${encodeURIComponent(c.uid)}`}>Open check</a>
            </li>
          ))}
        </ul>
      )}
      <a className="mt-auto w-fit text-xs font-bold text-ink underline underline-offset-4 hover:text-ink/70" href="/commercial-billing?view=preflight">All checks in Preflight</a>
    </Card>
  );
}

type ReadingLink = { uid: string; label: string; detail: string };

function RiskRegisterLinks({ client }: { client: string }) {
  const [readings, setReadings] = useState<ReadingLink[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!client) return;
    const controller = new AbortController();
    (async () => {
      const documents = await listGuidelineSourceDocuments(client, controller.signal);
      const runs = await Promise.all(documents.slice(0, 5).map(async (d) =>
        (await listIngestionRuns(d.uid, client, controller.signal)).map((r) => ({
          uid: r.uid,
          label: d.originalFileName,
          detail: sharedFormatDate(new Date(r.startedAt)),
        }))));
      return runs.flat().slice(0, 10);
    })()
      .then(setReadings)
      .catch((e) => !controller.signal.aborted && setError(message(e, "Guideline readings could not be loaded.")));
    return () => controller.abort();
  }, [client]);

  return (
    <Card title="Guideline risk register" icon={<HiOutlineShieldCheck />} note="Done in the guideline reading: open a reading and use Risk register to review, dismiss and export to Word or Excel. A first review, not legal advice.">
      {!client && <State text="Choose a client to list its guideline readings." />}
      {client && readings === null && !error && <SkeletonLines label="Loading guideline readings" className="py-1" />}
      <Problem text={error} />
      {readings?.length === 0 && <State text="No guideline has been read for this client. Upload its guideline PDF and run extraction in Preflight." />}
      {readings && readings.length > 0 && (
        <ul className="divide-y divide-border/60">
          {readings.map((r) => (
            <li key={r.uid} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="min-w-0 truncate font-semibold text-ink">{r.label} <span className="text-xs font-normal text-ink/55">· read {r.detail}</span></span>
              <a className={ghost + " inline-flex items-center"} href={`/commercial-billing?view=preflight&guidelineRun=${encodeURIComponent(r.uid)}`}>Open register</a>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
/* ------------------------------------------------------------------ Page */

export default function BillingControlsPage() {
  const [clients, setClients] = useState<{ uid: string; name: string }[]>([]);
  const [client, setClient] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [routing, setRouting] = useState<RoutingSetting | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getRoutingSetting(controller.signal).then(setRouting).catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const asOf = localToday();
    listClientCoverage({ asOf, page: 0, size: 200 }, controller.signal)
      .then((page) => setClients(page.items.map((c) => ({ uid: c.clientProfileUid, name: c.clientName }))))
      .catch((e) => !controller.signal.aborted && setError(message(e, "Clients could not be loaded.")));
    return () => controller.abort();
  }, []);

  const clientName = clients.find((c) => c.uid === client)?.name;
  const sections = [["rates", "Rates and agreements"], ["notices", "Client notices"], ["outcomes", "Outcomes"], ["shortcuts", "Checks and guidelines"]];

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-[1200px] flex-col gap-10 px-4 py-8 text-ink/90 sm:px-8">
      <div className="flex flex-col gap-5">
        <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className={eyebrow}>Commercial Billing</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Billing controls</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-ink/60">Rate lookups, renewals, client notices, rejection history and how well the checks are doing.</p>
          </div>
          <div className="w-full rounded-[2rem] border border-border/70 bg-surface p-3 lg:w-80">
            <p className="px-1 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-ink/50">Client</p>
            <Select ariaLabel="Client" value={client} onChange={setClient}
              options={[{ value: "", label: "All clients" }, ...clients.map((c) => ({ value: c.uid, label: c.name }))]} />
          </div>
        </header>
        <nav aria-label="Billing controls sections" className="scrollbar-none flex w-fit max-w-full flex-nowrap gap-1 overflow-x-auto rounded-full border border-border bg-field p-1">
          {sections.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-xs font-bold text-ink/65 transition-colors hover:bg-surface hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">{label}</a>
          ))}
        </nav>
        <Problem text={error} />
        {!client && (
          <p className="rounded-2xl border border-dashed border-border px-5 py-4 text-sm leading-6 text-ink/60">
            Showing every client. <span className="font-semibold text-ink">Choose a client</span> to look up its rates, record notices and list its checks and guideline readings.
          </p>
        )}
      </div>

      <Section id="rates" index="01" title="Rates and agreements" note={clientName ? `Agreed rates and letters for ${clientName}. Renewals cover every client.` : "Agreed rates, renewals coming up, and drafting rates from an engagement letter."}>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <RateLookup key={`rates-${client}`} client={client} routing={routing} />
          <Renewals />
          <PermissionGate permission="RATEBOOK_FULL_VIEW"><div className="lg:col-span-2"><RoutingSettingCard routing={routing} onSaved={setRouting} /></div></PermissionGate>
          {/* Drafting an agreement from a letter writes to the Ratebook; read-only roles such as Auditor do not see it. */}
          <PermissionGate permission="RATEBOOK_WRITE"><div className="lg:col-span-2"><LetterReader client={client} /></div></PermissionGate>
        </div>
      </Section>

      <Section id="notices" index="02" title="Client notices" note="What the client has told you that changes how bills are checked.">
        <Notices key={`notices-${client}`} client={client} />
      </Section>

      <Section id="outcomes" index="03" title="Outcomes" note="Rejection history, and how often each check was right.">
        {/* Rejection logs need their own permission; roles without it do not see a control that would only fail. */}
        <PermissionGate permission="REJECTION_LOG_MANAGE"><RejectionLogs key={`logs-${client}`} client={client} /></PermissionGate>
        <RuleScorecardCard key={`card-${client}`} client={client} />
      </Section>

      <Section id="shortcuts" index="04" title="Checks and guidelines" note="Shortcuts into the check and the guideline reading, where this work is done.">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <PairedPdfLinks key={`pdf-${client}`} client={client} />
          <RiskRegisterLinks key={`risk-${client}`} client={client} />
        </div>
      </Section>
    </div>
  );
}
