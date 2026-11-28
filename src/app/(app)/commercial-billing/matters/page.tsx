"use client";

import React, { useEffect, useState } from "react";
import { HiOutlineBriefcase } from "react-icons/hi";
import { listClientCoverage } from "@/lib/api/modules/client-coverage.api";
import { getMatterView, listMatters, type MatterRef, type MatterView } from "@/lib/api/modules/client-access.api";

function message(error: unknown, fallback: string) {
  return (error as { response?: { data?: { message?: string } } })?.response?.data?.message ?? fallback;
}

function Card({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section className="rounded-[2rem] border border-border/60 bg-surface p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-ink">
        {title} <span className="ml-1 text-ink/50 tabular-nums">{count}</span>
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Row({ left, right, sub }: { left: React.ReactNode; right: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <li className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="truncate text-sm text-ink">{left}</div>
        {sub && <div className="text-xs text-ink/50">{sub}</div>}
      </div>
      <div className="shrink-0 text-xs text-ink/70 tabular-nums">{right}</div>
    </li>
  );
}

export default function MatterViewPage() {
  const [clients, setClients] = useState<{ uid: string; name: string }[]>([]);
  const [client, setClient] = useState("");
  const [matters, setMatters] = useState<MatterRef[] | null>(null);
  const [matter, setMatter] = useState("");
  const [view, setView] = useState<MatterView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const asOf = new Date().toISOString().slice(0, 10);
    listClientCoverage({ asOf, page: 0, size: 200 }, controller.signal)
      .then((page) => setClients(page.items.map((c) => ({ uid: c.clientProfileUid, name: c.clientName }))))
      .catch((e) => !controller.signal.aborted && setError(message(e, "Clients could not be loaded.")));
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!client) return;
    const controller = new AbortController();
    listMatters(client, controller.signal)
      .then(setMatters)
      .catch((e) => !controller.signal.aborted && setError(message(e, "Matters could not be loaded.")));
    return () => controller.abort();
  }, [client]);

  useEffect(() => {
    if (!client || !matter) return;
    const controller = new AbortController();
    getMatterView(client, matter, controller.signal)
      .then(setView)
      .catch((e) => !controller.signal.aborted && setError(message(e, "This matter could not be loaded.")))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [client, matter]);

  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-6 px-4 py-8 text-ink/90 sm:px-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-ink">
          <HiOutlineBriefcase className="h-6 w-6" /> Matter view
        </h1>
        <p className="mt-1 text-sm text-ink/60">Price, negotiation, agreements, approvals, bill checks and outcomes for one matter. Read-only.</p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <select
          className="h-9 min-w-0 flex-1 rounded-full border border-border bg-field px-3 text-sm text-ink"
          value={client}
          onChange={(e) => {
            setMatters(null);
            setMatter("");
            setView(null);
            setError(null);
            setClient(e.target.value);
          }}
          aria-label="Client"
        >
          <option value="">Choose a client</option>
          {clients.map((c) => <option key={c.uid} value={c.uid}>{c.name}</option>)}
        </select>
        <select
          className="h-9 min-w-0 flex-1 rounded-full border border-border bg-field px-3 text-sm text-ink"
          value={matter}
          onChange={(e) => {
            setView(null);
            setError(null);
            setLoading(Boolean(e.target.value));
            setMatter(e.target.value);
          }}
          disabled={!matters || matters.length === 0}
          aria-label="Matter"
        >
          <option value="">{matters && matters.length === 0 ? "No matters recorded" : "Choose a matter"}</option>
          {matters?.map((m) => (
            <option key={m.matterReference} value={m.matterReference}>
              {m.matterReference} · {m.checks} checks · {m.agreements} agreements
            </option>
          ))}
        </select>
      </div>

      {error && <div className="rounded-[2rem] border border-border/60 bg-surface p-5 text-sm text-ink/70">{error}</div>}
      {loading && <div className="rounded-[2rem] border border-border/60 bg-surface p-5 text-sm text-ink/50">Loading matter…</div>}

      {view && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card title="Price" count={view.pricing.length}>
            <ul className="divide-y divide-border/60">
              {view.pricing.length === 0 && (
                <li className="py-2 text-xs text-ink/50">No pricing request is linked; the agreement was not made from a Lysp negotiation.</li>
              )}
              {view.pricing.map((p) => (
                <Row
                  key={p.pricingRequestUid}
                  left={<a className="underline-offset-2 hover:underline" href={`/pricing-requests/${encodeURIComponent(p.pricingRequestUid)}`}>
                    {p.title ?? "Pricing request"}
                  </a>}
                  right={<>{p.status ?? "—"}</>}
                  sub={p.createdAt ? `Opened ${new Date(p.createdAt).toLocaleDateString()}` : undefined}
                />
              ))}
            </ul>
          </Card>
          <Card title="Negotiation" count={view.negotiations.length}>
            <ul className="divide-y divide-border/60">
              {view.negotiations.length === 0 && <li className="py-2 text-xs text-ink/50">No negotiation is linked to this matter.</li>}
              {view.negotiations.map((n) => (
                <Row
                  key={n.negotiationUid}
                  left={<a className="underline-offset-2 hover:underline" href={`/negotiations/${encodeURIComponent(n.negotiationUid)}`}>{n.status ?? "—"} · round {n.currentRound ?? 0}</a>}
                  right={<span className="tabular-nums">{n.latestGrossFees != null ? `${n.currency ?? ""} ${n.latestGrossFees.toLocaleString(undefined, { minimumFractionDigits: 2 })}` : "—"}</span>}
                  sub={`Engagement pack ${n.engagementPackStatus ?? "not issued"}${n.packAcknowledgedAt ? ` · acknowledged ${new Date(n.packAcknowledgedAt).toLocaleDateString()}` : ""}`}
                />
              ))}
            </ul>
          </Card>
          <Card title="Agreements" count={view.agreements.length}>
            <ul className="divide-y divide-border/60">
              {view.agreements.length === 0 && <li className="py-2 text-xs text-ink/50">No agreement covers this matter.</li>}
              {view.agreements.map((a) => (
                <Row
                  key={a.agreementUid}
                  left={<a className="underline-offset-2 hover:underline" href={`/commercial-billing?view=ratebook&agreement=${encodeURIComponent(a.agreementUid)}`}>
                    Version {a.version} · {a.currency}
                  </a>}
                  sub={a.matterReference ? "This matter only" : "All matters for the client"}
                  right={<>{a.status} · {a.effectiveFrom ?? "open"} – {a.effectiveTo ?? "open"}</>}
                />
              ))}
            </ul>
          </Card>
          <Card title="Approvals" count={view.approvals.length}>
            <ul className="divide-y divide-border/60">
              {view.approvals.length === 0 && <li className="py-2 text-xs text-ink/50">No approvals raised.</li>}
              {view.approvals.map((a) => (
                <Row
                  key={`${a.source}:${a.approvalUid}`}
                  left={a.kind.replaceAll("_", " ").toLowerCase()}
                  sub={a.source === "PREBILL" ? "Pre-bill approval" : "Client portal"}
                  right={<>{a.status.replaceAll("_", " ").toLowerCase()} · {new Date(a.raisedAt).toLocaleDateString()}</>}
                />
              ))}
            </ul>
          </Card>
          <Card title="Bill checks" count={view.checks.length}>
            <ul className="divide-y divide-border/60">
              {view.checks.length === 0 && <li className="py-2 text-xs text-ink/50">No bills checked.</li>}
              {view.checks.map((c) => (
                <Row
                  key={c.checkUid}
                  left={<>{c.invoiceReference} · revision <span className="tabular-nums">{c.revision}</span>{c.latest ? "" : " (superseded)"}</>}
                  sub={c.contentPurged ? "Line content removed under retention" : undefined}
                  right={<>{c.verdict ?? "—"} · {c.findingCount ?? 0} findings · {new Date(c.receivedAt).toLocaleDateString()}</>}
                />
              ))}
            </ul>
          </Card>
          <Card title="Outcomes" count={view.outcomes.length}>
            <ul className="divide-y divide-border/60">
              {view.outcomes.length === 0 && <li className="py-2 text-xs text-ink/50">No outcomes recorded.</li>}
              {view.outcomes.map((o) => (
                <Row key={o.outcomeUid} left={o.invoiceReference} right={<>{o.eventType.replaceAll("_", " ").toLowerCase()} · {o.occurredOn}</>} />
              ))}
            </ul>
          </Card>
        </div>
      )}
    </div>
  );
}
