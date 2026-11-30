"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { HiArrowRight, HiOutlineBookOpen, HiOutlineClipboardCheck, HiOutlineGlobe } from "react-icons/hi";
import { Input } from "@/components/ui/Input";
import { listClientCoverage } from "@/lib/api/modules/client-coverage.api";
import { getCheckCatalogue } from "@/lib/api/modules/check-catalogue.api";
import type { ClientCoverageSummary } from "@/modules/commercial-billing/client-coverage.types";
import { CATEGORY_LABELS, OWNER_ROLE_LABELS, type CatalogueCategory, type CheckCatalogue } from "@/modules/commercial-billing/check-catalogue.types";

/* ------------------------------------------------------------------ shared look */

export const eyebrow = "text-[10px] font-bold uppercase tracking-[0.18em] text-ink/50";
export const surface = "rounded-2xl border border-border bg-surface shadow-[0_1px_2px_rgba(10,10,10,0.04)]";
export const label = "text-[10px] font-bold uppercase tracking-wider text-ink/50";

export function Panel({ title, note, icon, aside, children, className = "" }: {
  title: string; note?: string; icon?: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <section aria-label={title} className={`${surface} flex min-w-0 flex-col overflow-hidden ${className}`}>
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b border-border/70 px-5 py-4">
        <div className="flex min-w-[14rem] flex-1 items-start gap-3">
          {icon && <span aria-hidden className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl border border-border bg-field text-ink/75 [&>svg]:size-4">{icon}</span>}
          <div className="min-w-0">
            <h2 className="text-[15px] font-bold tracking-tight text-ink">{title}</h2>
            {note && <p className="mt-0.5 text-xs leading-5 text-ink/55">{note}</p>}
          </div>
        </div>
        {aside}
      </header>
      <div className="flex flex-1 flex-col gap-5 p-5">{children}</div>
    </section>
  );
}

export function Stat({ label: text, value, strong = false }: { label: string; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className={`min-w-0 rounded-xl px-4 py-3 ${strong ? "bg-ink text-on-primary" : "border border-border bg-field/40"}`}>
      <div className={`truncate text-[10px] font-bold uppercase tracking-wider ${strong ? "opacity-70" : "text-ink/50"}`}>{text}</div>
      <div className="mt-1 text-2xl font-bold tracking-tight tabular-nums">{value}</div>
    </div>
  );
}

export function Pill({ children, strong = false }: { children: React.ReactNode; strong?: boolean }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${strong ? "bg-ink text-on-primary" : "border border-border text-ink/65"}`}>{children}</span>
  );
}

/** The design system's pill field, with a % suffix. */
export function PercentField({ id, value, onChange, disabled, ariaLabel }: { id: string; value: number; onChange: (v: number) => void; disabled?: boolean; ariaLabel: string }) {
  return (
    <span className="relative flex items-center">
      <Input
        id={id}
        aria-label={ariaLabel}
        type="number"
        inputMode="decimal"
        min={0}
        max={100}
        step={0.5}
        value={Number.isFinite(value) ? value : ""}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))}
        className="pr-9 tabular-nums"
      />
      <span className="pointer-events-none absolute right-4 text-sm font-semibold text-ink/45">%</span>
    </span>
  );
}

export function RelatedLink({ href, title, text, icon }: { href: string; title: string; text: string; icon: React.ReactNode }) {
  return (
    <Link href={href} className={`${surface} group flex items-center gap-4 p-5 transition hover:border-ink/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink`}>
      <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-field text-ink/75 [&>svg]:size-5">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-ink">{title}</span>
        <span className="mt-0.5 block text-xs leading-5 text-ink/55">{text}</span>
      </span>
      <HiArrowRight aria-hidden className="size-4 shrink-0 text-ink/40 transition group-hover:translate-x-0.5 group-hover:text-ink" />
    </Link>
  );
}

function Skeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-[4.5rem] animate-pulse rounded-xl bg-field" />)}</div>
      {Array.from({ length: rows }, (_, i) => <div key={i} className="h-48 animate-pulse rounded-2xl bg-field" />)}
    </div>
  );
}

function Problem({ text }: { text: string }) {
  return <p role="alert" className="rounded-xl border border-ink/25 bg-field/60 px-4 py-3 text-sm text-ink">{text}</p>;
}

function message(error: unknown, fallback: string) {
  return (error as { response?: { data?: { message?: string } } })?.response?.data?.message ?? fallback;
}

/* ------------------------------------------------------------------ Client guidelines (OCG) */

/** What a client's guideline can set, grouped as a billing team reads them. */
const TERM_GROUPS: { title: string; terms: string[] }[] = [
  { title: "Rates and people", terms: ["Hourly-rate caps by grade", "Grades the client will not pay for", "Most timekeepers on a matter", "Most of the work at one staffing level", "Rate and timekeeper approval before billing"] },
  { title: "Time entries", terms: ["Billing increment", "Most hours in a day and per entry", "Block billing not allowed", "Shortest narrative", "Activities the client will not pay for"] },
  { title: "Expenses", terms: ["Expense caps", "Expense codes and items not billable", "Receipt above an amount", "Travel billed at a share of the rate"] },
  { title: "Invoice and budget", terms: ["Budget and early warning", "Agreed currency, tax rate and tax ID", "Matter reference format and required codes", "Submission deadline", "Invoice discount"] },
];

const GUIDELINE_STATUS: Record<string, string> = { PUBLISHED: "Published", MISSING: "Missing", AMBIGUOUS: "More than one applies" };

export function ClientGuidelinesSection() {
  const [clients, setClients] = useState<ClientCoverageSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    listClientCoverage({ asOf: new Date().toISOString().slice(0, 10), page: 0, size: 200 }, controller.signal)
      .then((page) => setClients(page.items))
      .catch((e) => !controller.signal.aborted && setError(message(e, "Client guideline coverage could not be loaded.")));
    return () => controller.abort();
  }, []);

  const summary = useMemo(() => {
    const all = clients ?? [];
    const published = all.filter((c) => c.guidelineCoverageStatus === "PUBLISHED");
    const noGuidelines = all.filter((c) => c.guidelineCoverageStatus !== "PUBLISHED" && c.guidelineMissingReason === "CLIENT_HAS_NO_GUIDELINES");
    const requested = all.filter((c) => c.guidelineCoverageStatus !== "PUBLISHED" && c.guidelineRequestStatus);
    const attention = all.filter((c) => c.guidelineCoverageStatus === "AMBIGUOUS"
      || (c.guidelineCoverageStatus === "MISSING" && c.guidelineMissingReason !== "CLIENT_HAS_NO_GUIDELINES"));
    return { total: all.length, published: published.length, noGuidelines: noGuidelines.length, requested: requested.length, attention };
  }, [clients]);

  if (error) return <Problem text={error} />;
  if (!clients) return <Skeleton />;

  const coveredPct = summary.total ? Math.round(((summary.published + summary.noGuidelines) / summary.total) * 100) : 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Clients" value={summary.total} />
        <Stat label="Guidelines published" value={summary.published} />
        <Stat label="Client has none" value={summary.noGuidelines} />
        <Stat label="Need attention" value={summary.attention.length} strong={summary.attention.length > 0} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Panel title="Coverage" icon={<HiOutlineBookOpen />} note="A client is covered when its guideline is published, or when it is recorded that it issues none."
          aside={<span className="text-sm font-bold tabular-nums text-ink">{coveredPct}% covered</span>}>
          <div className="h-2 overflow-hidden rounded-full bg-field" aria-hidden>
            <div className="h-full rounded-full bg-ink" style={{ width: `${coveredPct}%` }} />
          </div>
          {summary.attention.length === 0 ? (
            <p className="rounded-xl bg-field/70 px-4 py-3 text-xs text-ink/55">Every client is covered.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border/70 rounded-xl border border-border px-4" aria-label="Clients that need attention">
              {summary.attention.slice(0, 12).map((c) => (
                <li key={c.clientProfileUid} className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <div className="min-w-0">
                    <Link href={`/clients/${encodeURIComponent(c.clientProfileUid)}`} className="truncate text-sm font-semibold text-ink underline-offset-4 hover:underline">{c.clientName}</Link>
                    <p className="text-xs text-ink/50">
                      {c.guidelineCoverageStatus === "AMBIGUOUS" ? "More than one guideline applies; keep one."
                        : c.guidelineRequestStatus ? "Requested from the client." : "No guideline, and no reason recorded."}
                    </p>
                  </div>
                  <Pill strong={c.guidelineCoverageStatus === "AMBIGUOUS"}>{GUIDELINE_STATUS[c.guidelineCoverageStatus] ?? c.guidelineCoverageStatus}</Pill>
                </li>
              ))}
            </ul>
          )}
          {summary.attention.length > 12 && <p className="text-xs text-ink/50">And {summary.attention.length - 12} more.</p>}
          {summary.requested > 0 && <p className="text-xs text-ink/55"><span className="font-semibold tabular-nums text-ink">{summary.requested}</span> {summary.requested === 1 ? "request is" : "requests are"} waiting on the client.</p>}
        </Panel>

        <Panel title="How a guideline becomes a rule" note="Guidelines are kept per client, never as one firm-wide list.">
          <ol className="flex flex-col gap-4">
            {[
              ["Upload", "The client's guideline PDF goes into its guideline library, or the client sends it through the portal."],
              ["Read", "Lysp reads the terms. Each one quotes the clause it came from."],
              ["Publish", "A second person checks and publishes them. Only published terms are used."],
              ["Apply", "Every price and every bill check for that client is held to them."],
            ].map(([step, text], index) => (
              <li key={step} className="flex gap-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold tabular-nums text-on-primary">{index + 1}</span>
                <div><p className="text-sm font-bold text-ink">{step}</p><p className="text-xs leading-5 text-ink/60">{text}</p></div>
              </li>
            ))}
          </ol>
        </Panel>
      </div>

      <Panel title="What a client's guideline can set" note="Terms Lysp reads from a guideline and checks prices and bills against.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {TERM_GROUPS.map((group) => (
            <div key={group.title} className="rounded-xl border border-border bg-field/30 p-4">
              <p className={label}>{group.title}</p>
              <ul className="mt-2 flex flex-col gap-1.5 text-xs leading-5 text-ink/75">
                {group.terms.map((t) => <li key={t} className="flex gap-2"><span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-ink/40" />{t}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </Panel>

      <RelatedLink href="/commercial-billing?view=preflight#guidelines" icon={<HiOutlineBookOpen />}
        title="Open the guideline library" text="Upload a client's guideline, review the terms Lysp read, and publish them." />
    </div>
  );
}

/* ------------------------------------------------------------------ Bill checks */

const VERDICT_LABEL = { HOLD: "Holds the bill", REVIEW: "Flags for review", READY: "Information" } as const;

export function BillChecksSection() {
  const [catalogue, setCatalogue] = useState<CheckCatalogue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getCheckCatalogue(controller.signal)
      .then(setCatalogue)
      .catch((e) => !controller.signal.aborted && setError(message(e, "The check catalogue could not be loaded.")));
    return () => controller.abort();
  }, []);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map<CatalogueCategory, CheckCatalogue["checks"]>();
    for (const check of catalogue?.checks ?? []) {
      if (q && !check.title.toLowerCase().includes(q) && !check.code.toLowerCase().includes(q)) continue;
      map.set(check.category, [...(map.get(check.category) ?? []), check]);
    }
    return [...map.entries()];
  }, [catalogue, query]);

  if (error) return <Problem text={error} />;
  if (!catalogue) return <Skeleton />;

  const holds = catalogue.checks.filter((c) => c.defaultVerdict === "HOLD").length;
  const reviews = catalogue.checks.filter((c) => c.defaultVerdict === "REVIEW").length;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Checks" value={catalogue.checks.length} />
        <Stat label="Hold the bill" value={holds} strong />
        <Stat label="Flag for review" value={reviews} />
        <Stat label="Catalogue version" value={`v${catalogue.version}`} />
      </div>

      <Panel title="Every bill is checked for" icon={<HiOutlineClipboardCheck />}
        note="The firm-wide catalogue. A client's published guideline and its e-billing platform add their own rules on top."
        aside={<Input type="search" aria-label="Search checks" placeholder="Search checks" value={query} onChange={(e) => setQuery(e.target.value)} className="sm:w-60" />}>
        {groups.length === 0 ? (
          <p className="rounded-xl bg-field/70 px-4 py-3 text-xs text-ink/55">No check matches “{query}”.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {groups.map(([category, checks]) => (
              <div key={category} className="rounded-xl border border-border">
                <div className="flex items-center justify-between gap-3 border-b border-border/70 bg-field/40 px-4 py-2.5">
                  <p className="text-xs font-bold text-ink">{CATEGORY_LABELS[category] ?? category}</p>
                  <span className="text-[11px] font-bold tabular-nums text-ink/50">{checks.length}</span>
                </div>
                <ul className="flex flex-col divide-y divide-border/70 px-4">
                  {checks.map((check) => (
                    <li key={check.code} className="flex items-start justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="text-sm text-ink">{check.title}</p>
                        <p className="text-[11px] text-ink/50">Owner: {OWNER_ROLE_LABELS[check.ownerRole] ?? check.owner}{check.governingTerm ? ` · ${check.governingTerm}` : ""}</p>
                      </div>
                      <Pill strong={check.defaultVerdict === "HOLD"}>{VERDICT_LABEL[check.defaultVerdict]}</Pill>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <RelatedLink href="/commercial-billing?view=preflight" icon={<HiOutlineClipboardCheck />}
        title="Check a bill" text="Upload a draft bill in Preflight to run every check above, plus the client's guideline and platform rules." />
    </div>
  );
}

/* ------------------------------------------------------------------ E-billing platforms */

/** A platform rule's source reads "Vendor help, 'Page title' (https://...)": keep the words, link the address. */
function sourceParts(source: string) {
  const match = source.match(/\((https?:\/\/[^)\s]+)\)/);
  return { text: source.replace(/\s*\(https?:\/\/[^)\s]+\)/, "").trim(), url: match ? match[1] : null };
}

export function PlatformsSection() {
  const [catalogue, setCatalogue] = useState<CheckCatalogue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getCheckCatalogue(controller.signal)
      .then(setCatalogue)
      .catch((e) => !controller.signal.aborted && setError(message(e, "Platform rules could not be loaded.")));
    return () => controller.abort();
  }, []);

  if (error) return <Problem text={error} />;
  if (!catalogue) return <Skeleton rows={1} />;

  const packs = catalogue.platformPacks;
  const rules = packs.reduce((n, p) => n + p.rules.length, 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Platforms" value={packs.length} />
        <Stat label="Platform rules" value={rules} />
        <Stat label="Hold the bill" value={packs.reduce((n, p) => n + p.rules.filter((r) => r.verdict === "HOLD").length, 0)} strong />
        <Stat label="Unconfirmed rules" value={packs.reduce((n, p) => n + p.rules.filter((r) => r.confirmation === "UNCONFIRMED").length, 0)} />
      </div>
      {packs.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border px-5 py-8 text-center text-sm text-ink/55">No platform rules are set up.</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {packs.map((pack) => {
            const expanded = open === pack.id;
            const shown = expanded ? pack.rules : pack.rules.slice(0, 4);
            return (
              <Panel key={pack.id} title={pack.name} icon={<HiOutlineGlobe />}
                note={`Version ${pack.version}${pack.aliases.length ? ` · also known as ${pack.aliases.join(", ")}` : ""}`}
                aside={<Pill>{pack.rules.length} rules</Pill>}>
                <ul className="flex flex-col divide-y divide-border/70 rounded-xl border border-border px-4">
                  {shown.map((rule) => (
                    <li key={rule.ruleId} className="flex items-start justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="text-sm text-ink">{rule.description}</p>
                        <p className="text-[11px] text-ink/50">
                          {sourceParts(rule.source).text}
                          {sourceParts(rule.source).url && <> · <a href={sourceParts(rule.source).url!} target="_blank" rel="noreferrer" className="font-semibold text-ink/70 underline underline-offset-2 hover:text-ink">Source</a></>}
                          {rule.confirmation === "UNCONFIRMED" ? " · not yet confirmed with the platform" : ""}
                        </p>
                      </div>
                      <Pill strong={rule.verdict === "HOLD"}>{rule.verdict === "HOLD" ? "Holds" : "Review"}</Pill>
                    </li>
                  ))}
                </ul>
                {pack.rules.length > 4 && (
                  <button type="button" onClick={() => setOpen(expanded ? null : pack.id)} aria-expanded={expanded}
                    className="w-fit text-xs font-bold text-ink underline-offset-4 hover:underline">
                    {expanded ? "Show fewer" : `Show all ${pack.rules.length} rules`}
                  </button>
                )}
                {pack.notes && <p className="text-xs leading-5 text-ink/50">{pack.notes}</p>}
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
}
