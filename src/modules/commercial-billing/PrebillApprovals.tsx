"use client";

import { localToday } from "@/lib/utils/format";
import { useCallback, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Badge } from "@/components/ui/Badge";
import type { BadgeVariant } from "@/components/ui/Badge";
import { DatePicker } from "@/components/ui/DatePicker";
import { Drawer } from "@/components/ui/Drawer";
import { Input, Textarea } from "@/components/ui/Input";
import { Tabs } from "@/components/ui/Tabs";
import {
  approvePrebillApproval, listPrebillApprovals, rejectPrebillApproval, requestPrebillApproval, withdrawPrebillApproval,
} from "@/lib/api/modules/preflight.api";
import {
  ActionError, Button, CollapsibleSection, EmptyNote, Field, PanelHeader, SelectField, Timeline, TimelineItem, Uid,
  coverageGapLabel, helpClassName, labelClassName, linkClassName, money, panelClassName, useBillingAction, useBillingQuery,
} from "./billing-ui";
import type { useBillingClients } from "./billing-ui";
import type {
  FindingCode, InvoiceCheck, PrebillApproval, PrebillApprovalEvent, PrebillApprovalQueueItem, PrebillApprovalType,
  PreflightReviewer,
} from "./preflight.types";
import { formatDateTime } from "@/lib/utils/format";
import { formatDate as fmtDate } from "@/lib/utils/format";

/* ---------- Shared labels ---------- */

export const APPROVAL_TYPE_LABELS: Record<PrebillApprovalType, string> = {
  PO: "Purchase order",
  CLIENT_APPROVAL: "Client pre-bill approval",
  UNBILLED_TIME: "Unbilled time",
};

const TYPE_OPTIONS = (Object.keys(APPROVAL_TYPE_LABELS) as PrebillApprovalType[])
  .map((value) => ({ value, label: APPROVAL_TYPE_LABELS[value] }));

const STATUS_LABELS: Record<PrebillApproval["status"], { label: string; variant: BadgeVariant }> = {
  OPEN: { label: "Awaiting approval", variant: "warning" },
  APPROVED: { label: "Approved", variant: "success" },
  REJECTED: { label: "Rejected", variant: "error" },
  WITHDRAWN: { label: "Withdrawn", variant: "neutral" },
};

const EXTERNAL = "__client_contact";
const MIN_TEXT = 10;
const quietActionClassName = `${linkClassName} w-fit cursor-pointer text-xs text-ink/70`;

/** Due dates are calendar dates compared in UTC on the server. */
function todayUtc() {
  return localToday();
}

function approverLabel(approval: { external: boolean; approverName: string | null; approverContact: string | null }) {
  return approval.external ? approval.approverContact ?? "Client contact" : approval.approverName ?? "Firm reviewer";
}

export function ApprovalStatusBadges({ status, overdue }: { status: PrebillApproval["status"]; overdue: boolean }) {
  const meta = STATUS_LABELS[status];
  return <>
    <Badge variant={meta.variant}>{meta.label}</Badge>
    {overdue && <Badge variant="error">Overdue</Badge>}
  </>;
}

function eventTitle(event: PrebillApprovalEvent) {
  const who = event.recordedByName ?? "Firm user";
  switch (event.eventType) {
    case "REQUESTED": return `Requested · ${who}`;
    case "APPROVED": return `Approved · recorded by ${who}`;
    case "REJECTED": return `Rejected · recorded by ${who}`;
    default: return `Withdrawn · ${who}`;
  }
}

function parseAmount(value: string): number | undefined | null {
  if (!value.trim()) return undefined;
  const amount = Number(value);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

/** A labelled control that is not wrapped in a <label> (the date picker contains its own buttons). */
function ControlField({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className={`pl-1 ${labelClassName}`}>{label}</span>
      {children}
      {hint && <p className={`pl-1 ${helpClassName}`}>{hint}</p>}
    </div>
  );
}

/* ---------- Invoice check page: Approvals section ---------- */

/**
 * Pre-bill approvals of one invoice (R18): purchase orders, client pre-bill approvals and unbilled-time
 * sign-offs. Requests belong to the invoice and carry forward across revisions.
 */
export function PrebillApprovalsSection({ check, approvals, findings, awaitingApproval, approvalRejected, satisfiedByApproval, canWrite, canReview, currentUserUid, reviewers, onSaved }: {
  check: InvoiceCheck;
  approvals: PrebillApproval[];
  findings: { code: FindingCode }[];
  awaitingApproval: boolean;
  approvalRejected: boolean;
  satisfiedByApproval: FindingCode[];
  canWrite: boolean;
  canReview: boolean;
  currentUserUid: string;
  reviewers: PreflightReviewer[];
  onSaved: () => void;
}) {
  const [showRequest, setShowRequest] = useState(false);
  const [open, setOpen] = useState(approvals.some((approval) => approval.status === "OPEN"));
  const openTypes = new Set(approvals.filter((approval) => approval.status === "OPEN").map((approval) => approval.type));
  const required = (["PO_REQUIRED_NOT_SUPPLIED", "PREBILL_APPROVAL_REQUIRED"] as FindingCode[])
    .filter((code) => findings.some((finding) => finding.code === code) && !satisfiedByApproval.includes(code));
  const canRequest = canWrite && check.latest && openTypes.size < TYPE_OPTIONS.length;
  const openCount = approvals.filter((approval) => approval.status === "OPEN").length;
  const overdueCount = approvals.filter((approval) => approval.overdue).length;

  return (
    <CollapsibleSection
      title="Approvals"
      ariaLabel="Pre-bill approvals"
      open={open}
      onOpenChange={setOpen}
      badge={<span className="flex items-center gap-1.5">
        {approvalRejected ? <Badge variant="error">Rejected</Badge> : awaitingApproval ? <Badge variant="warning">Awaiting approval</Badge> : <span className="text-xs tabular-nums text-ink/60">{approvals.length}</span>}
        {overdueCount > 0 && <Badge variant="error">Overdue</Badge>}
      </span>}
      actions={canRequest && <Button variant="secondary" onClick={() => { setShowRequest(true); setOpen(true); }}>Request approval</Button>}
    >
      <div className="space-y-4">
        {(approvalRejected || awaitingApproval || satisfiedByApproval.length > 0 || required.length > 0) && (
          <div role="status" className="space-y-1 rounded-2xl border border-border bg-field/40 px-4 py-3 text-sm">
            {approvalRejected && <p className="font-semibold text-ink">A rejected approval holds this invoice until a new request of the same type is approved.</p>}
            {awaitingApproval && <p className="font-semibold text-ink">{openCount} approval request{openCount === 1 ? "" : "s"} open · the invoice stays in review until each is answered.</p>}
            {satisfiedByApproval.map((code) => <p key={code} className="text-ink/80">Satisfied by an approved request: {coverageGapLabel(code)}</p>)}
            {required.map((code) => <p key={code} className="text-ink/80">Still required: {coverageGapLabel(code)}</p>)}
          </div>
        )}
        {approvals.length === 0 && <EmptyNote>No approval requests for this invoice. Request a PO, the client&apos;s pre-bill approval or an unbilled-time sign-off before billing.</EmptyNote>}
        <ul className="space-y-3">
          {approvals.map((approval) => <ApprovalCard key={approval.requestUid} approval={approval} check={check} canWrite={canWrite} canReview={canReview} currentUserUid={currentUserUid} onSaved={onSaved} />)}
        </ul>
        {!check.latest && <p className={helpClassName}>Approval requests can be opened and answered on the latest invoice revision only.</p>}
      </div>

      {/* Mounted only while open, so the form starts from the current open types every time. */}
      {showRequest && <RequestApprovalDrawer
        isOpen
        check={check}
        openTypes={openTypes}
        suggestedType={required.includes("PO_REQUIRED_NOT_SUPPLIED") ? "PO" : required.includes("PREBILL_APPROVAL_REQUIRED") ? "CLIENT_APPROVAL" : undefined}
        reviewers={reviewers.filter((reviewer) => reviewer.uid !== currentUserUid)}
        onClose={() => setShowRequest(false)}
        onSaved={() => { setShowRequest(false); onSaved(); }}
      />}
    </CollapsibleSection>
  );
}

function ApprovalCard({ approval, check, canWrite, canReview, currentUserUid, onSaved }: {
  approval: PrebillApproval;
  check: InvoiceCheck;
  canWrite: boolean;
  canReview: boolean;
  currentUserUid: string;
  onSaved: () => void;
}) {
  const action = useBillingAction();
  const [mode, setMode] = useState<"approve" | "reject" | "withdraw">();
  const [reference, setReference] = useState("");
  const [evidenceNote, setEvidenceNote] = useState("");
  const [approvedAmount, setApprovedAmount] = useState("");
  const [reason, setReason] = useState("");

  const isOpen = approval.status === "OPEN";
  const isRequester = approval.requestedBy === currentUserUid;
  const canDecide = isOpen && check.latest && (approval.external
    ? canWrite && !isRequester
    : canReview && approval.approverUid === currentUserUid);
  const canWithdraw = isOpen && check.latest && canWrite && isRequester;
  const needsReference = approval.type !== "UNBILLED_TIME";
  const amountValue = parseAmount(approvedAmount);
  const approveValid = evidenceNote.trim().length >= MIN_TEXT && (!needsReference || reference.trim().length > 0) && amountValue !== null;
  const currency = approval.currency ?? check.currency;

  function reset() {
    setMode(undefined);
    setReference("");
    setEvidenceNote("");
    setApprovedAmount("");
    setReason("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void action.run(async () => {
      if (mode === "approve") {
        await approvePrebillApproval(check.uid, approval.requestUid, {
          evidenceNote: evidenceNote.trim(),
          ...(reference.trim() ? { reference: reference.trim() } : {}),
          ...(typeof amountValue === "number" ? { approvedAmount: amountValue } : {}),
        });
      } else if (mode === "reject") {
        await rejectPrebillApproval(check.uid, approval.requestUid, reason.trim());
      } else if (mode === "withdraw") {
        await withdrawPrebillApproval(check.uid, approval.requestUid, reason.trim());
      }
      reset();
      onSaved();
    });
  }

  return (
    <li className="space-y-3 rounded-2xl border border-border p-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-bold text-ink">{APPROVAL_TYPE_LABELS[approval.type]}</p>
          <p className="mt-0.5 text-xs text-ink/60">
            {approval.external ? "Client contact" : "Firm approver"}: <span className="font-semibold text-ink/80">{approverLabel(approval)}</span>
            {" · "}Due {fmtDate(approval.dueOn)}
            {approval.amount != null && <> · {money(approval.amount, currency)}</>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5"><ApprovalStatusBadges status={approval.status} overdue={approval.overdue} /></div>
      </div>

      {approval.note && <p className="text-ink/80">{approval.note}</p>}
      <p className={helpClassName}>Requested by {approval.requestedByName ?? "a firm user"} · {formatDateTime(approval.requestedAt)}{approval.requestedOnRevision !== check.revision && ` · on revision ${approval.requestedOnRevision}`}</p>

      {approval.status === "APPROVED" && <div className="space-y-1 border-t border-border pt-3">
        {approval.reference && <p className="text-ink/80">{approval.type === "PO" ? "PO number" : "Approval reference"}: <span className="font-semibold text-ink">{approval.reference}</span></p>}
        {approval.approvedAmount != null && <p className="text-ink/80">Approved up to <span className="font-semibold tabular-nums text-ink">{money(approval.approvedAmount, currency)}</span></p>}
        {approval.evidenceNote && <p className="text-ink/80">{approval.evidenceNote}</p>}
        {approval.coversInvoice === false && <p className="font-semibold text-ink">The approved amount does not cover this revision&apos;s invoice amount ({money(check.invoiceAmount, check.currency)}); request a new approval.</p>}
        {!approval.governing && <p className={helpClassName}>Superseded by a later decision of the same type.</p>}
      </div>}
      {(approval.status === "REJECTED" || approval.status === "WITHDRAWN") && approval.reason && <p className="border-t border-border pt-3 text-ink/80">{approval.reason}</p>}
      {approval.status === "REJECTED" && !approval.governing && <p className={helpClassName}>A later approval of the same type replaces this rejection.</p>}

      <ActionError message={action.error} />
      {isOpen && !mode && (canDecide || canWithdraw) && <div className="flex flex-wrap items-center gap-2">
        {canDecide && <Button onClick={() => setMode("approve")}>{approval.external ? "Record approval" : "Approve"}</Button>}
        {canDecide && <Button variant="secondary" onClick={() => setMode("reject")}>{approval.external ? "Record rejection" : "Reject"}</Button>}
        {canWithdraw && <button type="button" className={quietActionClassName} onClick={() => setMode("withdraw")}>Withdraw request</button>}
      </div>}
      {isOpen && !canDecide && <p className={helpClassName}>
        {approval.external
          ? isRequester ? "Another biller records the client's response, so requests keep four eyes." : "Recording the client's response needs Preflight write access."
          : `Only ${approval.approverName ?? "the assigned approver"} can approve or reject this request.`}
      </p>}

      {mode && <form className="space-y-4 border-t border-border pt-4" onSubmit={submit}>
        {mode === "approve" && <>
          {approval.external && <p className={helpClassName}>Record the client&apos;s response exactly as received. Keep the email or document with the matter file.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            {needsReference && <Field label={approval.type === "PO" ? "PO number" : "Approval reference"}>
              <Input required maxLength={200} value={reference} onChange={(event) => setReference(event.target.value)} placeholder={approval.type === "PO" ? "e.g. PO-45001234" : "e.g. email of 3 June from the CFO"} />
            </Field>}
            {approval.type !== "UNBILLED_TIME" && <Field label="Approved amount" hint={`Optional. Defaults to the requested amount; covers invoices up to this amount in ${currency}.`}>
              <Input type="number" min={0} step="0.01" inputMode="decimal" value={approvedAmount} onChange={(event) => setApprovedAmount(event.target.value)} error={amountValue === null} />
            </Field>}
          </div>
          <Field label="Evidence">
            <Textarea rows={3} minLength={MIN_TEXT} maxLength={2000} required value={evidenceNote} onChange={(event) => setEvidenceNote(event.target.value)} placeholder="Where the approval came from and what it covers." />
          </Field>
        </>}
        {(mode === "reject" || mode === "withdraw") && <Field label={mode === "reject" ? "Reason for rejection" : "Reason for withdrawing"} hint={mode === "reject" ? "A rejection holds the invoice until a new request of this type is approved." : undefined}>
          <Textarea rows={2} minLength={MIN_TEXT} maxLength={2000} required value={reason} onChange={(event) => setReason(event.target.value)} placeholder={mode === "reject" ? "What was refused and what must change." : "Why this request is no longer needed."} />
        </Field>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant={mode === "approve" ? "primary" : "secondary"} disabled={action.busy || (mode === "approve" ? !approveValid : reason.trim().length < MIN_TEXT)}>
            {action.busy ? "Saving…" : mode === "approve" ? "Confirm approval" : mode === "reject" ? "Confirm rejection" : "Confirm withdrawal"}
          </Button>
          <Button variant="secondary" disabled={action.busy} onClick={reset}>Cancel</Button>
        </div>
      </form>}

      {approval.events.length > 1 && <details className="border-t border-border pt-3">
        <summary className={`${labelClassName} cursor-pointer`}>Timeline</summary>
        <div className="mt-3">
          <Timeline ariaLabel={`${APPROVAL_TYPE_LABELS[approval.type]} timeline`}>
            {approval.events.map((event) => <TimelineItem key={event.uid} title={<>{eventTitle(event)} · {formatDateTime(event.recordedAt)}</>}>
              {event.reference && <p>Reference: {event.reference}</p>}
              {event.evidenceNote && <p>{event.evidenceNote}</p>}
              {event.reason && <p>{event.reason}</p>}
              {event.note && <p>{event.note}</p>}
            </TimelineItem>)}
          </Timeline>
        </div>
      </details>}
    </li>
  );
}

function RequestApprovalDrawer({ isOpen, check, openTypes, suggestedType, reviewers, onClose, onSaved }: {
  isOpen: boolean;
  check: InvoiceCheck;
  openTypes: Set<PrebillApprovalType>;
  suggestedType?: PrebillApprovalType;
  reviewers: PreflightReviewer[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const action = useBillingAction();
  const typeOptions = TYPE_OPTIONS.filter((option) => !openTypes.has(option.value));
  const initialType = suggestedType && !openTypes.has(suggestedType) ? suggestedType : typeOptions[0]?.value ?? "PO";
  const [type, setType] = useState<PrebillApprovalType>(initialType);
  const [approver, setApprover] = useState("");
  const [contact, setContact] = useState("");
  const [dueOn, setDueOn] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  const external = approver === EXTERNAL;
  const approverOptions = [
    ...(type !== "UNBILLED_TIME" ? [{ value: EXTERNAL, label: "Client contact (outside Lysp)" }] : []),
    ...reviewers.map((reviewer) => ({ value: reviewer.uid, label: reviewer.displayName })),
  ];
  const amountValue = parseAmount(amount);
  const dueValid = Boolean(dueOn) && dueOn >= todayUtc();
  const valid = Boolean(approver) && (!external || contact.trim().length > 0) && dueValid && amountValue !== null;

  function close() {
    setApprover("");
    setContact("");
    setDueOn("");
    setAmount("");
    setNote("");
    onClose();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid) return;
    void action.run(async () => {
      await requestPrebillApproval(check.uid, {
        type,
        dueOn,
        ...(external ? { approverContact: contact.trim() } : { approverUid: approver }),
        ...(note.trim() ? { note: note.trim() } : {}),
        ...(typeof amountValue === "number" ? { amount: amountValue } : {}),
      });
      setApprover("");
      setContact("");
      setDueOn("");
      setAmount("");
      setNote("");
      onSaved();
    });
  }

  return (
    <Drawer isOpen={isOpen} onClose={close} title="Request pre-bill approval" size="md">
      <form className="space-y-5" onSubmit={submit}>
        <p className={helpClassName}>{check.invoiceReference} · revision {check.revision} · {money(check.invoiceAmount, check.currency)}. The request stays with the invoice across corrected revisions.</p>
        <ActionError message={action.error} />
        <SelectField label="Approval type" value={type} options={typeOptions} onChange={(value) => {
          const next = value as PrebillApprovalType;
          setType(next);
          if (next === "UNBILLED_TIME" && approver === EXTERNAL) setApprover("");
        }} />
        <SelectField
          label="Approver"
          value={approver}
          onChange={setApprover}
          placeholder="Choose who approves"
          options={approverOptions}
          hint={type === "UNBILLED_TIME" ? "Unbilled time is signed off inside the firm by a Preflight reviewer." : "A firm reviewer decides in Lysp. For a client contact, another biller records the client's response."}
        />
        {reviewers.length === 0 && type === "UNBILLED_TIME" && <p role="note" className={helpClassName}>No other authorized reviewer is available. Ask a firm administrator to assign PREFLIGHT_REVIEW.</p>}
        {external && <Field label="Client contact">
          <Input required maxLength={500} value={contact} onChange={(event) => setContact(event.target.value)} placeholder="Name and email of the client approver" />
        </Field>}
        <div className="grid gap-4 sm:grid-cols-2">
          <ControlField label="Due date" hint={dueOn && !dueValid ? "Choose today or a later date." : undefined}>
            <DatePicker value={dueOn} onChange={setDueOn} placeholder="Select due date" error={dueOn && !dueValid ? "Must be today or later" : undefined} />
          </ControlField>
          <Field label={type === "UNBILLED_TIME" ? "Unbilled amount" : "Amount to approve"} hint={`Optional, in ${check.currency}.`}>
            <Input type="number" min={0} step="0.01" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} error={amountValue === null} />
          </Field>
        </div>
        <Field label="Note" hint="Optional.">
          <Textarea rows={3} maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} placeholder={type === "UNBILLED_TIME" ? "Which time is unbilled and why it should be billed or written off." : "What the approver needs to know."} />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={action.busy || !valid}>{action.busy ? "Sending request…" : "Send request"}</Button>
          <Button variant="secondary" disabled={action.busy} onClick={close}>Cancel</Button>
        </div>
      </form>
    </Drawer>
  );
}

/* ---------- Preflight view: approvals queue ---------- */

type QueueTab = "OPEN" | "ASSIGNED_TO_ME" | "OVERDUE";

/** Compact firm queue of open approval requests; hidden when nothing is open. */
export function PrebillApprovalQueue({ clients, refreshKey, onOpenCheck }: {
  clients: ReturnType<typeof useBillingClients>;
  refreshKey: number;
  onOpenCheck: (uid: string) => void;
}) {
  // refreshKey is part of the loader identity so a change elsewhere refetches the queue.
  const load = useCallback((signal: AbortSignal) => { void refreshKey; return listPrebillApprovals("OPEN", signal); }, [refreshKey]);
  const queue = useBillingQuery(load);
  const [tab, setTab] = useState<QueueTab>("OPEN");
  const items = useMemo(() => queue.data ?? [], [queue.data]);
  const assigned = items.filter((item) => item.canDecide);
  const overdue = items.filter((item) => item.overdue);
  const shown = tab === "ASSIGNED_TO_ME" ? assigned : tab === "OVERDUE" ? overdue : items;

  if (queue.error || !items.length) return null;
  return (
    <section aria-label="Approvals" className={`${panelClassName} space-y-4`}>
      <PanelHeader
        title={<>Approvals <span className="ml-1 text-sm font-bold tabular-nums text-ink/50">{items.length}</span></>}
        description="Open pre-bill approval requests on the latest invoice revision, earliest due first."
      />
      <Tabs<QueueTab>
        tabs={[
          { id: "OPEN", label: "Open", count: items.length },
          { id: "ASSIGNED_TO_ME", label: "For me", count: assigned.length },
          { id: "OVERDUE", label: "Overdue", count: overdue.length },
        ]}
        activeId={tab}
        onChange={setTab}
      />
      {shown.length === 0 ? <EmptyNote>{tab === "ASSIGNED_TO_ME" ? "Nothing is waiting for your decision." : "No overdue approval requests."}</EmptyNote> : (
        <ul className="divide-y divide-border rounded-2xl border border-border">
          {shown.map((item) => <QueueRow key={item.requestUid} item={item} clientName={clients.find((client) => client.uid === item.clientProfileUid)?.name} onOpen={() => onOpenCheck(item.checkUid)} />)}
        </ul>
      )}
    </section>
  );
}

function QueueRow({ item, clientName, onOpen }: { item: PrebillApprovalQueueItem; clientName?: string; onOpen: () => void }) {
  return (
    <li className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 text-sm">
        <p className="mb-1 flex flex-wrap items-center gap-1.5">
          <Badge>{APPROVAL_TYPE_LABELS[item.type]}</Badge>
          {item.overdue && <Badge variant="error">Overdue</Badge>}
          {item.canDecide && <Badge variant="primary">Your action</Badge>}
        </p>
        <p className="font-bold text-ink">{item.invoiceReference} · revision {item.revision} <span className="font-semibold text-ink/60">· {clientName ?? <Uid>{item.clientProfileUid}</Uid>}</span></p>
        <p className="mt-0.5 text-xs text-ink/60">
          {item.external ? "Client contact" : "Approver"}: {approverLabel(item)} · Due {fmtDate(item.dueOn)}
          {item.amount != null && item.currency && <> · {money(item.amount, item.currency)}</>}
          {" · "}Requested by {item.requestedByName ?? "a firm user"}
        </p>
        {item.note && <p className="mt-1 truncate text-ink/75" title={item.note}>{item.note}</p>}
      </div>
      <Button variant="secondary" className="shrink-0 self-start sm:self-center" onClick={onOpen}>Open</Button>
    </li>
  );
}
