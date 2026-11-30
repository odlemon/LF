"use client";

import { PermissionGate } from "@/components/shared/PermissionGate";
import React, { useCallback, useEffect, useState } from "react";
import { Select } from "@/components/ui/Select";
import { humanLabel } from "@/modules/commercial-billing/billing-ui";
import { listClientCoverage } from "@/lib/api/modules/client-coverage.api";
import {
  completeRenewal,
  deleteRejectionLog,
  draftNotice,
  getRejectionBaseline,
  getRejectionCoverage,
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
  type RejectionRecheck,
  type RenewalTask,
  type Scorecard,
} from "@/lib/api/modules/billing-controls.api";
import { listChecks, listGuidelineSourceDocuments } from "@/lib/api/modules/preflight.api";
import { listIngestionRuns } from "@/lib/api/modules/guideline-ingestion.api";
import { formatDate as sharedFormatDate } from "@/lib/utils/format";
import { formatDate as fmtDate } from "@/lib/utils/format";
import { SkeletonLines } from "@/components/ui/Skeleton";

type CheckPage = Awaited<ReturnType<typeof listChecks>>;

function message(error: unknown, fallback: string) {
  return (error as { response?: { data?: { message?: string } } })?.response?.data?.message ?? fallback;
}

const field = "h-9 min-w-0 rounded-full border border-border bg-field px-3 text-sm text-ink";
const button =
  "h-9 shrink-0 rounded-full border border-ink bg-ink px-4 text-sm font-medium text-surface transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40 disabled:opacity-40";
const ghost =
  "h-9 shrink-0 rounded-full border border-border px-4 text-sm text-ink transition hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/40 disabled:opacity-40";

function Card({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[2rem] border border-border/60 bg-surface p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-ink">{title}</h2>
      {note && <p className="mt-1 text-xs text-ink/50">{note}</p>}
      <div className="mt-4 flex flex-col gap-3">{children}</div>
    </section>
  );
}

function State({ text }: { text: string }) {
  return <p className="rounded-2xl border border-dashed border-border/70 px-4 py-3 text-xs text-ink/55">{text}</p>;
}

function Problem({ text }: { text: string | null }) {
  if (!text) return null;
  return <p role="alert" className="rounded-2xl border border-ink/30 px-4 py-3 text-xs text-ink">{text}</p>;
}

function FileInput({ id, label, accept, onFile }: { id: string; label: string; accept: string; onFile: (f: File | null) => void }) {
  return (
    <label htmlFor={id} className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-ink/60">
      {label}
      <input
        id={id}
        type="file"
        accept={accept}
        className="text-sm text-ink file:mr-3 file:h-9 file:rounded-full file:border file:border-border file:bg-field file:px-4 file:text-sm file:text-ink"
        onChange={(e) => onFile(e.target.files?.[0] ?? null)}
      />
    </label>
  );
}

const money = (n: number) => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const words = humanLabel;

/* ------------------------------------------------------------------ Ratebook lookup, renewals, letter reading */

function RateLookup({ client }: { client: string }) {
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
    <Card title="Rate lookup" note="What you see follows your role: full, rate card, or summary. Strategic and G30 clients route to Pricing.">
      {!client && <State text="Choose a client to look up its agreed rates." />}
      {loading && <SkeletonLines label="Looking up rates" className="py-1" />}
      <Problem text={error} />
      {result && (
        <>
          <p className="text-xs text-ink/60">
            Your view: <span className="font-medium text-ink">{words(result.view)}</span>
            {result.strategic && " · strategic client"}
            {result.g30 && " · G30 client"}
          </p>
          {result.message && <p className="rounded-2xl border border-ink/30 px-4 py-3 text-xs text-ink">{result.message}</p>}
          {result.routedToPricing && result.pricingRequest && (
            <a className={`${button} inline-flex w-fit items-center`} href={`/pricing-requests?new=1&client=${encodeURIComponent(result.pricingRequest.clientProfileUid)}`}>
              Open a pricing request
            </a>
          )}
          {result.agreements.length === 0 ? (
            <State text="No agreement is recorded for this client." />
          ) : (
            <ul className="divide-y divide-border/60">
              {result.agreements.map((a) => (
                <li key={a.agreementUid} className="py-2.5 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-ink">Version <span className="tabular-nums">{a.version}</span> · {a.currency} · {a.matterReference ?? "all matters"}</span>
                    <span className="text-xs text-ink/60 tabular-nums">{words(a.status)} · {a.effectiveFrom ? fmtDate(a.effectiveFrom) : "open"} – {a.effectiveTo ? fmtDate(a.effectiveTo) : "open"}</span>
                  </div>
                  {Object.keys(a.gradeRates).length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink/70">
                      {Object.entries(a.gradeRates).map(([g, r]) => (
                        <span key={g}>{words(g)} <span className="tabular-nums text-ink">{money(r)}</span></span>
                      ))}
                    </div>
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
    <Card title="Renewals" note="Raised six and three months before an agreement ends.">
      <Select
        className="sm:max-w-[12rem]"
        ariaLabel="Show renewal tasks"
        value={status}
        onChange={(value) => { setTasks(null); setError(null); setStatus(value as "OPEN" | "DONE" | "ALL"); }}
        options={[{ value: "OPEN", label: "Open" }, { value: "DONE", label: "Done" }, { value: "ALL", label: "All" }]}
      />
      <Problem text={error} />
      {tasks === null && !error && <SkeletonLines label="Loading renewal tasks" className="py-1" />}
      {tasks?.length === 0 && <State text="No renewal tasks." />}
      {tasks && tasks.length > 0 && (
        <ul className="divide-y divide-border/60">
          {tasks.map((t) => (
            <li key={t.uid} className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 text-sm">
                <div className="truncate text-ink">{t.clientName ?? t.clientProfileUid}</div>
                <div className="text-xs text-ink/55 tabular-nums">
                  {t.window === "SIX_MONTHS" ? "Six-month" : "Three-month"} notice · ends {fmtDate(t.effectiveTo)} · {t.daysToExpiry} days
                </div>
              </div>
              {t.status === "OPEN" ? (
                <button type="button" className={ghost} disabled={busy === t.uid} onClick={() => complete(t.uid)}>
                  {busy === t.uid ? "Saving…" : "Mark done"}
                </button>
              ) : (
                <span className="text-xs text-ink/55">Done</span>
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
    <Card title="Read an engagement letter" note="For matters not priced in Lysp. Text PDF or .docx. A draft goes through the usual agree and live confirmation.">
      <FileInput id="letter-file" label="Engagement letter" accept=".pdf,.docx" onFile={setFile} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={ghost} disabled={!file || !client || busy} onClick={() => run(false)}>Read</button>
        <button type="button" className={button} disabled={!file || !client || busy || !reading || !mappingReady || Boolean(reading.draft)} onClick={() => run(true)}>
          Draft agreement
        </button>
      </div>
      {!client && <State text="Choose a client first." />}
      {busy && <State text="Reading the letter…" />}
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
            <fieldset className="flex flex-col gap-2 rounded-2xl border border-border/60 px-3 py-3">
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
            <a className="text-xs underline underline-offset-2" href={`/commercial-billing?view=ratebook&agreement=${encodeURIComponent(reading.draft.agreementUid)}`}>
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
    <Card title="Client notices" note="Blackouts, accruals, entity or address changes. A different person publishes; published notices apply to every bill check.">
      {!client ? (
        <State text="Choose a client to see its notices." />
      ) : (
        <>
          <form onSubmit={submit} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="flex flex-col gap-1 text-xs text-ink/60">
              <span>Type</span>
              <Select ariaLabel="Notice type" value={form.noticeType} onChange={(value) => setForm({ ...form, noticeType: value })}
                options={NOTICE_TYPES.map((t) => ({ value: t, label: words(t) }))} />
            </div>
            <label className="flex flex-col gap-1 text-xs text-ink/60">Matter (optional)
              <input className={field} value={form.matterReference} onChange={(e) => setForm({ ...form, matterReference: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-xs text-ink/60">From
              <input type="date" required className={field} value={form.effectiveFrom} onChange={(e) => setForm({ ...form, effectiveFrom: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-xs text-ink/60">To (optional)
              <input type="date" className={field} value={form.effectiveTo} onChange={(e) => setForm({ ...form, effectiveTo: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-xs text-ink/60 sm:col-span-2">Detail (new entity, address or currency)
              <input className={field} value={form.detail} onChange={(e) => setForm({ ...form, detail: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1 text-xs text-ink/60 sm:col-span-2">Source (who told you, and how)
              <input required className={field} value={form.sourceNote} onChange={(e) => setForm({ ...form, sourceNote: e.target.value })} />
            </label>
            <div className="sm:col-span-2">
              <button type="submit" className={button} disabled={busy}>Save draft</button>
            </div>
          </form>
          <Problem text={error} />
          {notices === null && !error && <SkeletonLines label="Loading notices" className="py-1" />}
          {notices?.length === 0 && <State text="No notices recorded for this client." />}
          {notices && notices.length > 0 && (
            <ul className="divide-y divide-border/60">
              {notices.map((n) => (
                <li key={n.uid} className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 text-sm">
                    <div className="text-ink">{words(n.noticeType)} · {words(n.status)}</div>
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
        </>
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
    <Card title="Rejection logs" note="Import an e-billing rejection export (CSV or Excel) to set a baseline and see which rejections Lysp would have caught.">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <FileInput id="rejection-file" label="Rejection log" accept=".csv,.xlsx" onFile={setFile} />
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-ink/60">Column mapping (optional)
          <input className={field} placeholder="reason=Status Reasons" value={mapping} onChange={(e) => setMapping(e.target.value)} />
        </label>
        <button type="button" className={button} disabled={!file || busy} onClick={() => file && act(() => importRejectionLog(file, mapping || undefined), "The log could not be imported.")}>
          Import
        </button>
      </div>
      <Problem text={error} />
      {imports === null && !error && <SkeletonLines label="Loading rejection logs" className="py-1" />}
      {coverage && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(["CAUGHT", "CATCHABLE", "NOT_PREVENTABLE", "NOT_CLASSIFIED"] as const).map((g) => (
            <div key={g} className="rounded-2xl border border-border/60 px-3 py-2">
              <div className="text-xs text-ink/55">{words(g)}</div>
              <div className="text-lg font-semibold text-ink tabular-nums">{coverage.byGroup[g] ?? 0}</div>
            </div>
          ))}
        </div>
      )}
      {coverage?.classificationNote && <p className="text-xs text-ink/50">{coverage.classificationNote}</p>}
      {baseline && baseline.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-ink/55">
              <tr><th className="py-1 pr-3 font-medium">Client</th><th className="py-1 pr-3 font-medium">Month</th><th className="py-1 pr-3 text-right font-medium">Bills</th><th className="py-1 pr-3 text-right font-medium">Rejected</th><th className="py-1 text-right font-medium">Per 100</th></tr>
            </thead>
            <tbody className="divide-y divide-border/60 tabular-nums">
              {baseline.map((b) => (
                <tr key={`${b.clientProfileUid}-${b.month}`}>
                  <td className="py-1.5 pr-3 text-ink">{b.clientName ?? b.clientProfileUid}</td>
                  <td className="py-1.5 pr-3">{b.month}</td>
                  <td className="py-1.5 pr-3 text-right">{b.bills}</td>
                  <td className="py-1.5 pr-3 text-right">{b.rejected}</td>
                  <td className="py-1.5 text-right">{b.rejectionsPer100}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {imports?.length === 0 && <State text="No rejection logs imported." />}
      {imports && imports.length > 0 && (
        <ul className="divide-y divide-border/60">
          {imports.map((i) => (
            <li key={i.uid} className="flex flex-col gap-2 py-2.5 text-sm">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span className="min-w-0 truncate text-ink">{i.sourceFormat} · <span className="tabular-nums">{i.rowCount}</span> rows · {sharedFormatDate(new Date(i.importedAt))}</span>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={button} disabled={busy || rechecking !== null} onClick={() => recheck(i.uid)}>
                    {rechecking === i.uid ? "Re-checking…" : "Re-check affected bills"}
                  </button>
                  <button type="button" className={ghost} disabled={busy || rechecking !== null} onClick={() => act(() => deleteRejectionLog(i.uid), "The log could not be deleted.")}>Delete</button>
                </div>
              </div>
              {rechecked[i.uid] && <RecheckSummary result={rechecked[i.uid]} />}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-ink/50">Re-checking runs today&apos;s rates, guidelines and notices against the stored lines of each bill named in the log that Lysp has checked, as a new revision. LEDES and Word bills need their file uploaded again.</p>
    </Card>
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
    <div role="status" className="flex flex-col gap-2 rounded-2xl border border-border/60 px-3 py-2.5">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-5">
        {counts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-ink/55">{label}</dt>
            <dd className="text-base font-semibold tabular-nums text-ink">{value}</dd>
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
    <Card title="Rule scorecard" note="What each check predicted against what the client did. Only invoices with a recorded outcome count.">
      <Problem text={error} />
      {!card && !error && <SkeletonLines label="Loading scorecard" className="py-1" />}
      {card && (
        <>
          <p className="text-xs text-ink/60 tabular-nums">{fmtDate(card.from)} – {fmtDate(card.to)} · {card.decidedInvoices} decided invoices · {card.readyThenRejected} marked ready then rejected</p>
          {card.rules.length === 0 ? (
            <State text="No outcomes recorded in this period." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-ink/55">
                  <tr><th className="py-1 pr-3 font-medium">Rule</th><th className="py-1 pr-3 text-right font-medium">Flagged</th><th className="py-1 pr-3 text-right font-medium">Confirmed</th><th className="py-1 pr-3 text-right font-medium">False alarms</th><th className="py-1 pr-3 text-right font-medium">Missed</th><th className="py-1 text-right font-medium">Precision</th></tr>
                </thead>
                <tbody className="divide-y divide-border/60 tabular-nums">
                  {card.rules.map((r) => (
                    <tr key={r.code}>
                      <td className="py-1.5 pr-3 text-ink">{r.title}{r.keepsMissing && <span className="ml-1 text-ink/60">· keeps missing</span>}</td>
                      <td className="py-1.5 pr-3 text-right">{r.flagged}</td>
                      <td className="py-1.5 pr-3 text-right">{r.confirmed}</td>
                      <td className="py-1.5 pr-3 text-right">{r.falseAlarms}</td>
                      <td className="py-1.5 pr-3 text-right">{r.missed}</td>
                      <td className="py-1.5 text-right">{r.precisionPercent == null ? "—" : `${r.precisionPercent}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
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
    <Card title="Compare the bill PDF" note="Done in the check itself: open a check and use Bill PDF comparison. A difference holds the bill until a corrected PDF matches or a partner accepts it.">
      {!client && <State text="Choose a client to list its latest checks." />}
      {client && checks === null && !error && <SkeletonLines label="Loading checks" className="py-1" />}
      <Problem text={error} />
      {checks?.items.length === 0 && <State text="No checks for this client yet." />}
      {checks && checks.items.length > 0 && (
        <ul className="divide-y divide-border/60">
          {checks.items.map((c) => (
            <li key={c.uid} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="min-w-0 truncate text-ink">{c.invoiceReference} <span className="text-xs text-ink/55">· revision {c.revision} · {words(checks.effectiveVerdicts?.[c.uid] ?? c.verdict)}</span></span>
              <a className={ghost + " inline-flex items-center"} href={`/commercial-billing?view=preflight&check=${encodeURIComponent(c.uid)}`}>Open check</a>
            </li>
          ))}
        </ul>
      )}
      <a className="w-fit text-xs underline underline-offset-2" href="/commercial-billing?view=preflight">All checks in Preflight</a>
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
    <Card title="Guideline risk register" note="Done in the guideline reading: open a reading and use Risk register to review, dismiss and export to Word or Excel. A first review, not legal advice.">
      {!client && <State text="Choose a client to list its guideline readings." />}
      {client && readings === null && !error && <SkeletonLines label="Loading guideline readings" className="py-1" />}
      <Problem text={error} />
      {readings?.length === 0 && <State text="No guideline has been read for this client. Upload its guideline PDF and run extraction in Preflight." />}
      {readings && readings.length > 0 && (
        <ul className="divide-y divide-border/60">
          {readings.map((r) => (
            <li key={r.uid} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="min-w-0 truncate text-ink">{r.label} <span className="text-xs text-ink/55">· read {r.detail}</span></span>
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

  useEffect(() => {
    const controller = new AbortController();
    const asOf = new Date().toISOString().slice(0, 10);
    listClientCoverage({ asOf, page: 0, size: 200 }, controller.signal)
      .then((page) => setClients(page.items.map((c) => ({ uid: c.clientProfileUid, name: c.clientName }))))
      .catch((e) => !controller.signal.aborted && setError(message(e, "Clients could not be loaded.")));
    return () => controller.abort();
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-6 px-4 py-8 text-ink/90 sm:px-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Billing controls</h1>
        <p className="mt-1 text-sm text-ink/60">Rate lookups, renewals, client notices, rejection history and how well the checks are doing.</p>
      </div>
      <div className="flex flex-col gap-1 text-xs text-ink/60 sm:max-w-sm">
        <span>Client</span>
        <Select ariaLabel="Client" value={client} onChange={setClient}
          options={[{ value: "", label: "All clients" }, ...clients.map((c) => ({ value: c.uid, label: c.name }))]} />
      </div>
      <Problem text={error} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <RateLookup key={`rates-${client}`} client={client} />
        <Renewals />
        <Notices key={`notices-${client}`} client={client} />
        {/* Drafting an agreement from a letter writes to the Ratebook; rejection logs need their own permission.
            Read-only roles such as Auditor do not see controls that would only fail with a 403. */}
        <PermissionGate permission="RATEBOOK_WRITE"><LetterReader client={client} /></PermissionGate>
        <PermissionGate permission="REJECTION_LOG_MANAGE">
          <div className="lg:col-span-2"><RejectionLogs key={`logs-${client}`} client={client} /></div>
        </PermissionGate>
        <div className="lg:col-span-2"><RuleScorecardCard key={`card-${client}`} client={client} /></div>
        <PairedPdfLinks key={`pdf-${client}`} client={client} />
        <RiskRegisterLinks key={`risk-${client}`} client={client} />
      </div>
    </div>
  );
}
