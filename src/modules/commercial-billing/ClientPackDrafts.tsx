"use client";

import { guidelineDiffKey } from "./guidelineLabels";
import { useCallback, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { useAuth } from "@/hooks/useAuth";
import { usePermission } from "@/hooks/usePermission";
import { apiClient } from "@/lib/api/client";
import {
  getClientPackDraftDiff, getGuidelineDiff, getGuidelineTerms, listClientPackDrafts, listClientPacks, publishClientPackDraft,
} from "@/lib/api/modules/check-catalogue.api";
import { PERMISSIONS } from "@/lib/utils/permissions";
import {
  ActionError, Button, ClientField, EmptyNote, QueryFeedback, StatusBadge, helpClassName, insetClassName, labelClassName,
  useBillingAction, useBillingClients, useBillingQuery,
} from "./billing-ui";
import type { ClientPackDraft, ClientPackTerm, ClientPackTermType, GuidelineTermsProposal, VersionDiff } from "./check-catalogue.types";
import { formatDateTime } from "@/lib/utils/format";

/** Rule/term-level diff shown before publishing (client packs and guidelines). */
export function VersionDiffView({ diff, keyLabel = (key: string) => key }: { diff: VersionDiff; keyLabel?: (key: string) => string }) {
  const nothing = diff.added.length + diff.removed.length + diff.changed.length === 0;
  return (
    <div className={`${insetClassName} space-y-2 text-xs`}>
      <p className="font-semibold text-ink">
        {diff.fromVersion == null ? `First ${diff.subject} version` : `Changes from v${diff.fromVersion}`} to v{diff.toVersion}
        <span className="font-normal text-ink/60"> · {diff.unchanged} unchanged</span>
      </p>
      {nothing && <p className="text-ink/60">No rule or term changes.</p>}
      <ul className="space-y-1">
        {diff.added.map((entry) => <li key={`a-${entry.key}`} className="wrap-anywhere"><Badge variant="success">Added</Badge> <span className="font-semibold">{keyLabel(entry.key)}</span>: {entry.after || "—"}</li>)}
        {diff.changed.map((entry) => <li key={`c-${entry.key}`} className="wrap-anywhere"><Badge variant="warning">Changed</Badge> <span className="font-semibold">{keyLabel(entry.key)}</span>: <span className="line-through text-ink/50">{entry.before || "—"}</span> → {entry.after || "—"}</li>)}
        {diff.removed.map((entry) => <li key={`r-${entry.key}`} className="wrap-anywhere"><Badge variant="error">Removed</Badge> <span className="font-semibold">{keyLabel(entry.key)}</span>: <span className="line-through text-ink/50">{entry.before || "—"}</span></li>)}
      </ul>
    </div>
  );
}

/** Diff of a guideline against the previous published version (used in the guideline publish view). */
export function GuidelineDiff({ guidelineUid }: { guidelineUid: string }) {
  const load = useCallback((signal: AbortSignal) => getGuidelineDiff(guidelineUid, signal), [guidelineUid]);
  const diff = useBillingQuery(load);
  if (!diff.data) return <QueryFeedback {...diff} />;
  return <VersionDiffView diff={diff.data} keyLabel={guidelineDiffKey} />;
}

/**
 * Parses one term per line: TYPE = value, optionally "| amount CUR" for EXPENSE_CAP, BUDGET_AMOUNT and
 * RECEIPT_THRESHOLD, optionally "# source reference".
 */
function parseTerms(text: string): ClientPackTerm[] {
  return text.split("\n").map((line) => line.trim()).filter((line) => line && !line.startsWith("//")).map((line) => {
    const [body, source] = line.split("#").map((part) => part.trim());
    const [typed, money] = body.split("|").map((part) => part.trim());
    const at = typed.indexOf("=");
    if (at < 0) throw new Error(`"${line}" needs TYPE = value`);
    const type = typed.slice(0, at).trim().toUpperCase() as ClientPackTermType;
    const value = typed.slice(at + 1).trim() || null;
    const [amount, currency] = money ? money.split(/\s+/) : [];
    return { type, value, amount: amount ? Number(amount) : null, currency: currency ?? null, sourceReference: source || null };
  });
}

/** One term as a line of the draft box: TYPE = value | amount CUR # source. */
function termLine(term: ClientPackTerm): string {
  const money = term.amount != null && term.currency ? ` | ${term.amount} ${term.currency}` : "";
  return `${term.type} = ${term.value ?? ""}${money}${term.sourceReference ? ` # ${term.sourceReference}` : ""}`;
}

/**
 * The draft box filled from the published guideline: the latest pack's terms the guideline does not restate, then
 * the guideline's terms, then each required term the guideline is silent on as a commented line to state.
 */
function guidelineDraftText(proposal: GuidelineTermsProposal, latest: ClientPackTerm[]): string {
  const fromGuideline = new Set(proposal.terms.map((entry) => entry.term.type));
  const kept = latest.filter((term) => !fromGuideline.has(term.type)).map(termLine);
  const given = proposal.terms.map((entry) => termLine(entry.term));
  const stated = new Set(latest.map((term) => term.type));
  const unstated = proposal.unstatedRequired.filter((type) => !stated.has(type))
    .map((type) => `// ${type} = NONE   (guideline v${proposal.guidelineVersion} says nothing: state a value, or NONE, and remove the //)`);
  return [...kept, ...given, ...unstated].join("\n");
}

/** Four-eyes client packs: draft (PREFLIGHT_WRITE), review the term diff, publish by a different user (PREFLIGHT_PUBLISH). */
export function ClientPackDrafts({ clients }: { clients: ReturnType<typeof useBillingClients> }) {
  const { user } = useAuth();
  const canWrite = usePermission(PERMISSIONS.PREFLIGHT_WRITE);
  const canPublish = usePermission(PERMISSIONS.PREFLIGHT_PUBLISH);
  const [client, setClient] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [termsText, setTermsText] = useState("");
  const [proposal, setProposal] = useState<GuidelineTermsProposal | null>(null);
  const action = useBillingAction();
  const fill = useBillingAction();
  // One loader pair per (client, refresh) generation: bumping `refresh` hands useBillingQuery new
  // loaders, which refetches both lists.
  const loaders = useMemo(() => ({
    generation: refresh,
    drafts: (signal: AbortSignal) => client ? listClientPackDrafts(client, signal) : Promise.resolve([]),
    packs: (signal: AbortSignal) => client ? listClientPacks(client, signal) : Promise.resolve([]),
  }), [client, refresh]);
  const drafts = useBillingQuery(loaders.drafts);
  const packs = useBillingQuery(loaders.packs);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const target = event.currentTarget;
    void action.run(async () => {
      const terms = parseTerms(String(form.get("terms") ?? ""));
      await apiClient.post("/api/v1/preflight/client-packs/drafts", { clientProfileUid: client, terms, note: String(form.get("note") ?? "") || null });
      target.reset();
      setTermsText("");
      setProposal(null);
      setRefresh((value) => value + 1);
    });
  }

  return (
    <section aria-label="Client packs" className="space-y-4 border-t border-border pt-5">
      <h3 className="text-sm font-bold text-ink">Client packs</h3>
      <p className="text-xs text-ink/60">One user drafts a client pack; a different user reviews the term-by-term changes and publishes it as the next version.</p>
      <ClientField clients={clients} value={client} onChange={(value) => { setClient(value); setTermsText(""); setProposal(null); }} />
      {client && <>
        <p className="text-xs text-ink/70">Published: {packs.data?.length ? packs.data.map((pack) => `v${pack.version}`).join(", ") : "none yet"}</p>
        {canWrite && <form onSubmit={submit} className="space-y-2">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <label className={labelClassName} htmlFor="client-pack-terms">New draft terms (one per line: TYPE = value | amount CUR # source)</label>
            <Button type="button" variant="secondary" disabled={fill.busy} onClick={() => void fill.run(async () => {
              const next = await getGuidelineTerms(client);
              if (!next.guidelineUid) throw new Error("This client has no published guideline to fill from.");
              if (next.terms.length === 0) throw new Error(`Guideline v${next.guidelineVersion} has no obligations a client-pack term can check.`);
              setProposal(next);
              setTermsText(guidelineDraftText(next, packs.data?.[0]?.terms ?? []));
            })}>{fill.busy ? "Reading guideline…" : "Fill from guideline"}</Button>
          </div>
          <ActionError message={fill.error} />
          {proposal && <GuidelineFillNote proposal={proposal} />}
          <textarea id="client-pack-terms" name="terms" required rows={proposal ? 14 : 6} value={termsText} onChange={(event) => setTermsText(event.target.value)} className="w-full rounded-xl border border-border bg-surface p-3 font-mono text-xs" placeholder={"BILLING_INCREMENT_HOURS = 0.1 # OCG 3.3\nEXPENSE_CAP = hotel | 150 GBP # OCG 6.2\nGRADES_NOT_ALLOWED = NONE"} />
          <input name="note" placeholder="Note (optional)" className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm" />
          <Button type="submit" variant="secondary" disabled={action.busy}>Save draft</Button>
        </form>}
        <ActionError message={action.error} />
        <QueryFeedback {...drafts} />
        {drafts.data?.length === 0 && <EmptyNote>No client pack drafts for this client.</EmptyNote>}
        <ul className="space-y-3">
          {drafts.data?.map((draft) => <DraftRow key={draft.uid} draft={draft} canPublish={canPublish} self={draft.draftedBy === user?.id} busy={action.busy}
            onPublish={() => void action.run(async () => { await publishClientPackDraft(draft.uid); setRefresh((value) => value + 1); })} />)}
        </ul>
      </>}
    </section>
  );
}

function GuidelineFillNote({ proposal }: { proposal: GuidelineTermsProposal }) {
  const obligations = proposal.terms.reduce((sum, entry) => sum + entry.obligations, 0);
  return (
    <div className={`${insetClassName} space-y-2 text-xs text-ink/75`} role="status">
      <p><span className="font-semibold text-ink">Filled from guideline v{proposal.guidelineVersion}:</span> {proposal.terms.length} terms covering {obligations} obligations. Once a pack with these terms is published, Preflight checks them on every invoice instead of asking for a manual review. Check each line before saving.</p>
      {proposal.manual.length > 0 && <details>
        <summary className="cursor-pointer font-semibold text-ink">{proposal.manual.length} obligations stay manual review</summary>
        <ul className="mt-2 space-y-1">
          {proposal.manual.map((item, index) => <li key={index} className="wrap-anywhere">{item.clause ? <span className="font-semibold text-ink">cl. {item.clause} </span> : null}{item.clause && item.text.startsWith(`${item.clause} `) ? item.text.slice(item.clause.length + 1) : item.text}</li>)}
        </ul>
      </details>}
    </div>
  );
}

function DraftRow({ draft, canPublish, self, busy, onPublish }: { draft: ClientPackDraft; canPublish: boolean; self: boolean; busy: boolean; onPublish: () => void }) {
  const load = useCallback((signal: AbortSignal) => getClientPackDraftDiff(draft.uid, signal), [draft.uid]);
  const diff = useBillingQuery(load);
  return (
    <li className="space-y-2 rounded-2xl border border-border p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-ink">Draft on v{draft.baseVersion} · {formatDateTime(draft.draftedAt)} <StatusBadge status={draft.status} /></span>
        {draft.status === "PENDING" && canPublish && (self
          ? <p className={helpClassName}>Another authorised user must publish this draft.</p>
          : <Button variant="secondary" disabled={busy} onClick={onPublish}>Publish as v{draft.baseVersion + 1}</Button>)}
        {draft.status === "STALE" && <p className={helpClassName}>A newer version was published after this draft; redraft it.</p>}
        {draft.status === "PUBLISHED" && <p className={helpClassName}>Published as v{draft.publishedVersion}.</p>}
      </div>
      {draft.note && <p className="text-xs text-ink/70">{draft.note}</p>}
      {diff.data ? <VersionDiffView diff={diff.data} /> : <QueryFeedback {...diff} />}
    </li>
  );
}
