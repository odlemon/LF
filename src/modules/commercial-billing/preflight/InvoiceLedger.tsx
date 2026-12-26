"use client";

import { localToday } from "@/lib/utils/format";
import { useCallback, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Badge } from "@/components/ui/Badge";
import type { BadgeVariant } from "@/components/ui/Badge";
import { Drawer } from "@/components/ui/Drawer";
import { DatePicker } from "@/components/ui/DatePicker";
import { Input } from "@/components/ui/Input";
import { correctLedgerEvent, getInvoiceLedger, recordLedgerEvent } from "@/lib/api/modules/preflight-ledger.api";
import {
  ActionError, Button, EmptyNote, Field, PanelHeader, QueryFeedback, SelectField, TableCard, Uid,
  gridClassName, helpClassName, humanLabel, insetClassName, labelClassName, money, numericTdClassName,
  panelClassName, tableHeadRowClassName, tdClassName, thClassName, useBillingAction, useBillingQuery,
} from "../billing-ui";
import { useAuth } from "@/hooks/useAuth";
import { PERMISSIONS, hasAnyPermission } from "@/lib/utils/permissions";
import { PersonName } from "../PersonName";
import { FX_RATE_SOURCES, LEDGER_EVENT_TYPES, MONEY_EVENT_TYPES, REDUCTION_KINDS, SOURCE_NAMESPACES } from "./ledger.types";
import type {
  FxRateSource, InvoiceLedger as Ledger, LedgerEvent, LedgerEventType, LedgerRevision, LedgerStatus,
  RecordLedgerEvent, RecordedLedgerEvent, ReductionKind, SourceNamespace,
} from "./ledger.types";
import { formatDate as fmtDate } from "@/lib/utils/format";

/*
 * R21/R22: the invoice ledger. Submissions, e-billing responses, reductions, resubmissions and money
 * movements, each tied to the check revision it concerns, with a reconciliation summary. Amounts are
 * called "paid" only when the backend labels them RECONCILED; otherwise they read as "recorded".
 */

const STATUS_VARIANT: Record<LedgerStatus, BadgeVariant> = {
  UNSUBMITTED: "neutral", SUBMITTED: "info", REJECTED: "error", PARTIALLY_PAID: "warning",
  PAID: "success", OVERPAID: "warning", DISPUTED: "error",
};

const EVENT_VARIANT: Partial<Record<LedgerEventType, BadgeVariant>> = {
  REJECTED: "error", ACCEPTED: "success", REDUCED: "warning", PAYMENT_RECEIVED: "success",
  PAYMENT_REVERSED: "error", REFUND_ISSUED: "warning",
};

/** The invoice's own status says "Submitted" until money arrives; once the client has accepted it, say so. */
function statusBadge(data: { events: LedgerEvent[]; reconciliation: { status: LedgerStatus } }): { label: string; variant: BadgeVariant } {
  const status = data.reconciliation.status;
  if (status === "SUBMITTED") {
    const voided = new Set(data.events.filter((event) => event.type === "OUTCOME_VOIDED" && event.reversesEventUid).map((event) => event.reversesEventUid));
    const decisions = data.events.filter((event) => !voided.has(event.uid) && ["ACCEPTED", "REJECTED", "REDUCED"].includes(event.type));
    const latest = decisions[decisions.length - 1];
    if (latest?.type === "ACCEPTED") return { label: "Accepted, awaiting payment", variant: "success" };
    if (latest?.type === "REDUCED") return { label: "Reduced, awaiting payment", variant: "warning" };
  }
  return { label: humanLabel(status), variant: STATUS_VARIANT[status] };
}

const isMoney = (type: LedgerEventType) => MONEY_EVENT_TYPES.includes(type);
/** Money leaving the firm's side of the balance is shown negative. */
const isOutflow = (type: LedgerEventType) => type === "PAYMENT_REVERSED" || type === "REFUND_ISSUED";

/** A manual payment whose save may not have reached the server: retried with the same key, never doubled. */
type PendingPayment = { idempotencyKey: string; type: LedgerEventType; occurredOn: string; amount: string; currency: string };

function pendingPaymentKey(invoiceUid: string) {
  return `lysp.preflight.pending-payment.${invoiceUid}`;
}

function readPendingPayment(invoiceUid: string): PendingPayment | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(pendingPaymentKey(invoiceUid)) ?? "null") as Partial<PendingPayment> | null;
    if (!value || typeof value.idempotencyKey !== "string" || typeof value.occurredOn !== "string"
      || typeof value.amount !== "string" || typeof value.currency !== "string" || !value.type) return null;
    return value as PendingPayment;
  } catch {
    return null;
  }
}

/** The one place to record what happened to an invoice: submissions, responses, reductions and payments. */
export function InvoiceLedger({ invoiceUid, canWrite, onChanged }: { invoiceUid: string; canWrite: boolean; onChanged?: () => void }) {
  const load = useCallback((signal: AbortSignal) => getInvoiceLedger(invoiceUid, signal), [invoiceUid]);
  const ledger = useBillingQuery(load);
  const [formOpen, setFormOpen] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const data = ledger.data;

  return (
    <section aria-label="Invoice ledger" className={`${panelClassName} space-y-5`}>
      <PanelHeader
        as="h3"
        eyebrow="Ledger"
        title="Billing and payment ledger"
        description="Recorded invoice events linked to the revision they concern. This history is separate from the Preflight check."
        actions={data && <>
          {(() => { const badge = statusBadge(data); return <Badge size="md" variant={badge.variant}>{badge.label}</Badge>; })()}
          {canWrite && <Button variant="primary" aria-haspopup="dialog" onClick={() => setFormOpen(true)}>Record outcome</Button>}
        </>}
      />
      <QueryFeedback {...ledger} />
      {data && <p role="note" className="rounded-2xl border border-border bg-surface px-4 py-3 text-sm leading-relaxed text-ink/75">
        Recording an event here records something that already happened outside Lysp. It does not submit the invoice or change its Preflight result. Submit in the client’s billing platform only when the latest check is READY or every remaining finding is a partner-confirmed exception.
      </p>}
      {warnings.length > 0 && <div role="status" className="space-y-1 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-ink">
        <p className="font-semibold">Saved, with {warnings.length === 1 ? "a warning" : `${warnings.length} warnings`}:</p>
        <ul className="list-disc pl-5">{warnings.map((text) => <li key={text}>{text}</li>)}</ul>
      </div>}
      {data && <>
        <Summary ledger={data} />
        <Drawer
          isOpen={canWrite && formOpen}
          onClose={() => setFormOpen(false)}
          title="Record invoice outcome"
          description="Record a submission, response, reduction or payment that already happened outside Lysp. This does not submit the invoice."
          size="lg"
        >
          {canWrite && <LedgerEventForm
            ledger={data}
            invoiceUid={invoiceUid}
            onCancel={() => setFormOpen(false)}
            onSaved={(saved) => { setFormOpen(false); setWarnings(saved?.warnings ?? []); ledger.reload(); onChanged?.(); }}
          />}
        </Drawer>
        <Timeline ledger={data} invoiceUid={invoiceUid} canWrite={canWrite} onCorrected={(saved) => { setWarnings(saved?.warnings ?? []); ledger.reload(); onChanged?.(); }} />
        <Revisions revisions={data.revisions} currency={data.invoice.currency} />
      </>}
    </section>
  );
}

/* ---------- Reconciliation summary ---------- */

function Summary({ ledger }: { ledger: Ledger }) {
  const r = ledger.reconciliation;
  const reconciled = r.realizationLabel === "RECONCILED";
  const amount = (value: number | null) => value == null ? "—" : money(value, r.currency);
  return (
    <div className="space-y-3">
      <dl className="grid min-w-0 gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
        <Figure label="Billed" value={amount(r.billed)} hint={r.billedCheckUid ? `Revision ${revisionNumber(ledger, r.billedCheckUid)}` : undefined} />
        <Figure label="Reduced" value={amount(r.reduced)} hint={r.accepted != null ? `Accepted ${amount(r.accepted)}` : "Not accepted yet"} />
        <Figure
          label={reconciled ? "Paid" : "Recorded payments"}
          value={amount(r.paidNet)}
          hint={r.reversed > 0 || r.refunded > 0 ? `Net of ${amount(r.reversed + r.refunded)} reversed or refunded` : r.paymentsUnverified ? "Includes unverified payments" : reconciled ? "Reconciled to source" : "Not reconciled"}
        />
        <Figure label="Balance" value={amount(r.balance)} emphasis />
      </dl>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={reconciled ? "success" : "warning"}>{reconciled ? "Reconciled" : "Unverified"}</Badge>
        {r.paymentsUnverified && <Badge variant="warning">Unverified payment</Badge>}
        {!reconciled && r.reasons.length > 0 && <p className={helpClassName}>{r.reasons.map((reason) => reason.message).join(" ")}</p>}
      </div>
    </div>
  );
}

function Figure({ label, value, hint, emphasis }: { label: string; value: string; hint?: string; emphasis?: boolean }) {
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-3 bg-surface px-4 py-3.5 sm:flex-col sm:items-stretch sm:gap-1">
      <dt className={labelClassName}>{label}</dt>
      <dd className="min-w-0 text-right">
        <span className={`block whitespace-nowrap tabular-nums ${emphasis ? "text-lg font-bold" : "text-base font-semibold"} text-ink`}>{value}</span>
        {hint && <span className="block truncate text-[11px] text-ink/55">{hint}</span>}
      </dd>
    </div>
  );
}

function revisionNumber(ledger: Ledger, checkUid: string) {
  return ledger.revisions.find((revision) => revision.checkUid === checkUid)?.revision ?? "?";
}

/* ---------- Timeline ---------- */

function CorrectOutcome({ invoiceUid, event, onCorrected }: { invoiceUid: string; event: LedgerEvent; onCorrected: (saved?: RecordedLedgerEvent) => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [occurredOn, setOccurredOn] = useState(() => localToday());
  const action = useBillingAction();
  if (!open) return <button type="button" className="mt-1 block cursor-pointer text-xs font-semibold text-ink underline underline-offset-2" onClick={() => setOpen(true)}>Correct outcome</button>;
  return (
    <form className="mt-2 space-y-2" onSubmit={(submitEvent) => {
      submitEvent.preventDefault();
      void action.run(async () => { const saved = await correctLedgerEvent(invoiceUid, { supersedesEventUid: event.uid, reasonText: reason.trim(), occurredOn, idempotencyKey: crypto.randomUUID() }); setOpen(false); setReason(""); onCorrected(saved); });
    }}>
      <ActionError message={action.error} />
      <Field label="Reason for the correction"><Input value={reason} onChange={(changeEvent) => setReason(changeEvent.target.value)} minLength={10} maxLength={2000} required /></Field>
      <Field label="Correct outcome date" hint="Defaults to today; change it if the correction applies from another date."><Input type="date" value={occurredOn} max={localToday()} onChange={(changeEvent) => setOccurredOn(changeEvent.target.value)} required /></Field>
      <div className="flex gap-2">
        <Button type="submit" loading={action.busy} disabled={reason.trim().length < 10 || !occurredOn}>Correct outcome</Button>
        <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </form>
  );
}

function Timeline({ ledger, invoiceUid, canWrite, onCorrected }: { ledger: Ledger; invoiceUid: string; canWrite: boolean; onCorrected: (saved?: RecordedLedgerEvent) => void }) {
  const { user } = useAuth();
  const canCorrect = canWrite && (hasAnyPermission(user?.permissions, PERMISSIONS.PREFLIGHT_PUBLISH) || (user?.roles ?? []).some((role) => ["ADMIN", "SUPER_ADMIN", "PRICING_DIRECTOR"].includes(role)));
  const currency = ledger.invoice.currency;
  const byUid = useMemo(() => new Map(ledger.events.map((event) => [event.uid, event])), [ledger.events]);
  const voidedBy = useMemo(() => new Map(ledger.events.filter((event) => event.type === "OUTCOME_VOIDED" && event.reversesEventUid).map((event) => [event.reversesEventUid as string, event])), [ledger.events]);
  if (ledger.events.length === 0) return <EmptyNote>Nothing recorded yet. Record the submission first, then responses and payments as they arrive.</EmptyNote>;
  return (
    <TableCard>
      <table className="w-full min-w-[46rem] text-left text-sm">
        <thead>
          <tr className={tableHeadRowClassName}>
            <th scope="col" className={thClassName}>Date</th>
            <th scope="col" className={thClassName}>Event</th>
            <th scope="col" className={thClassName}>Revision</th>
            <th scope="col" className={`${thClassName} text-right`}>Amount</th>
            <th scope="col" className={`${thClassName} text-right`}>In {currency}</th>
            <th scope="col" className={thClassName}>Source</th>
            <th scope="col" className={thClassName}>Recorded by</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {ledger.events.map((event) => (
            <tr key={event.uid}>
              <td className={`${tdClassName} whitespace-nowrap tabular-nums`}>{fmtDate(event.occurredOn)}</td>
              <td className={`${tdClassName} min-w-[12rem]`}>
                <Badge variant={EVENT_VARIANT[event.type] ?? "neutral"}>{humanLabel(event.type)}</Badge>
                <EventNotes event={event} reversed={event.reversesEventUid ? byUid.get(event.reversesEventUid) : undefined} />
                {voidedBy.has(event.uid) && <span className="mt-1 block text-xs text-ink/60">Corrected{voidedBy.get(event.uid)?.reasonText ? `: ${voidedBy.get(event.uid)?.reasonText}` : ""}</span>}
                                {canCorrect && ["ACCEPTED", "REJECTED", "REDUCED"].includes(event.type) && !voidedBy.has(event.uid) && <CorrectOutcome invoiceUid={invoiceUid} event={event} onCorrected={onCorrected} />}
              </td>
              <td className={`${tdClassName} whitespace-nowrap tabular-nums text-ink/70`}>{event.checkRevision != null ? `Rev ${event.checkRevision}` : "—"}</td>
              <td className={numericTdClassName}>{event.amount != null ? signed(event, event.amount, event.currency) : "—"}</td>
              <td className={`${numericTdClassName} font-semibold`}>{isMoney(event.type) && event.settledAmountInvoiceCurrency != null ? signed(event, event.settledAmountInvoiceCurrency, currency) : event.type === "REDUCED" && event.amount != null ? money(event.amount, currency) : "—"}</td>
              <td className={`${tdClassName} max-w-[14rem]`}>
                {event.sourceTransactionId
                  ? <><span className="block text-xs font-semibold text-ink">{event.sourceSystem}</span><Uid>{event.sourceTransactionId}</Uid></>
                  : <span className="text-xs text-ink/60">{isMoney(event.type) ? "Manual, no transaction ID" : "Manual entry"}</span>}
                {event.sourceReference && <span className="block truncate text-[11px] text-ink/55" title={event.sourceReference}>{event.sourceReference}</span>}
              </td>
              <td className={`${tdClassName} whitespace-nowrap text-xs text-ink/70`}><PersonName uid={event.recordedBy} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableCard>
  );
}

function signed(event: LedgerEvent, amount: number, currency: string) {
  return isOutflow(event.type) ? `−${money(amount, currency)}` : money(amount, currency);
}

function EventNotes({ event, reversed }: { event: LedgerEvent; reversed?: LedgerEvent }) {
  const notes: ReactNode[] = [];
  if (event.reductionKind && event.reductionKind !== "CLIENT_REDUCTION") notes.push(humanLabel(event.reductionKind));
  if (event.reasonCode || event.reasonText) notes.push([event.reasonCode && humanLabel(event.reasonCode), event.reasonText].filter(Boolean).join(" · "));
  if (reversed) notes.push(event.type === "OUTCOME_VOIDED" ? `Supersedes the ${humanLabel(reversed.type).toLowerCase()} of ${fmtDate(reversed.occurredOn)}` : `Reverses payment of ${fmtDate(reversed.occurredOn)}`);
  if (event.fxRate != null) notes.push(`FX ${event.fxRate} (${event.fxRateSource}, ${fmtDate(event.fxRateDate)})`);
  if (event.allocation) notes.push(`Part of receipt ${event.allocation.receiptTransactionId}${event.allocation.receiptInvoiceCount > 1 ? ` across ${event.allocation.receiptInvoiceCount} invoices` : ""}`);
  if (notes.length === 0) return null;
  return <ul className="mt-1.5 space-y-0.5 text-xs text-ink/60">{notes.map((note, index) => <li key={index} className="wrap-anywhere">{note}</li>)}</ul>;
}

/* ---------- Linked revisions ---------- */

function Revisions({ revisions, currency }: { revisions: LedgerRevision[]; currency: string }) {
  if (revisions.length === 0) return null;
  return (
    <div className="space-y-2">
      <p className={labelClassName}>Linked revisions</p>
      <ul className="divide-y divide-border rounded-2xl border border-border">
        {[...revisions].reverse().map((revision) => (
          <li key={revision.checkUid} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">
                Revision {revision.revision}{revision.latest && <span className="ml-2 text-xs font-normal text-ink/55">latest</span>}
                {revision.matterReference && <span className="ml-2 text-xs font-normal text-ink/60">Matter {revision.matterReference}</span>}
              </p>
              <p className="mt-0.5 text-xs text-ink/60 wrap-anywhere">
                {revision.agreements.length === 0
                  ? "No rate agreement applied"
                  : revision.agreements.map((agreement) => `Rate agreement v${agreement.version || "?"} (${humanLabel(agreement.status)})${agreement.engagement ? ` · engagement ${humanLabel(agreement.engagement.status)}` : ""}`).join("; ")}
              </p>
            </div>
            <span className="whitespace-nowrap text-right tabular-nums text-ink/80">{revision.invoiceAmount != null ? money(revision.invoiceAmount, currency) : "—"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Record outcome ---------- */

function LedgerEventForm({ ledger, invoiceUid, onSaved, onCancel }: { ledger: Ledger; invoiceUid: string; onSaved: (saved?: RecordedLedgerEvent) => void; onCancel: () => void }) {
  const invoiceCurrency = ledger.invoice.currency;
  const latest = ledger.revisions.find((revision) => revision.latest) ?? ledger.revisions[ledger.revisions.length - 1];
  const hasSubmission = ledger.events.some((event) => event.type === "SUBMITTED" || event.type === "RESUBMITTED");
  // A payment whose save never confirmed comes back pre-filled, with its original key.
  const [pending, setPending] = useState(() => readPendingPayment(invoiceUid));
  const [type, setType] = useState<LedgerEventType>(pending?.type ?? (hasSubmission ? "PAYMENT_RECEIVED" : "SUBMITTED"));
  const [checkUid, setCheckUid] = useState(latest?.checkUid ?? "");
  const [occurredOn, setOccurredOn] = useState(pending?.occurredOn ?? "");
  const [currency, setCurrency] = useState(pending?.currency ?? invoiceCurrency);
  const [fxRateSource, setFxRateSource] = useState<FxRateSource>("ECB");
  const [fxRateDate, setFxRateDate] = useState("");
  const [reductionKind, setReductionKind] = useState<ReductionKind>("CLIENT_REDUCTION");
  const [namespace, setNamespace] = useState<SourceNamespace>("MANUAL");
  const [reverses, setReverses] = useState("");
  // One key per payment attempt, kept until the server confirms it, so a retried save is recognised, not doubled.
  const [freshKey, setFreshKey] = useState(() => crypto.randomUUID());
  const action = useBillingAction();

  const money_ = isMoney(type);
  const foreign = money_ && currency.trim().toUpperCase() !== invoiceCurrency;
  const payments = ledger.events.filter((event) => event.type === "PAYMENT_RECEIVED");
  const hasAmount = money_ || type === "REDUCED";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "").trim() || undefined;
    const input: RecordLedgerEvent = {
      type,
      checkUid: checkUid || undefined,
      occurredOn,
      reasonCode: text("reasonCode")?.toUpperCase().replace(/[^A-Z0-9]+/g, "_"),
      reasonText: text("reasonText"),
      sourceNamespace: namespace,
      sourceSystem: text("sourceSystem"),
      sourceTransactionId: text("sourceTransactionId"),
      sourceReference: text("sourceReference"),
    };
    if (hasAmount) input.amount = text("amount");
    if (type === "REDUCED") input.reductionKind = reductionKind;
    let attempt: PendingPayment | null = null;
    if (money_) {
      input.currency = currency.trim().toUpperCase();
      if (!input.sourceTransactionId) {
        const amountText = String(input.amount ?? "");
        const same = pending && pending.type === type && pending.occurredOn === occurredOn && pending.amount === amountText
          && pending.currency === input.currency;
        attempt = { idempotencyKey: same ? pending.idempotencyKey : freshKey, type, occurredOn, amount: amountText, currency: input.currency };
        input.idempotencyKey = attempt.idempotencyKey;
      }
      if (foreign) {
        input.fxRate = text("fxRate");
        input.fxRateSource = fxRateSource;
        input.fxRateDate = fxRateDate;
        input.settledAmountInvoiceCurrency = text("settled");
      }
    }
    if (type === "PAYMENT_REVERSED") input.reversesEventUid = reverses;
    if (attempt) sessionStorage.setItem(pendingPaymentKey(invoiceUid), JSON.stringify(attempt));
    void action.run(async () => {
      const saved = await recordLedgerEvent(invoiceUid, input);
      sessionStorage.removeItem(pendingPaymentKey(invoiceUid));
      // The attempt is settled: the next payment, even for the same amount and date, is a new one and
      // must carry a new key, or the server would treat it as a repeat of this one and drop it.
      setPending(null);
      setFreshKey(crypto.randomUUID());
      onSaved(saved);
    });
  }

  const typeOptions = LEDGER_EVENT_TYPES
    .filter((value) => hasSubmission ? value !== "SUBMITTED" : value !== "RESUBMITTED")
    .filter((value) => value !== "PAYMENT_REVERSED" || payments.length > 0)
    .map((value) => ({ value, label: humanLabel(value) }));

  return (
    <form onSubmit={submit} className={`${insetClassName} space-y-4`}>
      <ActionError message={action.error} />
      <fieldset disabled={action.busy} className="min-w-0 space-y-4">
        <div className={gridClassName}>
          <SelectField label="Outcome" value={type} onChange={(value) => setType(value as LedgerEventType)} options={typeOptions} />
          <Field label="Date it happened" hint="Required. Today or earlier."><Input type="date" name="occurredOn" value={occurredOn} max={localToday()} onChange={(event) => setOccurredOn(event.target.value)} required /></Field>
          {ledger.revisions.length > 1 && <SelectField label="Revision" value={checkUid} onChange={setCheckUid}
            options={[...ledger.revisions].reverse().map((revision) => ({ value: revision.checkUid, label: `Revision ${revision.revision}${revision.latest ? " (latest)" : ""}` }))} />}
          {type === "PAYMENT_REVERSED" && <SelectField label="Payment reversed" value={reverses} onChange={setReverses} required name="reverses" placeholder="Select payment"
            options={payments.map((payment) => ({ value: payment.uid, label: `${fmtDate(payment.occurredOn)} · ${money(payment.amount ?? 0, payment.currency)}` }))} />}
          {hasAmount && <Field label={type === "REDUCED" ? `Reduction (${invoiceCurrency})` : "Amount"}>
            <Input name="amount" defaultValue={pending && pending.type === type ? pending.amount : undefined} inputMode="decimal" required pattern="[0-9]+([.][0-9]+)?" placeholder="0.00" className="text-right tabular-nums" />
          </Field>}
          {money_ && <Field label="Currency" hint={foreign ? `Converted to ${invoiceCurrency} with the rate below` : undefined}>
            <Input value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase().slice(0, 3))} required pattern="[A-Za-z]{3}" aria-label="Currency (ISO code)" />
          </Field>}
          {type === "REDUCED" && <SelectField label="Kind" value={reductionKind} onChange={(value) => setReductionKind(value as ReductionKind)}
            options={REDUCTION_KINDS.map((value) => ({ value, label: humanLabel(value) }))} />}
        </div>

        {foreign && <div className={gridClassName}>
          <Field label={`FX rate (${invoiceCurrency} per ${currency || "unit"})`}><Input name="fxRate" inputMode="decimal" required pattern="[0-9]+([.][0-9]+)?" className="text-right tabular-nums" /></Field>
          <SelectField label="Rate source" value={fxRateSource} onChange={(value) => setFxRateSource(value as FxRateSource)} options={FX_RATE_SOURCES.map((value) => ({ value, label: value === "ECB" ? "ECB reference rate" : humanLabel(value) }))} />
          <Field label="Rate date" hint="Required. Today or earlier."><DatePicker value={fxRateDate} onChange={setFxRateDate} placeholder="Select date" /></Field>
          <Field label={`Settled in ${invoiceCurrency}`} hint="Optional. Leave empty to apply the rate."><Input name="settled" inputMode="decimal" pattern="[0-9]+([.][0-9]+)?" className="text-right tabular-nums" /></Field>
        </div>}

        <div className={gridClassName}>
          <SelectField label="Source" value={namespace} onChange={(value) => setNamespace(value as SourceNamespace)} options={SOURCE_NAMESPACES.map((value) => ({ value, label: value === "PMS" ? "Practice management" : humanLabel(value) }))} />
          <Field label="Source system" hint="Bank, platform or PMS name. Letters, digits and . _ : - only, no spaces."><Input name="sourceSystem" maxLength={64} pattern="[A-Za-z0-9][A-Za-z0-9._:\-]*" title="Letters, digits and . _ : - only, no spaces" placeholder="e.g. TYMETRIX or BARCLAYS" /></Field>
          <Field label="Transaction ID" hint={money_ ? "Optional. A payment without a transaction ID still counts, but is flagged unverified." : "The platform's submission or response ID"}><Input name="sourceTransactionId" maxLength={256} /></Field>
          <Field label="Reference"><Input name="sourceReference" maxLength={256} placeholder="Remittance or document reference" /></Field>
          {type !== "SUBMITTED" && type !== "PAYMENT_RECEIVED" && <>
            <Field label="Reason code"><Input name="reasonCode" maxLength={64} placeholder="e.g. RATE_ABOVE_AGREED" /></Field>
            <Field label="Reason"><Input name="reasonText" maxLength={2000} /></Field>
          </>}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={action.busy} disabled={!occurredOn || (foreign && !fxRateDate)}>Save outcome</Button>
          <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        </div>
      </fieldset>
    </form>
  );
}
