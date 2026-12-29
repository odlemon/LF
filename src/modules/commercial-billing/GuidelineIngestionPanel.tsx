"use client";

import { clauseLabel } from "./guidelineLabels";
import { useCallback, useState } from "react";
import type { ChangeEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Drawer } from "@/components/ui/Drawer";
import type { BadgeVariant } from "@/components/ui/Badge";
import { Input, Textarea } from "@/components/ui/Input";
import {
  createDraftFromSuggestions, decideSuggestion, getGuidelineLineage, getIngestionRun, listIngestionRuns, startIngestionRun,
} from "@/lib/api/modules/guideline-ingestion.api";
import { listGuidelineSourceDocuments, uploadGuidelineSourceDocument } from "@/lib/api/modules/preflight.api";
import {
  ActionError, Button, ClientField, Detail, EmptyNote, Field, QueryFeedback, SelectField, fileInputClassName, helpClassName, humanLabel,
  insetClassName, labelClassName, useBillingAction, useBillingClients, useLazyBillingQuery,
} from "./billing-ui";
import type {
  DecisionAction, IngestionPage, IngestionRunDetail, IngestionStage, PageTextState, StageStatus, Suggestion,
} from "./guideline-ingestion.types";
import { PersonName } from "./PersonName";
import { RiskRegisterPanel } from "./RiskRegisterPanel";
import { RULE_KINDS } from "./preflight.types";
import type { RuleKind } from "./preflight.types";
import { formatDateTime, formatCount } from "@/lib/utils/format";
import { SkeletonInline } from "@/components/ui/Skeleton";
import { useAuth } from "@/hooks/useAuth";
import { PERMISSIONS, hasPermission } from "@/lib/utils/permissions";

/*
 * R11/R12: staged extraction of a retained guideline PDF into rule SUGGESTIONS. Nothing here is authoritative:
 * every suggestion needs a reviewer decision, accepted suggestions become a DRAFT guideline, and publishing stays
 * the separate guideline action performed by a different user.
 */

const STAGE_VARIANTS: Record<StageStatus, BadgeVariant> = { COMPLETED: "success", WARNING: "warning", SKIPPED: "neutral", DENIED: "neutral", FAILED: "error" };
const PAGE_VARIANTS: Record<PageTextState, BadgeVariant> = {
  TEXT_LAYER: "success", OCR_TEXT: "info", NEEDS_OCR: "warning", OCR_UNAVAILABLE: "warning", OCR_LOW_QUALITY: "warning", UNSUPPORTED: "error", BLANK: "neutral",
};
const PAGE_LABELS: Record<PageTextState, string> = {
  TEXT_LAYER: "Text layer", OCR_TEXT: "OCR text", NEEDS_OCR: "Needs OCR", OCR_UNAVAILABLE: "OCR unavailable",
  OCR_LOW_QUALITY: "OCR low quality", UNSUPPORTED: "Unsupported", BLANK: "Blank",
};
const TYPE_LABELS: Record<Suggestion["type"], string> = {
  RULE: "Suggested rule", CONFLICT: "Conflicting sources", UNMAPPED_CLAUSE: "Unmapped clause", UNMAPPED_PAGE: "Unreadable page",
};

function percent(value: number | null | undefined) {
  return value == null ? "n/a" : `${Math.round(value * 100)}%`;
}

export function GuidelineIngestionPanel({ clients, canWrite, onDraftCreated, initialRunUid }: {
  clients: ReturnType<typeof useBillingClients>;
  canWrite: boolean;
  onDraftCreated: () => void;
  /** Opens this reading directly (linked from Billing controls). */
  initialRunUid?: string;
}) {
  const [pickedClientUid, setClientUid] = useState("");
  const [pickedDocumentUid, setDocumentUid] = useState("");
  const [runUid, setRunUid] = useState(initialRunUid ?? "");
  const [open, setOpen] = useState(!!initialRunUid);
  const [refreshKey, setRefreshKey] = useState(0);
  const action = useBillingAction();
  const uploadAction = useBillingAction();
  const [uploadedNotice, setUploadedNotice] = useState<string>();
  // Fetchers must be stable: useLazyBillingQuery reloads whenever its fetcher identity changes, so inline arrows never settle.
  const loadDetail = useCallback((signal: AbortSignal) => getIngestionRun(runUid, signal), [runUid]);
  const detail = useLazyBillingQuery(!!runUid, loadDetail, refreshKey);
  // A reading opened from a link (Billing controls) has no client or PDF picked yet: take both from the reading itself,
  // so the fields match what is on screen instead of reading "Choose a client first".
  const openedRun = detail.data && detail.data.run.uid === runUid ? detail.data.run : null;
  const clientUid = pickedClientUid || openedRun?.clientProfileUid || "";
  const documentUid = pickedDocumentUid || openedRun?.sourceDocumentUid || "";
  const loadDocuments = useCallback((signal: AbortSignal) => listGuidelineSourceDocuments(clientUid, signal), [clientUid]);
  const loadRuns = useCallback((signal: AbortSignal) => listIngestionRuns(documentUid, clientUid, signal), [documentUid, clientUid]);
  const documents = useLazyBillingQuery(!!clientUid, loadDocuments, refreshKey);
  const runs = useLazyBillingQuery(!!clientUid && !!documentUid, loadRuns, refreshKey);
  const reload = () => setRefreshKey((value) => value + 1);

  const uploadDisabledReason = !canWrite ? "Your role can read retained PDFs but cannot upload them."
    : !clientUid ? "Choose a client first."
      : undefined;

  function uploadPdf(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file || !clientUid) return;
    setUploadedNotice(undefined);
    void uploadAction.run(async () => {
      const uploaded = await uploadGuidelineSourceDocument(clientUid, file);
      setDocumentUid(uploaded.uid);
      setRunUid("");
      setUploadedNotice(`${uploaded.originalFileName} PDF validated · ${formatCount(uploaded.pageCount, "page")}. Run extraction to read it.`);
      reload();
    });
  }

  return (
    <section aria-label="Guideline rule extraction" className="min-w-0 border-t border-border">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-ink">Extract rules from a guideline PDF</h3>
          <p className="mt-0.5 text-xs text-ink/60">Read a client&apos;s guideline PDF into suggested rules, each cited to its page and clause.</p>
        </div>
        <Button variant="secondary" aria-haspopup="dialog" onClick={() => setOpen(true)}>Extract rules</Button>
      </div>
      <Drawer
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Extract rules from a guideline PDF"
        description="Suggestions are not rules until you decide them; another user publishes the draft."
        size="2xl"
      >
      <div className="space-y-4">
        <p className={helpClassName}>
          Lysp reads the retained PDF page by page, records which pages have a usable text layer, and proposes rules with a page, clause and verbatim quote.
          Suggestions are not rules: each one needs your decision, accepted ones become a draft guideline, and another user publishes it.
          No AI model is called unless the client&apos;s AI policy permits it.
        </p>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <ClientField clients={clients} value={clientUid} onChange={(next) => { setClientUid(next); setDocumentUid(""); setRunUid(""); setUploadedNotice(undefined); }} />
          <SelectField
            label="Source PDF"
            value={documentUid}
            disabled={!clientUid || documents.loading}
            hint={!clientUid ? "Choose a client first."
              : documents.loading ? <SkeletonInline label="Loading this client's retained PDFs" className="w-48" />
                : documents.data?.length === 0 ? "No retained PDFs for this client yet. Upload one below."
                  : undefined}
            placeholder={documents.data?.length === 0 ? "No PDFs uploaded for this client" : "Choose a retained PDF"}
            onChange={(next) => { setDocumentUid(next); setRunUid(""); }}
            options={(documents.data ?? []).map((document) => ({
              value: document.uid, label: document.originalFileName, description: formatCount(document.pageCount, "page"),
            }))}
          />
          <Field
            label="Upload a guideline PDF"
            className="sm:col-span-2"
            hint={uploadDisabledReason ?? "PDFs are validated on upload and then listed in Source PDF above."}
          >
            <Input type="file" accept="application/pdf,.pdf" className={fileInputClassName} disabled={!!uploadDisabledReason || uploadAction.busy} onChange={uploadPdf} />
          </Field>
          <div className="sm:col-span-2 space-y-2">
            <ActionError message={uploadAction.error} />
            {uploadAction.busy && <p role="status" className="text-sm text-ink/60">Uploading PDF…</p>}
            {uploadedNotice && <p role="status" className="text-sm font-semibold text-ink/75">{uploadedNotice}</p>}
          </div>
        </div>
        {documents.error && <QueryFeedback loading={false} error={documents.error} reload={reload} />}
        {documentUid && <div className="flex flex-wrap items-center gap-3">
          {canWrite && <Button disabled={action.busy} onClick={() => void action.run(async () => {
            const created = await startIngestionRun(documentUid, clientUid);
            setRunUid(created.run.uid);
            reload();
          })}>{action.busy ? "Extracting…" : "Run extraction"}</Button>}
          {!!runs.data?.length && <SelectField
            className="min-w-0 flex-1"
            label="Extraction run"
            value={runUid}
            placeholder="Open an earlier run"
            onChange={setRunUid}
            options={runs.data.map((run) => ({
              value: run.uid,
              label: `${formatDateTime(run.startedAt)} · ${run.suggestionCount} suggestions`,
              description: `${run.openCount} awaiting review · ${humanLabel(run.documentQuality)}`,
            }))}
          />}
        </div>}
        <ActionError message={action.error} />
        {runUid && <QueryFeedback loading={detail.loading && !detail.data} error={detail.error} reload={reload} />}
        {runUid && detail.data && detail.data.run.uid === runUid && (
          <RunDetail detail={detail.data} canWrite={canWrite} onChanged={reload} onDraftCreated={() => { reload(); onDraftCreated(); }} />
        )}
      </div>
      </Drawer>
    </section>
  );
}

function RunDetail({ detail, canWrite, onChanged, onDraftCreated }: {
  detail: IngestionRunDetail; canWrite: boolean; onChanged: () => void; onDraftCreated: () => void;
}) {
  const { run, stages, pages, suggestions } = detail;
  const draftable = suggestions.filter((suggestion) => suggestion.decision?.finalRule && !suggestion.draftedGuidelineUid);
  // Reviewers need the outcome and anything that went wrong; the pipeline's internals are for audit.
  const outcome = [...stages].reverse().find((stage) => stage.name === "SUGGEST") ?? stages[stages.length - 1];
  const failed = stages.filter((stage) => stage.status === "FAILED");
  // Fingerprints, versions, engines and the stage-by-stage pipeline are for the Lysp team only.
  const { user } = useAuth();
  const lyspTeam = !!user && hasPermission(user.permissions, PERMISSIONS.USAGE_CROSS_FIRM_READ);
  return (
    <div className="space-y-4">
      <div className={`${insetClassName} grid min-w-0 gap-3 text-sm sm:grid-cols-4`}>
        <Detail label="Document">
          {run.sourceFileName}
          <span className="mt-1 block">
            <StateBadge label={run.digestVerified ? "Original verified" : "Not verified"} variant={run.digestVerified ? "success" : "error"} />
          </span>
        </Detail>
        <Detail label="Text quality"><StateBadge label={humanLabel(run.documentQuality)} variant={run.documentQuality === "FULL_TEXT" ? "success" : run.documentQuality === "PARTIAL" ? "warning" : "error"} /></Detail>
        <Detail label="AI policy">{humanLabel(run.aiPolicyOutcome)}{run.aiDenialReason ? ` (${humanLabel(run.aiDenialReason)})` : ""}</Detail>
        <Detail label="Started by"><PersonName uid={run.startedBy} /></Detail>
      </div>
      {outcome && <p className="text-sm text-ink"><span className="font-semibold">Outcome:</span> <span className="text-ink/75">{outcome.detail}</span></p>}
      {failed.length > 0 && <StageList stages={failed} title="What failed" />}
      {lyspTeam && <details className="group rounded-2xl border border-border/70 px-4 py-3">
        <summary className="cursor-pointer text-xs font-bold text-ink/70 hover:text-ink">Technical details · Lysp team only</summary>
        <div className="mt-3 space-y-4">
          <div className="grid min-w-0 gap-3 text-sm sm:grid-cols-3">
            <Detail label="SHA-256 of the original"><span className="font-mono text-xs wrap-anywhere">{run.sourceSha256}</span></Detail>
            <Detail label="Versions"><span className="wrap-anywhere text-xs">{run.pipelineVersion} · {run.chunkerVersion} · {run.extractorVersion}</span></Detail>
            <Detail label="OCR engine and model calls"><span className="wrap-anywhere text-xs">{run.ocrEngine} · <span className="tabular-nums">{run.modelCalls}</span> model calls</span></Detail>
          </div>
          <StageList stages={stages} />
          <PageList pages={pages} />
        </div>
      </details>}
      <div className="space-y-3">
        <p className={labelClassName}>Suggestions ({suggestions.length})</p>
        {suggestions.length === 0 && <EmptyNote>No suggestions. Check the page states above: pages without usable text cannot produce rules.</EmptyNote>}
        <ul className="space-y-3">
          {suggestions.map((suggestion) => <SuggestionCard key={suggestion.uid} suggestion={suggestion} canWrite={canWrite} onDecided={onChanged} />)}
        </ul>
      </div>
      {canWrite && <DraftForm runUid={run.uid} count={draftable.length} onCreated={onDraftCreated} />}
      <RiskRegisterPanel runUid={run.uid} canWrite={canWrite} />
    </div>
  );
}

function StateBadge({ label, variant }: { label: string; variant: BadgeVariant }) {
  return <Badge variant={variant}>{label}</Badge>;
}

/** A 64-character digest in a stage note reads as a short prefix; the full value stays in the title. */
function shortenDigests(text: string) {
  return text.replace(/\b(?:sha256 )?([0-9a-f]{64})\b/gi, (_, hex: string) => `fingerprint ${hex.slice(0, 12)}…`);
}

function StageList({ stages, title = "Stages" }: { stages: IngestionStage[]; title?: string }) {
  return (
    <div className="space-y-2">
      <p className={labelClassName}>{title}</p>
      <ol className="space-y-2">
        {stages.map((stage, index) => (
          <li key={`${stage.name}-${index}`} className="flex min-w-0 flex-wrap items-start gap-x-3 gap-y-1 text-sm">
            <span className="w-36 shrink-0 font-semibold text-ink">{humanLabel(stage.name)}</span>
            <StateBadge label={humanLabel(stage.status)} variant={STAGE_VARIANTS[stage.status] ?? "neutral"} />
            <span title={stage.detail} className="min-w-0 basis-full text-xs text-ink/70 wrap-anywhere sm:basis-auto sm:flex-1">{shortenDigests(stage.detail)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function PageList({ pages }: { pages: IngestionPage[] }) {
  return (
    <div className="space-y-2">
      <p className={labelClassName}>Pages ({pages.length})</p>
      <ul className="grid min-w-0 gap-2 sm:grid-cols-2">
        {pages.map((page) => (
          <li key={page.pageNumber} className={`${insetClassName} space-y-1 text-sm`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold tabular-nums text-ink">Page {page.pageNumber}</span>
              <StateBadge label={PAGE_LABELS[page.quality] ?? page.quality} variant={PAGE_VARIANTS[page.quality] ?? "neutral"} />
            </div>
            <p className="text-xs text-ink/60 tabular-nums">
              {page.textChars} characters{page.hasImages ? " · has images" : ""}{page.ocrConfidence != null ? ` · OCR confidence ${percent(page.ocrConfidence)}` : ""}
            </p>
            {page.note && <p className="text-xs text-ink/70 wrap-anywhere">{page.note}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function CitationBlock({ suggestion }: { suggestion: Pick<Suggestion, "citation"> }) {
  const { citation } = suggestion;
  return (
    <div className="space-y-1 text-xs text-ink/70">
      <p className="wrap-anywhere">
        {citation.fileName} · page <span className="tabular-nums">{citation.pageNumber}</span>
        {citation.clauseRef ? ` · clause ${citation.clauseRef}` : ""}
        {citation.textSource === "OCR" ? " · from OCR text" : ""}
        {citation.quote ? (citation.quoteVerified ? " · quote verified on page" : " · quote NOT verified") : ""}
      </p>
      {citation.quote && <blockquote className="border-l-2 border-ink/30 pl-3 text-ink/80 wrap-anywhere">&ldquo;{citation.quote}&rdquo;</blockquote>}
    </div>
  );
}

function ruleText(rule: Suggestion["proposed"]) {
  if (!rule) return "";
  const parts = [humanLabel(rule.ruleKind)];
  if (rule.taskCode) parts.push(rule.taskCode);
  const level = rule.ruleKind === "HOURLY_RATE_CAP" ? rule.parameters?.timekeeperClass : undefined;
  if (level && level !== "all") parts.push(level.charAt(0).toUpperCase() + level.slice(1));
  if (rule.rateCap != null) parts.push(`${rule.currency ?? ""} ${rule.rateCap}`.trim());
  return parts.join(" · ");
}

function SuggestionCard({ suggestion, canWrite, onDecided }: { suggestion: Suggestion; canWrite: boolean; onDecided: () => void }) {
  const decided = suggestion.decision;
  return (
    <li className={`${insetClassName} space-y-3 text-sm`}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={suggestion.type === "CONFLICT" ? "error" : suggestion.type === "RULE" ? "primary" : "warning"}>{TYPE_LABELS[suggestion.type]}</Badge>
        {suggestion.category && <Badge>{humanLabel(suggestion.category)}</Badge>}
        <span className="text-xs tabular-nums text-ink/60">confidence {percent(suggestion.confidence)}</span>
        <span className="text-xs text-ink/60">{suggestion.source === "MODEL" ? "Suggested by AI · check it" : "Read from the clause wording"}</span>
      </div>
      {suggestion.proposed && <div className="min-w-0">
        <p className="font-semibold text-ink wrap-anywhere">{suggestion.proposed.summary}</p>
        <p className="text-xs text-ink/60">Would draft as: {ruleText(suggestion.proposed)}</p>
      </div>}
      <CitationBlock suggestion={suggestion} />
      {suggestion.type === "CONFLICT" && <ol className="space-y-2">
        {suggestion.alternatives.map((alternative, index) => (
          <li key={index} className="rounded-2xl border border-border p-3">
            <p className="text-xs font-bold text-ink">Option {index + 1}: {alternative.rule.summary}</p>
            <CitationBlock suggestion={alternative} />
          </li>
        ))}
      </ol>}
      {suggestion.note && <p className={helpClassName}>{suggestion.note}</p>}
      {decided ? (
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink/70">
          <Badge variant={decided.action === "REJECT" ? "neutral" : decided.action === "ACKNOWLEDGE" ? "info" : "success"}>{humanLabel(decided.action)}</Badge>
          <span>by <PersonName uid={decided.decidedBy} /> · {formatDateTime(decided.decidedAt)}</span>
          {decided.reason && <span className="basis-full wrap-anywhere">Reason: {decided.reason}</span>}
          {decided.finalRule && <span className="basis-full wrap-anywhere">Draft rule: {humanLabel(decided.finalRule.ruleKind)} · {clauseLabel(decided.finalRule.sourceClause)}</span>}
          {suggestion.draftedGuidelineUid && <span className="basis-full">Included in a draft guideline.</span>}
        </div>
      ) : canWrite ? <DecisionForm suggestion={suggestion} onDecided={onDecided} /> : <p className={helpClassName}>Awaiting review.</p>}
    </li>
  );
}

function actionsFor(suggestion: Suggestion): { value: DecisionAction; label: string }[] {
  switch (suggestion.type) {
    case "RULE": return [
      { value: "ACCEPT", label: "Accept" }, { value: "EDIT_AND_ACCEPT", label: "Edit, then accept" }, { value: "REJECT", label: "Reject" },
    ];
    case "CONFLICT": return [{ value: "RESOLVE_CONFLICT", label: "Choose a source" }, { value: "REJECT", label: "Reject" }];
    case "UNMAPPED_CLAUSE": return [
      { value: "EDIT_AND_ACCEPT", label: "Write a rule for it" }, { value: "ACKNOWLEDGE", label: "Acknowledge, no rule" }, { value: "REJECT", label: "Reject" },
    ];
    case "UNMAPPED_PAGE": return [{ value: "ACKNOWLEDGE", label: "Acknowledge" }, { value: "REJECT", label: "Reject" }];
  }
}

function DecisionForm({ suggestion, onDecided }: { suggestion: Suggestion; onDecided: () => void }) {
  const options = actionsFor(suggestion);
  const proposed = suggestion.proposed;
  const [decision, setDecision] = useState<DecisionAction>(options[0].value);
  const [reason, setReason] = useState("");
  const [chosen, setChosen] = useState("");
  const [kind, setKind] = useState<RuleKind>(proposed?.ruleKind ?? "MANUAL_REVIEW_REQUIRED");
  const [taskCode, setTaskCode] = useState(proposed?.taskCode ?? "");
  const [rateCap, setRateCap] = useState(proposed?.rateCap != null ? String(proposed.rateCap) : "");
  const [currency, setCurrency] = useState(proposed?.currency ?? "");
  const [clause, setClause] = useState("");
  const action = useBillingAction();
  const editing = decision === "EDIT_AND_ACCEPT";
  const reasonRequired = decision !== "ACCEPT" || suggestion.source === "MODEL" || suggestion.confidence < 0.6
    || suggestion.citation.textSource === "OCR" || !suggestion.citation.quoteVerified;

  return (
    <form className="space-y-3 border-t border-border pt-3" onSubmit={(event) => {
      event.preventDefault();
      void action.run(async () => {
        await decideSuggestion(suggestion.uid, {
          action: decision,
          reason: reason.trim() || undefined,
          chosenAlternative: decision === "RESOLVE_CONFLICT" && chosen !== "" ? Number(chosen) : undefined,
          edit: editing ? {
            ruleKind: kind,
            taskCode: taskCode.trim() || undefined,
            rateCap: rateCap.trim() ? Number(rateCap) : undefined,
            currency: currency.trim() || undefined,
            sourceClause: clause.trim() || undefined,
          } : undefined,
        });
        onDecided();
      });
    }}>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <SelectField label="Decision" value={decision} onChange={(next) => setDecision(next as DecisionAction)} options={options} />
        {decision === "RESOLVE_CONFLICT" && <SelectField
          label="Source to keep"
          value={chosen}
          placeholder="Choose an option"
          onChange={setChosen}
          options={suggestion.alternatives.map((alternative, index) => ({
            value: String(index), label: `Option ${index + 1}`, description: `${alternative.citation.fileName} p${alternative.citation.pageNumber}`,
          }))}
        />}
      </div>
      {editing && <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <SelectField label="Rule kind" value={kind} onChange={(next) => setKind(next as RuleKind)} options={RULE_KINDS.map((value) => ({ value, label: humanLabel(value) }))} />
        {kind === "BLOCKED_TASK_CODE" && <Field label="Task code"><Input value={taskCode} onChange={(event) => setTaskCode(event.target.value)} placeholder="L120" /></Field>}
        {kind === "HOURLY_RATE_CAP" && <>
          <Field label="Rate cap"><Input inputMode="decimal" value={rateCap} onChange={(event) => setRateCap(event.target.value)} /></Field>
          <Field label="Currency"><Input value={currency} maxLength={3} onChange={(event) => setCurrency(event.target.value.toUpperCase())} placeholder="USD" /></Field>
        </>}
        {kind === "RATE_ADJUSTMENT_BASIS" && <div role="note" className="rounded-2xl border border-border bg-field/40 p-3 text-sm text-ink/70 sm:col-span-2">
          <strong className="mb-1 block text-ink">Rate calculation source</strong>
          <p>This source explains how to compare an adjusted fee with the agreed rate. The numeric cap still comes from the rate agreement; this source adds citation and does not create a separate invoice hold.</p>
        </div>}
        <Field label="Source clause text" className="sm:col-span-2" hint="Optional. Defaults to the cited clause and summary.">
          <Input value={clause} onChange={(event) => setClause(event.target.value)} />
        </Field>
      </div>}
      <Field label={reasonRequired ? "Reason (required)" : "Reason (optional)"} hint={reasonRequired && decision === "ACCEPT" ? "This suggestion is low-confidence, model-sourced, OCR-sourced or unverified, so accepting it needs a reason." : undefined}>
        <Textarea rows={2} value={reason} required={reasonRequired} onChange={(event) => setReason(event.target.value)} />
      </Field>
      <ActionError message={action.error} />
      <Button type="submit" variant="secondary" disabled={action.busy || (decision === "RESOLVE_CONFLICT" && chosen === "")}>Record decision</Button>
    </form>
  );
}

function DraftForm({ runUid, count, onCreated }: { runUid: string; count: number; onCreated: () => void }) {
  const [effectiveFrom, setEffectiveFrom] = useState("");
  const [effectiveTo, setEffectiveTo] = useState("");
  const [created, setCreated] = useState<string>();
  const action = useBillingAction();
  return (
    <form className={`${insetClassName} space-y-3`} onSubmit={(event) => {
      event.preventDefault();
      void action.run(async () => {
        const guideline = await createDraftFromSuggestions(runUid, { effectiveFrom, effectiveTo: effectiveTo || undefined });
        setCreated(`Draft guideline v${guideline.version} created with ${guideline.rules.length} rules. Another authorised user must publish it.`);
        onCreated();
      });
    }}>
      <p className="text-sm font-semibold text-ink">Create a draft guideline from <span className="tabular-nums">{count}</span> accepted suggestion{count === 1 ? "" : "s"}</p>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <Field label="Effective from"><Input type="date" required value={effectiveFrom} onChange={(event) => setEffectiveFrom(event.target.value)} /></Field>
        <Field label="Effective to (optional)"><Input type="date" value={effectiveTo} onChange={(event) => setEffectiveTo(event.target.value)} /></Field>
      </div>
      <ActionError message={action.error} />
      {created && <p role="status" className="text-sm font-semibold text-ink">{created}</p>}
      <Button type="submit" disabled={action.busy || count === 0}>Create draft</Button>
    </form>
  );
}

/** Rule lineage for one guideline: reviewer decision, extraction run and the cited page of the retained source. */
export function GuidelineLineage({ guidelineUid }: { guidelineUid: string }) {
  const [open, setOpen] = useState(false);
  const loadLineage = useCallback((signal: AbortSignal) => getGuidelineLineage(guidelineUid, signal), [guidelineUid]);
  const lineage = useLazyBillingQuery(open, loadLineage, 0);
  return (
    <details className="text-ink/80" onToggle={(event) => setOpen((event.target as HTMLDetailsElement).open)}>
      <summary className="w-fit cursor-pointer rounded-md text-xs font-bold text-ink/70 hover:text-ink">Extraction lineage</summary>
      <div className="mt-3 space-y-2">
        <QueryFeedback loading={lineage.loading} error={lineage.error} reload={() => setOpen(true)} />
        {lineage.data?.length === 0 && <p className={helpClassName}>These rules were drafted by hand, not from an extraction run.</p>}
        <ul className="space-y-2">
          {lineage.data?.map((entry) => (
            <li key={entry.ruleUid} className={`${insetClassName} space-y-1 text-xs`}>
              <p className="font-semibold text-ink">Rule {entry.ruleIndex + 1}: {humanLabel(entry.action)} by <PersonName uid={entry.reviewedBy} /> · {entry.extractorSource === "MODEL" ? "suggested by AI" : "read from the clause wording"}</p>
              <p className="wrap-anywhere text-ink/70">{entry.sourceFileName} · page {entry.pageNumber}{entry.clauseRef ? ` · clause ${entry.clauseRef}` : ""}</p>
              {entry.quote && <p className="wrap-anywhere text-ink/70">&ldquo;{entry.quote}&rdquo;</p>}
              {entry.decisionReason && <p className="wrap-anywhere text-ink/70">Reason: {entry.decisionReason}</p>}
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
