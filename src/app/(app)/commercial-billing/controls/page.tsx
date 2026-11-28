"use client";

import React, { useCallback, useEffect, useState } from "react";
import { HiOutlineAdjustments } from "react-icons/hi";
import { listClientCoverage } from "@/lib/api/modules/client-coverage.api";
import {
  comparePairedPdf,
  completeRenewal,
  deleteRejectionLog,
  dismissRiskRow,
  draftNotice,
  getRejectionBaseline,
  getRejectionCoverage,
  getRiskRegister,
  getRuleScorecard,
  importRejectionLog,
  listNotices,
  listRejectionLogs,
  listRenewals,
  lookupRates,
  publishNotice,
  readEngagementLetter,
  withdrawNotice,
  type BaselineRow,
  type ClientNotice,
  type LetterReading,
  type PairedPdfComparison,
  type RatebookLookup,
  type RejectionCoverage,
  type RejectionImport,
  type RenewalTask,
  type RiskRegister,
  type Scorecard,
} from "@/lib/api/modules/billing-controls.api";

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
const words = (s: string) => s.replaceAll("_", " ").toLowerCase();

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
      {loading && <State text="Looking up rates…" />}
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
                    <span className="text-xs text-ink/60 tabular-nums">{words(a.status)} · {a.effectiveFrom ?? "open"} – {a.effectiveTo ?? "open"}</span>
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
      <label className="flex items-center gap-2 text-xs text-ink/60">
        Show
        <select className={field} value={status} onChange={(e) => { setTasks(null); setError(null); setStatus(e.target.value as "OPEN" | "DONE" | "ALL"); }}>
          <option value="OPEN">Open</option>
          <option value="DONE">Done</option>
          <option value="ALL">All</option>
        </select>
      </label>
      <Problem text={error} />
      {tasks === null && !error && <State text="Loading renewal tasks…" />}
      {tasks?.length === 0 && <State text="No renewal tasks." />}
      {tasks && tasks.length > 0 && (
        <ul className="divide-y divide-border/60">
          {tasks.map((t) => (
            <li key={t.uid} className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 text-sm">
                <div className="truncate text-ink">{t.clientName ?? t.clientProfileUid}</div>
                <div className="text-xs text-ink/55 tabular-nums">
                  {t.window === "SIX_MONTHS" ? "Six-month" : "Three-month"} notice · ends {t.effectiveTo} · {t.daysToExpiry} days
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
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (create: boolean) => {
    if (!file || !client) return;
    setBusy(true);
    setError(null);
    try {
      setReading(await readEngagementLetter(file, client, create));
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
        <button type="button" className={button} disabled={!file || !client || busy || !reading || Object.keys(reading.gradeRates).length === 0} onClick={() => run(true)}>
          Draft agreement
        </button>
      </div>
      {!client && <State text="Choose a client first." />}
      {busy && <State text="Reading the letter…" />}
      <Problem text={error} />
      {reading && (
        <div className="flex flex-col gap-2 text-sm">
          <p className="text-xs text-ink/60">
            {reading.currency ?? "No currency"} · from {reading.effectiveFrom ?? "not found"} · to {reading.effectiveTo ?? "not stated"} · matter {reading.matterReference ?? "all"}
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
            <label className="flex flex-col gap-1 text-xs text-ink/60">Type
              <select className={field} value={form.noticeType} onChange={(e) => setForm({ ...form, noticeType: e.target.value })}>
                {NOTICE_TYPES.map((t) => <option key={t} value={t}>{words(t)}</option>)}
              </select>
            </label>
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
          {notices === null && !error && <State text="Loading notices…" />}
          {notices?.length === 0 && <State text="No notices recorded for this client." />}
          {notices && notices.length > 0 && (
            <ul className="divide-y divide-border/60">
              {notices.map((n) => (
                <li key={n.uid} className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 text-sm">
                    <div className="text-ink">{words(n.noticeType)} · {words(n.status)}</div>
                    <div className="text-xs text-ink/55 tabular-nums">{n.effectiveFrom} – {n.effectiveTo ?? "open"}{n.matterReference ? ` · ${n.matterReference}` : ""}</div>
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
      {imports === null && !error && <State text="Loading rejection logs…" />}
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
            <li key={i.uid} className="flex items-center justify-between gap-2 py-2 text-sm">
              <span className="min-w-0 truncate text-ink">{i.sourceFormat} · <span className="tabular-nums">{i.rowCount}</span> rows · {new Date(i.importedAt).toLocaleDateString()}</span>
              <button type="button" className={ghost} disabled={busy} onClick={() => act(() => deleteRejectionLog(i.uid), "The log could not be deleted.")}>Delete</button>
            </li>
          ))}
        </ul>
      )}
    </Card>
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
      {!card && !error && <State text="Loading scorecard…" />}
      {card && (
        <>
          <p className="text-xs text-ink/60 tabular-nums">{card.from} – {card.to} · {card.decidedInvoices} decided invoices · {card.readyThenRejected} marked ready then rejected</p>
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

function PairedPdf() {
  const [checkUid, setCheckUid] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<PairedPdfComparison | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (!file || !checkUid.trim()) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await comparePairedPdf(checkUid.trim(), file));
    } catch (e) {
      setError(message(e, "The PDF could not be compared."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Compare the bill PDF" note="Checks the PDF the client will see against the checked file: invoice number, date, matter, total and tax.">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-ink/60">Check reference
          <input className={field} value={checkUid} onChange={(e) => setCheckUid(e.target.value)} />
        </label>
        <FileInput id="paired-pdf" label="Bill PDF" accept=".pdf" onFile={setFile} />
        <button type="button" className={button} disabled={!file || !checkUid.trim() || busy} onClick={run}>{busy ? "Comparing…" : "Compare"}</button>
      </div>
      <Problem text={error} />
      {result && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-ink">{words(result.status)}{result.holdsBill && " · hold the bill until the PDF and file agree"}</p>
          {result.message && <p className="text-xs text-ink/60">{result.message}</p>}
          <ul className="divide-y divide-border/60 text-xs">
            {result.fields.map((f) => (
              <li key={f.field} className="flex flex-wrap justify-between gap-2 py-1.5">
                <span className="text-ink">{words(f.field)}</span>
                <span className="tabular-nums text-ink/70">{f.inFile ?? "—"} / {f.inPdf ?? "—"} · {words(f.result)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

function RiskRegisterCard() {
  const [runUid, setRunUid] = useState("");
  const [register, setRegister] = useState<RiskRegister | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const load = async () => {
    if (!runUid.trim()) return;
    setBusy(true);
    setError(null);
    try {
      setRegister(await getRiskRegister(runUid.trim()));
    } catch (e) {
      setError(message(e, "The risk register could not be built."));
    } finally {
      setBusy(false);
    }
  };

  const dismiss = async (rowKey: string) => {
    if (!register) return;
    setBusy(true);
    setError(null);
    try {
      await dismissRiskRow(register.runUid, rowKey, reasons[rowKey] ?? "");
      setRegister(await getRiskRegister(register.runUid));
    } catch (e) {
      setError(message(e, "The row could not be dismissed."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Guideline risk register" note="Compares a guideline's clauses with the firm's positions. A first review, not legal advice.">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-ink/60">Guideline reading run
          <input className={field} value={runUid} onChange={(e) => setRunUid(e.target.value)} />
        </label>
        <button type="button" className={button} disabled={!runUid.trim() || busy} onClick={load}>Build register</button>
      </div>
      <Problem text={error} />
      {register && (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-ink/60 tabular-nums">{register.label} · {register.clausesRead} clauses · {register.positions} positions · {register.openDepartures} open departures</p>
          {register.aiStatus && <p className="text-xs text-ink/50">{register.aiStatus}</p>}
          {register.departures.length === 0 && <State text="No departures from the firm's positions were found." />}
          <ul className="divide-y divide-border/60">
            {register.departures.map((r) => (
              <li key={r.rowKey} className="flex flex-col gap-1.5 py-2.5 text-sm">
                <span className="text-ink">{r.clauseRef ?? `Page ${r.page}`} · {r.topic ? words(r.topic) : "clause"} · {r.severity ? words(r.severity) : ""}{r.dismissed ? " · dismissed" : ""}</span>
                <span className="text-xs text-ink/60">“{r.quote}”</span>
                {r.why && <span className="text-xs text-ink/70">{r.why}</span>}
                {r.suggestedResponse && <span className="text-xs text-ink/70">Suggested: {r.suggestedResponse}</span>}
                {!r.dismissed && (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      aria-label="Reason for dismissing"
                      placeholder="Reason (at least 10 characters)"
                      className={`${field} flex-1`}
                      value={reasons[r.rowKey] ?? ""}
                      onChange={(e) => setReasons({ ...reasons, [r.rowKey]: e.target.value })}
                    />
                    <button type="button" className={ghost} disabled={busy || (reasons[r.rowKey] ?? "").trim().length < 10} onClick={() => dismiss(r.rowKey)}>Dismiss</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {register.notCompared.length > 0 && <p className="text-xs text-ink/55">{register.notCompared.length} clauses could not be compared and need a person to read them.</p>}
        </div>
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
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-ink">
          <HiOutlineAdjustments className="h-6 w-6" /> Billing controls
        </h1>
        <p className="mt-1 text-sm text-ink/60">Rate lookups, renewals, client notices, rejection history and how well the checks are doing.</p>
      </div>
      <label className="flex flex-col gap-1 text-xs text-ink/60 sm:max-w-sm">
        Client
        <select className={field} value={client} onChange={(e) => setClient(e.target.value)}>
          <option value="">All clients</option>
          {clients.map((c) => <option key={c.uid} value={c.uid}>{c.name}</option>)}
        </select>
      </label>
      <Problem text={error} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <RateLookup key={`rates-${client}`} client={client} />
        <Renewals />
        <Notices key={`notices-${client}`} client={client} />
        <LetterReader client={client} />
        <div className="lg:col-span-2"><RejectionLogs key={`logs-${client}`} client={client} /></div>
        <div className="lg:col-span-2"><RuleScorecardCard key={`card-${client}`} client={client} /></div>
        <PairedPdf />
        <RiskRegisterCard />
      </div>
    </div>
  );
}
