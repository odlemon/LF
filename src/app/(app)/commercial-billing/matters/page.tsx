"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { StatCard } from "@/components/ui/StatCard";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  HiArrowLeft,
  HiOutlineBadgeCheck,
  HiOutlineChatAlt2,
  HiOutlineClipboardCheck,
  HiOutlineCurrencyPound,
  HiOutlineDocumentText,
  HiOutlineFlag,
  HiOutlineFolderOpen,
  HiOutlineSearch,
} from "react-icons/hi";
import { Select } from "@/components/ui/Select";
import { fieldClassName } from "@/components/ui/Input";
import { formatDate } from "@/lib/utils/format";
import { humanLabel, money } from "@/modules/commercial-billing/billing-ui";
import { getMatterView, listMatterDirectory, type MatterSummary, type MatterView } from "@/lib/api/modules/client-access.api";

function message(error: unknown, fallback: string) {
  return (error as { response?: { data?: { message?: string } } })?.response?.data?.message ?? fallback;
}

const eyebrow = "text-[10px] font-bold uppercase tracking-[0.18em] text-ink/50";
const surface = "rounded-[2rem] border border-border/70 bg-surface";
const linkClass = "font-semibold text-ink underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink rounded-sm";

function Pill({ children, strong = false }: { children: React.ReactNode; strong?: boolean }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${strong ? "bg-ink text-on-primary" : "border border-border text-ink/65"}`}>
      {children}
    </span>
  );
}

/** Verdicts that hold or block a bill read as strong; everything else stays quiet. */
function verdictStrong(verdict: string | null | undefined) {
  return Boolean(verdict && /BLOCK|HOLD|FAIL|REJECT|NEEDS/i.test(verdict));
}

function Stat({ label, value, caption }: { label: string; value: React.ReactNode; caption?: React.ReactNode }) {
  return <StatCard label={label} value={value} caption={caption} />;
}

function SkeletonBlock({ className }: { className: string }) {
  return <div aria-hidden className={`animate-pulse rounded-xl bg-field ${className}`} />;
}

/* ------------------------------------------------------------------ Directory */

function Directory({ matters, error, onOpen }: { matters: MatterSummary[] | null; error: string | null; onOpen: (m: MatterSummary) => void }) {
  const [query, setQuery] = useState("");
  const [client, setClient] = useState("");

  const clients = useMemo(() => {
    const seen = new Map<string, string>();
    for (const m of matters ?? []) seen.set(m.clientProfileUid, m.clientName ?? m.clientProfileUid);
    return [...seen.entries()].map(([uid, name]) => ({ uid, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [matters]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (matters ?? []).filter((m) => (!client || m.clientProfileUid === client)
      && (!q || m.matterReference.toLowerCase().includes(q) || (m.matterTitle ?? "").toLowerCase().includes(q) || (m.clientName ?? "").toLowerCase().includes(q)));
  }, [matters, query, client]);

  const totals = useMemo(() => ({
    matters: shown.length,
    clients: new Set(shown.map((m) => m.clientProfileUid)).size,
    checks: shown.reduce((n, m) => n + m.checks, 0),
    pricingRequests: shown.reduce((n, m) => n + (m.pricingRequests ?? 0), 0),
    approvals: shown.reduce((n, m) => n + m.approvals, 0),
  }), [shown]);

  if (error) {
    return <p role="alert" className="rounded-xl border border-ink/25 bg-field/60 px-4 py-3 text-sm text-ink">{error}</p>;
  }

  if (matters === null) {
    return (
      <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading matters">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <SkeletonBlock key={i} className="h-[4.5rem]" />)}</div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((i) => <SkeletonBlock key={i} className="h-40 rounded-2xl" />)}</div>
      </div>
    );
  }

  if (matters.length === 0) {
    return (
      <div className={`${surface} flex flex-col items-center px-6 py-16 text-center`}>
        <span aria-hidden className="flex size-12 items-center justify-center rounded-2xl border border-border bg-field text-ink/70"><HiOutlineFolderOpen className="size-6" /></span>
        <h2 className="mt-4 text-lg font-bold tracking-tight text-ink">No matters yet</h2>
        <p className="mt-2 max-w-md text-sm leading-6 text-ink/60">A matter appears here once a bill for it is checked, an agreement names it, or a client approval request is sent for it.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/commercial-billing?view=preflight" className="inline-flex h-9 items-center rounded-full bg-ink px-4 text-xs font-bold text-on-primary hover:opacity-90">Check a bill</Link>
          <Link href="/commercial-billing?view=ratebook" className="inline-flex h-9 items-center rounded-full border border-border px-4 text-xs font-bold text-ink hover:bg-hover">Open the Ratebook</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Matters" value={totals.matters} />
        <Stat label="Clients" value={totals.clients} />
        <Stat label="Pricing requests" value={totals.pricingRequests} />
        <Stat label="Bill checks" value={totals.checks} />
        <Stat label="Approval requests" value={totals.approvals} />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative flex min-w-0 flex-1 items-center">
          <span className="sr-only">Search matters</span>
          <HiOutlineSearch aria-hidden className="pointer-events-none absolute left-4 size-4 text-ink/40" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by matter or client"
            className={`${fieldClassName} pl-10`}
          />
        </label>
        <Select className="sm:w-72" ariaLabel="Client" value={client} onChange={setClient}
          options={[{ value: "", label: "All clients" }, ...clients.map((c) => ({ value: c.uid, label: c.name }))]} />
      </div>

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border px-5 py-8 text-center text-sm text-ink/55">No matter matches “{query}”.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Matters">
          {shown.map((m) => (
            <li key={`${m.clientProfileUid}:${m.matterReference}`}>
              <button
                type="button"
                onClick={() => onOpen(m)}
                className={`${surface} group flex h-full w-full flex-col gap-4 p-5 text-left transition hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-[0_8px_24px_rgba(10,10,10,0.06)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className={`${eyebrow} truncate`}>{m.clientName ?? m.clientProfileUid}</p>
                    <p className="mt-1 break-words text-base font-bold tracking-tight text-ink">{m.matterTitle || m.matterReference}</p>
                    {m.matterTitle && !/^0[A-Z0-9]{11,}$/.test(m.matterReference) && <p className="mt-0.5 break-words font-mono text-[11px] text-ink/50">{m.matterReference}</p>}
                  </div>
                  {m.latestVerdict && <Pill strong={verdictStrong(m.latestVerdict)}>{humanLabel(m.latestVerdict)}</Pill>}
                </div>
                <dl className="grid grid-cols-4 gap-2 border-t border-border/70 pt-3 text-xs">
                  {([["Pricing", m.pricingRequests ?? 0], ["Checks", m.checks], ["Agreements", m.agreements], ["Approvals", m.approvals]] as const).map(([label, n]) => (
                    <div key={label}>
                      <dt className="text-ink/50">{label}</dt>
                      <dd className={`mt-0.5 text-lg font-bold tabular-nums ${n > 0 ? "text-ink" : "text-ink/30"}`}>{n}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-auto flex items-center justify-between text-xs text-ink/50">
                  <span>{m.lastActivityAt ? `Last activity ${formatDate(m.lastActivityAt)}` : "No recorded activity"}</span>
                  <span aria-hidden className="font-bold text-ink/40 transition group-hover:translate-x-0.5 group-hover:text-ink">→</span>
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ One matter */

type StageId = "price" | "negotiation" | "agreements" | "approvals" | "checks" | "outcomes";

function Stage({ id, label, count, icon, last }: { id: StageId; label: string; count: number; icon: React.ReactNode; last: boolean }) {
  const done = count > 0;
  return (
    <li className="flex min-w-[7.5rem] flex-1 items-center">
      <a href={`#${id}`} className="group flex min-w-0 flex-1 flex-col items-center gap-2 rounded-xl px-1 py-1 text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink">
        <span className={`flex size-10 items-center justify-center rounded-full border transition [&>svg]:size-[18px] ${done ? "border-ink bg-ink text-on-primary" : "border-dashed border-border bg-surface text-ink/35"}`}>{icon}</span>
        <span className="text-xs font-bold text-ink group-hover:underline group-hover:underline-offset-4">{label}</span>
        <span className="text-[11px] tabular-nums text-ink/50">{done ? `${count} recorded` : "None yet"}</span>
      </a>
      {!last && <span aria-hidden className={`-mt-10 h-px w-full min-w-4 flex-1 ${done ? "bg-ink/40" : "bg-border"}`} />}
    </li>
  );
}

function Section({ id, title, count, icon, children }: { id: StageId; title: string; count: number; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} aria-label={title} className={`${surface} flex scroll-mt-24 flex-col overflow-hidden`}>
      <header className="flex items-center justify-between gap-3 border-b border-border/70 px-5 py-4">
        <div className="flex items-center gap-3">
          <span aria-hidden className="flex size-8 items-center justify-center rounded-xl border border-border bg-field text-ink/75 [&>svg]:size-4">{icon}</span>
          <h3 className="text-[15px] font-bold tracking-tight text-ink">{title}</h3>
        </div>
        <span className="rounded-full bg-field px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-ink/65">{count}</span>
      </header>
      <ul className="flex flex-1 flex-col divide-y divide-border/70 px-5">{children}</ul>
    </section>
  );
}

function Row({ left, right, sub }: { left: React.ReactNode; right?: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <li className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <div className="truncate text-sm text-ink">{left}</div>
        {sub && <div className="mt-0.5 text-xs text-ink/50">{sub}</div>}
      </div>
      {right && <div className="flex shrink-0 flex-wrap items-center gap-1.5 text-xs text-ink/60 tabular-nums">{right}</div>}
    </li>
  );
}

function Empty({ text }: { text: string }) {
  return <li className="py-4 text-xs leading-5 text-ink/50">{text}</li>;
}

function MatterDetail({ client, matter, onBack }: { client: string; matter: string; onBack: () => void }) {
  const [result, setResult] = useState<{ scope: string; view?: MatterView; error?: string } | null>(null);
  const scope = `${client}\u0000${matter}`;

  useEffect(() => {
    const controller = new AbortController();
    getMatterView(client, matter, controller.signal)
      .then((view) => setResult({ scope, view }))
      .catch((e) => !controller.signal.aborted
        && setResult({ scope, error: message(e, "This matter could not be loaded.") }));
    return () => controller.abort();
  }, [client, matter, scope]);

  const view = result?.scope === scope ? result.view ?? null : null;
  const error = result?.scope === scope ? result.error ?? null : null;

  const back = (
    <button type="button" onClick={onBack} className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-bold text-ink transition hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
      <HiArrowLeft aria-hidden className="size-3.5" /> All matters
    </button>
  );

  if (error) {
    return <div className="flex flex-col gap-4">{back}<p role="alert" className="rounded-xl border border-ink/25 bg-field/60 px-4 py-3 text-sm text-ink">{error}</p></div>;
  }
  if (!view) {
    return (
      <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading matter">
        {back}
        <SkeletonBlock className="h-36 rounded-2xl" />
        <SkeletonBlock className="h-24 rounded-2xl" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">{[0, 1, 2, 3].map((i) => <SkeletonBlock key={i} className="h-44 rounded-2xl" />)}</div>
      </div>
    );
  }

  const latestChecks = view.checks.filter((c) => c.latest);
  const openFindings = latestChecks.reduce((n, c) => n + (c.findingCount ?? 0), 0);
  const stages: { id: StageId; label: string; count: number; icon: React.ReactNode }[] = [
    { id: "price", label: "Price", count: view.pricing.length, icon: <HiOutlineCurrencyPound /> },
    { id: "negotiation", label: "Negotiation", count: view.negotiations.length, icon: <HiOutlineChatAlt2 /> },
    { id: "agreements", label: "Agreement", count: view.agreements.length, icon: <HiOutlineDocumentText /> },
    { id: "approvals", label: "Approvals", count: view.approvals.length, icon: <HiOutlineBadgeCheck /> },
    { id: "checks", label: "Bill checks", count: view.checks.length, icon: <HiOutlineClipboardCheck /> },
    { id: "outcomes", label: "Outcomes", count: view.outcomes.length, icon: <HiOutlineFlag /> },
  ];

  return (
    <div className="flex flex-col gap-6">
      {back}

      <section aria-label="Matter summary" className={`${surface} flex flex-col gap-6 p-6`}>
        <div className="flex flex-col gap-1">
          <p className={eyebrow}>{view.clientName ?? view.clientProfileUid}</p>
          <h2 className="break-words text-2xl font-bold tracking-tight text-ink">{view.matterReference}</h2>
          <p className="text-sm text-ink/55">Everything recorded for this matter, from price to the client&apos;s decision. Read-only.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Bills" value={latestChecks.length} />
          <Stat label="Findings on latest" value={openFindings} />
          <Stat label="Agreements" value={view.agreements.length} />
          <Stat label="Outcomes" value={view.outcomes.length} />
        </div>
      </section>

      <nav aria-label="Matter lifecycle" className={`${surface} overflow-x-auto px-4 py-5`}>
        <ol className="flex min-w-[44rem] items-start">
          {stages.map((s, i) => <Stage key={s.id} {...s} last={i === stages.length - 1} />)}
        </ol>
      </nav>

      <section aria-label="Recorded financial adjustments" className={`${surface} space-y-4 p-6`}>
        <div>
          <p className={eyebrow}>Outcomes</p>
          <h2 className="mt-1 text-lg font-bold text-ink">Recorded financial adjustments</h2>
          <p className="mt-1 text-sm text-ink/60">Amounts are separated by invoice currency. Rejected bills do not reduce value. Corrected outcomes are excluded.</p>
        </div>
        {view.financials.length === 0 && <Empty text="No reductions or rejections recorded for this matter." />}
        {view.financials.map((amounts) => (
          <div key={amounts.currency} className="rounded-2xl border border-border/70 p-4">
            <p className="text-sm font-semibold text-ink">{amounts.currency}</p>
            <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {([
                ["Client reductions", amounts.clientReductions],
                ["Write-downs", amounts.writeDowns],
                ["Write-offs", amounts.writeOffs],
                ["Unclassified reductions", amounts.unclassifiedReductions],
              ] as const).map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-ink/60">{label}</dt>
                  <dd className="mt-1 font-semibold tabular-nums text-ink">{money(value, amounts.currency)}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-ink/60">Rejected events <span className="tabular-nums">{amounts.rejectionEvents}</span></p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Section id="price" title="Price" count={view.pricing.length} icon={<HiOutlineCurrencyPound />}>
          {view.pricing.length === 0 && <Empty text="No pricing request is linked; the agreement was not made from a Lysp negotiation." />}
          {view.pricing.map((p) => (
            <Row
              key={p.pricingRequestUid}
              left={<Link className={linkClass} href={`/pricing-requests/${encodeURIComponent(p.pricingRequestUid)}`}>{p.title ?? "Pricing request"}</Link>}
              right={p.status ? <Pill>{humanLabel(p.status)}</Pill> : undefined}
              sub={p.createdAt ? `Opened ${formatDate(p.createdAt)}` : undefined}
            />
          ))}
        </Section>
        <Section id="negotiation" title="Negotiation" count={view.negotiations.length} icon={<HiOutlineChatAlt2 />}>
          {view.negotiations.length === 0 && <Empty text="No negotiation is linked to this matter." />}
          {view.negotiations.map((n) => (
            <Row
              key={n.negotiationUid}
              left={<Link className={linkClass} href={`/negotiations/${encodeURIComponent(n.negotiationUid)}`}>Round {n.currentRound ?? 0}{n.latestGrossFees != null ? ` · ${n.currency ?? ""} ${n.latestGrossFees.toLocaleString(undefined, { minimumFractionDigits: 2 })}` : ""}</Link>}
              right={n.status ? <Pill>{humanLabel(n.status)}</Pill> : undefined}
              sub={`Engagement pack ${n.engagementPackStatus ? humanLabel(n.engagementPackStatus).toLowerCase() : "not issued"}${n.packAcknowledgedAt ? ` · acknowledged ${formatDate(n.packAcknowledgedAt)}` : ""}`}
            />
          ))}
        </Section>
        <Section id="agreements" title="Agreements" count={view.agreements.length} icon={<HiOutlineDocumentText />}>
          {view.agreements.length === 0 && <Empty text="No agreement covers this matter." />}
          {view.agreements.map((a) => (
            <Row
              key={a.agreementUid}
              left={<Link className={linkClass} href={`/commercial-billing?view=ratebook&agreement=${encodeURIComponent(a.agreementUid)}`}>Version {a.version} · {a.currency}</Link>}
              sub={`${a.matterReference ? "This matter only" : "All matters for the client"} · ${a.effectiveFrom ? formatDate(a.effectiveFrom) : "open"} – ${a.effectiveTo ? formatDate(a.effectiveTo) : "open"}`}
              right={<Pill strong={a.status === "ACTIVE"}>{humanLabel(a.status)}</Pill>}
            />
          ))}
        </Section>
        <Section id="approvals" title="Approvals" count={view.approvals.length} icon={<HiOutlineBadgeCheck />}>
          {view.approvals.length === 0 && <Empty text="No approvals raised." />}
          {view.approvals.map((a) => (
            <Row
              key={`${a.source}:${a.approvalUid}`}
              left={<span className="font-semibold">{humanLabel(a.kind)}</span>}
              sub={`${a.source === "PREBILL" ? "Pre-bill approval" : "Client portal"} · raised ${formatDate(a.raisedAt)}`}
              right={<Pill>{humanLabel(a.status)}</Pill>}
            />
          ))}
        </Section>
        <Section id="checks" title="Bill checks" count={view.checks.length} icon={<HiOutlineClipboardCheck />}>
          {view.checks.length === 0 && <Empty text="No bills checked." />}
          {view.checks.map((c) => (
            <Row
              key={c.checkUid}
              left={<Link className={linkClass} href={`/commercial-billing?view=preflight&check=${encodeURIComponent(c.checkUid)}`}>{c.invoiceReference}</Link>}
              sub={<>Revision <span className="tabular-nums">{c.revision}</span>{c.latest ? "" : " · superseded"} · {c.findingCount ?? 0} {(c.findingCount ?? 0) === 1 ? "finding" : "findings"} · {formatDate(c.receivedAt)}{c.contentPurged ? " · line content removed under retention" : ""}</>}
              right={c.verdict ? <Pill strong={c.latest && verdictStrong(c.verdict)}>{humanLabel(c.verdict)}</Pill> : undefined}
            />
          ))}
        </Section>
        <Section id="outcomes" title="Outcomes" count={view.outcomes.length} icon={<HiOutlineFlag />}>
          {view.outcomes.length === 0 && <Empty text="No outcomes recorded." />}
          {view.outcomes.map((o) => (
            <Row
              key={o.outcomeUid}
              left={<Link className={linkClass} href={`/commercial-billing?view=preflight&check=${encodeURIComponent(o.checkUid)}`}>{o.invoiceReference}</Link>}
              sub={<>{formatDate(o.occurredOn)}{o.reductionAmount != null ? ` · ${o.reductionKind ? humanLabel(o.reductionKind) : "Unclassified reduction"} · ${money(o.reductionAmount, o.currency)}` : ""}</>}
              right={<Pill strong={!o.voided && /REJECT|REDUC/i.test(o.eventType)}>{o.voided ? "Corrected" : humanLabel(o.eventType)}</Pill>}
            />
          ))}
        </Section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Page */

function MatterViewContent() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const client = params.get("client") ?? "";
  const matter = params.get("matter") ?? "";
  const [matters, setMatters] = useState<MatterSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    listMatterDirectory(controller.signal)
      .then(setMatters)
      .catch((e) => !controller.signal.aborted && setError(message(e, "Matters could not be loaded.")));
    return () => controller.abort();
  }, []);

  const open = (m: MatterSummary) => {
    router.push(`${pathname}?client=${encodeURIComponent(m.clientProfileUid)}&matter=${encodeURIComponent(m.matterReference)}`, { scroll: true });
  };
  const back = () => router.push(pathname, { scroll: true });

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-[1200px] flex-col gap-8 px-4 py-8 text-ink/90 sm:px-8">
      {!(client && matter) && (
        <header>
          <p className={eyebrow}>Commercial Billing</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Matter view</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/60">Price, negotiation, agreements, approvals, bill checks and outcomes for one matter. Most recently active first.</p>
        </header>
      )}
      {client && matter
        ? <MatterDetail key={`${client}:${matter}`} client={client} matter={matter} onBack={back} />
        : <Directory matters={matters} error={error} onOpen={open} />}
    </div>
  );
}

export default function MatterViewPage() {
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-[1200px] px-4 py-8 sm:px-8"><SkeletonBlock className="h-40 rounded-2xl" /></div>}>
      <MatterViewContent />
    </Suspense>
  );
}
