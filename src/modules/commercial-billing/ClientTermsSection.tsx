"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Badge } from "@/components/ui/Badge";
import { Input, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { addClientApprovalRequirement, addClientMissingTermReason } from "@/lib/api/modules/client-coverage.api";
import { CommercialTermsSection } from "./CommercialTermsSection";
import { period } from "./ClientCoverageForms";
import {
  ActionError, Button, EmptyNote, Field, SelectField, fieldText, focusRingClassName, gridClassName, helpClassName, humanLabel,
  labelClassName, useBillingAction,
} from "./billing-ui";
import type {
  ClientApprovalRequirement,
  ClientCoverageDetail,
  ClientCoverageGap,
  ClientMissingTermReason,
  CreateClientApprovalRequirement,
  CreateClientMissingTermReason,
  MissingTermReasonCode,
  MissingTermScope,
} from "./client-coverage.types";
import { PersonName } from "./PersonName";
import { formatDateTime } from "@/lib/utils/format";
import { formatDate as fmtDate } from "@/lib/utils/format";

/* ---------- Shared labels (also used by the Ratebook coverage strip) ---------- */

export const MISSING_REASON_LABELS: Record<MissingTermReasonCode, string> = {
  REQUESTED_AWAITING_CLIENT: "Requested · awaiting client",
  CLIENT_HAS_NO_GUIDELINES: "Client has no guidelines",
  NOT_YET_REQUESTED: "Not yet requested",
  CLIENT_DECLINED_TO_SHARE: "Client declined to share",
  OTHER: "Other",
};

const SCOPE_LABELS: Record<MissingTermScope, string> = {
  GUIDELINES: "Outside-counsel guidelines",
  EBILLING_COVERAGE: "E-billing coverage",
};

const GUIDELINE_REQUEST_LABELS: Record<string, string> = {
  REQUESTED: "Requested",
  SENT: "Sent to client",
  RESPONSE_RECEIVED: "Response received",
  DOCUMENT_RECEIVED: "Document received",
  CLOSED: "Closed",
  CANCELLED: "Cancelled",
};

export function guidelineRequestLabel(status: string) {
  return GUIDELINE_REQUEST_LABELS[status] ?? humanLabel(status);
}

/** "PO required · Pre-bill approval ≥ GBP 25,000" / "No PO or pre-bill approval" / "Not recorded". */
export function approvalRequirementText(item: ClientApprovalRequirement | null | undefined) {
  if (!item) return "Not recorded";
  const parts: string[] = [];
  if (item.poRequired) parts.push(item.poNumber ? `PO required · ${item.poNumber}` : "PO required");
  if (item.prebillApprovalRequired) {
    parts.push(item.approvalThresholdAmount != null && item.approvalThresholdCurrency
      ? `Pre-bill approval ≥ ${item.approvalThresholdCurrency} ${item.approvalThresholdAmount.toLocaleString()}`
      : "Pre-bill approval");
  }
  return parts.length ? parts.join(" · ") : "No PO or pre-bill approval";
}

/** Approval text from the list summary ("PO_REQUIRED, PREBILL_APPROVAL" | "NONE" | "UNKNOWN"). */
export function approvalSummaryText(summary: string) {
  if (!summary || summary === "UNKNOWN") return "Not recorded";
  if (summary === "NONE") return "None";
  return summary.split(",").map((part) => part.trim() === "PO_REQUIRED" ? "PO" : part.trim() === "PREBILL_APPROVAL" ? "Pre-bill" : humanLabel(part.trim())).join(" · ");
}

/** Outline badges for client-record gaps; each links to the client in Clients & coverage when `href` is set. */
export function ClientGapBadges({ gaps, href, emptyLabel = "No coverage gaps" }: { gaps: ClientCoverageGap[]; href?: string; emptyLabel?: string }) {
  if (gaps.length === 0) return <Badge>{emptyLabel}</Badge>;
  return <ul className="flex min-w-0 flex-wrap gap-1.5" aria-label="Coverage gaps">
    {gaps.map((gap) => <li key={gap.code} className="flex min-w-0 max-w-full">
      {href
        ? <Link href={href} title={`Resolve in Clients & coverage: ${gap.label}`} className={`inline-flex max-w-full rounded-full ${focusRingClassName}`}><GapBadge label={gap.label} /></Link>
        : <GapBadge label={gap.label} />}
    </li>)}
  </ul>;
}

function GapBadge({ label }: { label: string }) {
  return <span title={label} className="inline-flex h-6 min-w-0 max-w-full items-center gap-1.5 whitespace-nowrap rounded-full border border-dashed border-ink/40 px-2.5 text-[10px] font-bold uppercase leading-none tracking-wider text-ink/75 transition-colors hover:border-ink hover:text-ink">
    <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full border border-current" /><span className="min-w-0 truncate">{label}</span>
  </span>;
}

/* ---------- Clients & coverage: approval requirements and missing terms ---------- */

export function ClientTermsSection({ clientProfileUid, record, asOf, canWrite, onChanged }: {
  clientProfileUid: string;
  record: ClientCoverageDetail;
  asOf: string;
  canWrite: boolean;
  onChanged: (message?: string) => void;
}) {
  const [approvalForm, setApprovalForm] = useState<"new" | "replace" | null>(null);
  const [reasonScope, setReasonScope] = useState<MissingTermScope | null>(null);
  const guidelinesMissing = record.guidelineCoverageStatus !== "PUBLISHED";
  const ebillingUnknown = record.coverageGaps.some((gap) => gap.code === "EBILLING_COVERAGE_UNKNOWN");
  const current = record.approvalRequirement;

  return <section aria-label="Client terms and coverage gaps" className="min-w-0 space-y-4 border-t border-border pt-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h4 className="text-base font-bold text-ink">Client terms</h4>
        <p className={`mt-1 max-w-3xl ${helpClassName}`}>Approval requirements and the reason any term is missing, as of {asOf}. Every change is a new dated record; earlier records stay in history.</p>
      </div>
      <ClientGapBadges gaps={record.coverageGaps} />
    </div>

    <div className="grid min-w-0 gap-4 xl:grid-cols-2">
      <TermCard
        title="Approval requirements"
        actions={canWrite && (current
          ? <Button variant="secondary" aria-haspopup="dialog" onClick={() => setApprovalForm("replace")}>Replace current</Button>
          : <Button variant="secondary" aria-haspopup="dialog" onClick={() => setApprovalForm("new")}>Record requirements</Button>)}
      >
        {current ? <ApprovalDetails item={current} /> : <EmptyNote>No approval requirements recorded for {asOf}. Preflight cannot warn about a PO or pre-bill approval until they are.</EmptyNote>}
        <ApprovalHistory items={record.approvalRequirementHistory} />
      </TermCard>

      <TermCard title="Missing terms">
        <MissingTermRow
          label={SCOPE_LABELS.GUIDELINES}
          status={guidelinesMissing ? humanLabel(record.guidelineCoverageStatus) : "Published"}
          missing={guidelinesMissing}
          reason={record.missingTermReason}
          canWrite={canWrite}
          onRecord={() => setReasonScope("GUIDELINES")}
        >
          {record.latestGuidelineRequest
            ? <p className="text-xs text-ink/65">Latest guideline request: <strong className="text-ink">{guidelineRequestLabel(record.latestGuidelineRequest.status)}</strong>{record.latestGuidelineRequest.dueOn ? ` · due ${fmtDate(record.latestGuidelineRequest.dueOn)}` : ""}{record.latestGuidelineRequest.open ? "" : " · closed"}</p>
            : <p className="text-xs text-ink/55">No guideline request on record.</p>}
        </MissingTermRow>
        <MissingTermRow
          label={SCOPE_LABELS.EBILLING_COVERAGE}
          status={ebillingUnknown ? "Unknown" : "Recorded"}
          missing={ebillingUnknown}
          reason={record.billingCoverageMissingReason}
          canWrite={canWrite}
          onRecord={() => setReasonScope("EBILLING_COVERAGE")}
        />
        <ReasonHistory items={record.missingTermReasonHistory} />
      </TermCard>
    </div>

    <CommercialTermsSection
      clientProfileUid={clientProfileUid}
      asOf={asOf}
      canWrite={canWrite}
      heading="Commercial terms"
      description="Manual terms with audience flags and document references, alongside terms read from published guidelines."
    />

    <Modal isOpen={approvalForm !== null && canWrite} onClose={() => setApprovalForm(null)} title={approvalForm === "replace" ? "Replace approval requirements" : "Record approval requirements"} size="2xl">
      {approvalForm && <ApprovalForm
        clientProfileUid={clientProfileUid}
        defaults={approvalForm === "replace" ? current : null}
        defaultFrom={asOf}
        onCancel={() => setApprovalForm(null)}
        onSaved={(message) => { setApprovalForm(null); onChanged(message); }}
      />}
    </Modal>
    <Modal isOpen={reasonScope !== null && canWrite} onClose={() => setReasonScope(null)} title={reasonScope ? `Why ${SCOPE_LABELS[reasonScope].toLowerCase()} ${reasonScope === "GUIDELINES" ? "are missing" : "is unknown"}` : ""} size="xl">
      {reasonScope && <ReasonForm
        clientProfileUid={clientProfileUid}
        scope={reasonScope}
        replaces={reasonScope === "GUIDELINES" ? record.missingTermReason : record.billingCoverageMissingReason}
        defaultFrom={asOf}
        onCancel={() => setReasonScope(null)}
        onSaved={(message) => { setReasonScope(null); onChanged(message); }}
      />}
    </Modal>
  </section>;
}

function TermCard({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return <section className="min-w-0 space-y-3 rounded-2xl border border-border bg-field/40 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h5 className="text-sm font-bold text-ink">{title}</h5>{actions}</div>
    {children}
  </section>;
}

function YesNo({ value }: { value: boolean }) {
  return <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
    <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${value ? "bg-ink" : "border border-current"}`} />{value ? "Required" : "Not required"}
  </span>;
}

function ApprovalDetails({ item }: { item: ClientApprovalRequirement }) {
  return <dl className={`${gridClassName} rounded-2xl border border-border bg-surface p-4 text-sm`}>
    <div className="min-w-0"><dt className={labelClassName}>Purchase order</dt><dd className="mt-1"><YesNo value={item.poRequired} />{item.poNumber && <span className="ml-2 font-mono text-xs text-ink/70">{item.poNumber}</span>}</dd></div>
    <div className="min-w-0"><dt className={labelClassName}>Pre-bill client approval</dt><dd className="mt-1"><YesNo value={item.prebillApprovalRequired} />{item.prebillApprovalRequired && item.approvalThresholdAmount != null && <span className="ml-2 text-xs tabular-nums text-ink/70">at or above {item.approvalThresholdCurrency} {item.approvalThresholdAmount.toLocaleString()}</span>}</dd></div>
    {item.approverContact && <div className="min-w-0 sm:col-span-2"><dt className={labelClassName}>Approver</dt><dd className="mt-1 wrap-anywhere">{item.approverContact}</dd></div>}
    <div className="min-w-0"><dt className={labelClassName}>Effective · inclusive</dt><dd className="mt-1 tabular-nums">{period(item.effectiveFrom, item.effectiveTo)}</dd></div>
    <div className="min-w-0"><dt className={labelClassName}>Source</dt><dd className="mt-1 wrap-anywhere">{item.sourceReference || "Not supplied"}</dd></div>
    {item.changeReason && <div className="min-w-0 sm:col-span-2"><dt className={labelClassName}>Change reason</dt><dd className="mt-1 wrap-anywhere">{item.changeReason}</dd></div>}
    <div className="min-w-0 sm:col-span-2"><dt className={labelClassName}>Recorded</dt><dd className="mt-1 wrap-anywhere text-xs text-ink/65"><PersonName uid={item.recordedBy} />{item.recordedAt ? ` · ${formatDateTime(item.recordedAt)}` : ""}</dd></div>
  </dl>;
}

function MissingTermRow({ label, status, missing, reason, canWrite, onRecord, children }: {
  label: string;
  status: string;
  missing: boolean;
  reason: ClientMissingTermReason | null;
  canWrite: boolean;
  onRecord: () => void;
  children?: ReactNode;
}) {
  return <article className="space-y-2 rounded-2xl border border-border bg-surface p-4 text-sm">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0"><p className="font-bold text-ink">{label}</p><p className="mt-0.5 text-xs text-ink/60">Status: {status}</p></div>
      {missing && canWrite && <Button variant="secondary" aria-haspopup="dialog" onClick={onRecord}>{reason ? "Replace reason" : "Record reason"}</Button>}
    </div>
    {missing && (reason
      ? <div className="border-t border-border pt-2">
        <p className="font-semibold text-ink">{MISSING_REASON_LABELS[reason.reasonCode]}</p>
        {reason.note && <p className="mt-1 wrap-anywhere leading-5 text-ink/75">{reason.note}</p>}
        <p className="mt-1 text-xs text-ink/55">{period(reason.effectiveFrom, reason.effectiveTo)} · <PersonName uid={reason.recordedBy} /></p>
      </div>
      : <p className="border-t border-border pt-2 text-xs font-semibold text-ink/70">No reason recorded.</p>)}
    {!missing && <p className="text-xs text-ink/55">Nothing missing at this date.</p>}
    {children}
  </article>;
}

function HistoryDisclosure({ count, children }: { count: number; children: ReactNode }) {
  if (count === 0) return null;
  return <details className="group">
    <summary className={`w-fit cursor-pointer list-none rounded-md text-xs font-bold text-ink/70 hover:text-ink ${focusRingClassName}`}>
      <span aria-hidden="true" className="mr-1 inline-block transition-transform group-open:rotate-90">›</span>History · {count} {count === 1 ? "record" : "records"}
    </summary>
    <ol className="mt-2 space-y-2">{children}</ol>
  </details>;
}

function HistoryItem({ superseded, title, children }: { superseded: boolean; title: ReactNode; children: ReactNode }) {
  return <li className={`rounded-xl border border-border p-3 text-xs ${superseded ? "bg-field/40 text-ink/60" : "bg-surface text-ink/75"}`}>
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold text-ink">{title}</p><Badge>{superseded ? "Superseded" : "Current"}</Badge></div>
    <div className="mt-1 space-y-0.5">{children}</div>
  </li>;
}

function ApprovalHistory({ items }: { items: ClientApprovalRequirement[] }) {
  return <HistoryDisclosure count={items.length}>
    {items.map((item) => <HistoryItem key={item.uid} superseded={Boolean(item.supersededAt)} title={approvalRequirementText(item)}>
      <p className="wrap-anywhere">{period(item.effectiveFrom, item.effectiveTo)}{item.sourceReference ? ` · ${item.sourceReference}` : ""}</p>
      {item.changeReason && <p>Reason: {item.changeReason}</p>}
      <p><PersonName uid={item.recordedBy} />{item.recordedAt ? ` · ${formatDateTime(item.recordedAt)}` : ""}{item.supersededAt ? ` · superseded ${formatDateTime(item.supersededAt)}` : ""}</p>
    </HistoryItem>)}
  </HistoryDisclosure>;
}

function ReasonHistory({ items }: { items: ClientMissingTermReason[] }) {
  return <HistoryDisclosure count={items.length}>
    {items.map((item) => <HistoryItem key={item.uid} superseded={Boolean(item.supersededAt)} title={`${SCOPE_LABELS[item.termScope]} · ${MISSING_REASON_LABELS[item.reasonCode]}`}>
      <p>{period(item.effectiveFrom, item.effectiveTo)}</p>
      {item.note && <p className="wrap-anywhere">{item.note}</p>}
      <p><PersonName uid={item.recordedBy} />{item.recordedAt ? ` · ${formatDateTime(item.recordedAt)}` : ""}{item.supersededAt ? ` · superseded ${formatDateTime(item.supersededAt)}` : ""}</p>
    </HistoryItem>)}
  </HistoryDisclosure>;
}

/* ---------- Forms ---------- */

const YES_NO = [{ value: "true", label: "Required" }, { value: "false", label: "Not required" }];

function ApprovalForm({ clientProfileUid, defaults, defaultFrom, onCancel, onSaved }: {
  clientProfileUid: string;
  defaults: ClientApprovalRequirement | null;
  defaultFrom: string;
  onCancel: () => void;
  onSaved: (message: string) => void;
}) {
  const action = useBillingAction();
  const [poRequired, setPoRequired] = useState(defaults ? String(defaults.poRequired) : "");
  const [prebill, setPrebill] = useState(defaults ? String(defaults.prebillApprovalRequired) : "");
  const replacing = Boolean(defaults);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const amountText = fieldText(form, "approvalThresholdAmount");
    const currency = fieldText(form, "approvalThresholdCurrency").toUpperCase();
    void action.run(async () => {
      if (!poRequired || !prebill) throw new Error("Choose whether a PO and pre-bill approval are required.");
      if ((amountText === "") !== (currency === "")) throw new Error("Enter both a threshold amount and its currency, or neither.");
      const input: CreateClientApprovalRequirement = {
        poRequired: poRequired === "true",
        poNumber: poRequired === "true" ? fieldText(form, "poNumber") || null : null,
        prebillApprovalRequired: prebill === "true",
        approvalThresholdAmount: prebill === "true" && amountText ? Number(amountText) : null,
        approvalThresholdCurrency: prebill === "true" && currency ? currency : null,
        approverContact: fieldText(form, "approverContact") || null,
        effectiveFrom: fieldText(form, "effectiveFrom"),
        effectiveTo: fieldText(form, "effectiveTo") || null,
        sourceReference: fieldText(form, "sourceReference"),
        changeReason: fieldText(form, "changeReason") || null,
        supersedesUid: defaults?.uid ?? null,
      };
      await addClientApprovalRequirement(clientProfileUid, input);
      onSaved(replacing ? "Approval requirements replaced. The previous record stays in history." : "Approval requirements recorded.");
    });
  }

  return <form onSubmit={submit} className="space-y-5">
    <ActionError message={action.error} />
    {replacing && <p className={helpClassName}>Saving supersedes the current record. It is kept, marked superseded, so earlier checks stay explainable.</p>}
    <fieldset disabled={action.busy} className="space-y-5">
      <div className={gridClassName}>
        <SelectField label="Purchase order" value={poRequired} onChange={setPoRequired} options={YES_NO} placeholder="Is a PO required?" />
        {poRequired === "true"
          ? <Field label="PO number · optional"><Input name="poNumber" maxLength={100} autoComplete="off" placeholder="e.g. PO-4410" defaultValue={defaults?.poNumber ?? ""} /></Field>
          : <div aria-hidden="true" className="hidden sm:block" />}
        <SelectField label="Pre-bill client approval" value={prebill} onChange={setPrebill} options={YES_NO} placeholder="Is pre-bill approval required?" />
        <Field label="Approver · optional" hint="Contact or role, e.g. Head of Legal Ops"><Input name="approverContact" maxLength={500} defaultValue={defaults?.approverContact ?? ""} /></Field>
        {prebill === "true" && <>
          <Field label="Approval threshold · optional" hint="Approval applies at or above this invoice amount. Leave blank for every invoice."><Input name="approvalThresholdAmount" type="number" min={0} step="0.01" inputMode="decimal" defaultValue={defaults?.approvalThresholdAmount ?? ""} /></Field>
          <Field label="Threshold currency"><Input name="approvalThresholdCurrency" maxLength={3} placeholder="GBP" className="uppercase" defaultValue={defaults?.approvalThresholdCurrency ?? ""} /></Field>
        </>}
      </div>
      <div className={gridClassName}>
        <Field label="Effective from · inclusive"><Input name="effectiveFrom" type="date" required defaultValue={defaults?.effectiveFrom ?? defaultFrom} /></Field>
        <Field label="Effective to · inclusive · optional"><Input name="effectiveTo" type="date" defaultValue={defaults?.effectiveTo ?? ""} /></Field>
        <Field label="Source reference · required" className="sm:col-span-2"><Input name="sourceReference" required maxLength={512} placeholder="Engagement letter clause, OCG section or client email" defaultValue={defaults?.sourceReference ?? ""} /></Field>
        <Field label={replacing ? "Change reason · required" : "Change reason · optional"} className="sm:col-span-2"><Textarea name="changeReason" rows={2} required={replacing} maxLength={1000} placeholder="Why is this being recorded or changed?" /></Field>
      </div>
      <div className="flex flex-wrap gap-2"><Button type="submit" loading={action.busy}>{replacing ? "Save replacement" : "Save requirements"}</Button><Button type="button" variant="secondary" onClick={onCancel} disabled={action.busy}>Cancel</Button></div>
    </fieldset>
  </form>;
}

function ReasonForm({ clientProfileUid, scope, replaces, defaultFrom, onCancel, onSaved }: {
  clientProfileUid: string;
  scope: MissingTermScope;
  replaces: ClientMissingTermReason | null;
  defaultFrom: string;
  onCancel: () => void;
  onSaved: (message: string) => void;
}) {
  const action = useBillingAction();
  const [reason, setReason] = useState<MissingTermReasonCode | "">(replaces?.reasonCode ?? "");
  const options = (Object.keys(MISSING_REASON_LABELS) as MissingTermReasonCode[])
    .filter((code) => scope === "GUIDELINES" || code !== "CLIENT_HAS_NO_GUIDELINES")
    .map((code) => ({ value: code, label: MISSING_REASON_LABELS[code] }));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void action.run(async () => {
      if (!reason) throw new Error("Choose a reason.");
      const note = fieldText(form, "note") || null;
      if (reason === "OTHER" && !note) throw new Error("Describe the reason when choosing Other.");
      const input: CreateClientMissingTermReason = {
        termScope: scope,
        reasonCode: reason,
        note,
        effectiveFrom: fieldText(form, "effectiveFrom"),
        effectiveTo: fieldText(form, "effectiveTo") || null,
        supersedesUid: replaces?.uid ?? null,
      };
      await addClientMissingTermReason(clientProfileUid, input);
      onSaved(replaces ? "Reason replaced. The previous reason stays in history." : "Reason recorded.");
    });
  }

  return <form onSubmit={submit} className="space-y-5">
    <ActionError message={action.error} />
    {replaces && <p className={helpClassName}>Replaces the current reason ({MISSING_REASON_LABELS[replaces.reasonCode]}); it stays in history.</p>}
    <fieldset disabled={action.busy} className="space-y-5">
      <SelectField label="Reason" value={reason} onChange={(value) => setReason(value as MissingTermReasonCode)} options={options} placeholder="Select a reason" />
      <Field label={reason === "OTHER" ? "Note · required" : "Note · optional"}><Textarea name="note" rows={3} maxLength={2000} required={reason === "OTHER"} defaultValue={replaces?.note ?? ""} placeholder="Who was asked, when, and what they said" /></Field>
      <div className={gridClassName}>
        <Field label="Effective from · inclusive"><Input name="effectiveFrom" type="date" required defaultValue={replaces?.effectiveFrom ?? defaultFrom} /></Field>
        <Field label="Effective to · inclusive · optional"><Input name="effectiveTo" type="date" /></Field>
      </div>
      <div className="flex flex-wrap gap-2"><Button type="submit" loading={action.busy}>Save reason</Button><Button type="button" variant="secondary" onClick={onCancel} disabled={action.busy}>Cancel</Button></div>
    </fieldset>
  </form>;
}
