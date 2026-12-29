"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { HiOutlineUserGroup } from "react-icons/hi";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import type { InputProps } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { addApprovedTimekeeper, endApprovedTimekeeper, listApprovedTimekeepers, replaceApprovedTimekeeperId, importApprovedTimekeepers, listAgreementCoverageGaps } from "@/lib/api/modules/ratebook.api";
import type { TimekeeperImportResult } from "@/lib/api/modules/ratebook.api";
import {
  ActionError, Button, Detail, EmptyNote, Field, QueryFeedback, SelectField, TableCard, checkboxClassName, fieldText, gridClassName, helpClassName,
  linkClassName, money, tableHeadRowClassName, tdClassName, thClassName, useBillingAction, useBillingQuery,
} from "./billing-ui";
import type { ApprovedTimekeeper, EndApprovedTimekeeperInput, EndReason, RatebookAgreement } from "./ratebook.types";
import { formatDate as fmtDate } from "@/lib/utils/format";

const END_REASON_LABELS: Record<EndReason, string> = { LEFT_FIRM: "Left firm", ROLE_CHANGED: "Role changed", REPLACED: "Replaced", OTHER: "Other" };
const END_REASON_OPTIONS: { value: EndApprovedTimekeeperInput["reason"]; label: string }[] = [
  { value: "LEFT_FIRM", label: "Left firm" },
  { value: "ROLE_CHANGED", label: "Role changed" },
  { value: "OTHER", label: "Other" },
];
const SOURCE_PLACEHOLDER = "Email, ticket or document that records this change";
const NO_RECORDS: ApprovedTimekeeper[] = [];

type Dialog = { type: "add" } | { type: "end" | "replace"; record: ApprovedTimekeeper } | null;
type Errors = Record<string, string>;

/** Today's date in the user's own time zone, as YYYY-MM-DD. */
function localToday() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function rateLabel(rate: number, currency: string) {
  try {
    return money(rate, currency);
  } catch {
    return `${currency} ${rate}`;
  }
}

/** A record is ended once an end has been recorded against it; it can no longer be ended or replaced. */
/** Agreed rate, and when the rate file carried it, the standard rate and the discount the agreed rate represents. */
function RateCell({ record, agreement }: { record: ApprovedTimekeeper; agreement: RatebookAgreement }) {
  const agreed = record.agreedRate ?? agreement.timekeeperRates?.[record.timekeeperId] ?? null;
  const standard = record.standardRate ?? null;
  const discount = standard && agreed != null && standard > 0 ? ((standard - agreed) / standard) * 100 : null;
  return <span className="flex flex-col gap-0.5">
    <span className={agreed == null ? "text-ink/60" : "font-semibold text-ink"}>{agreed == null ? "Agreement rate" : rateLabel(agreed, agreement.currency)}</span>
    {standard != null && <span className="text-xs text-ink/60">Standard {rateLabel(standard, agreement.currency)}{discount != null && ` · ${discount.toFixed(1)}% ${discount >= 0 ? "off" : "above"}`}</span>}
  </span>;
}

function isEnded(record: ApprovedTimekeeper) {
  return Boolean(record.endReason || record.endedAt);
}

function RecordStatus({ record, asOf }: { record: ApprovedTimekeeper; asOf: string }) {
  if (record.effectiveFrom > asOf) return <Badge>Starts {fmtDate(record.effectiveFrom)}</Badge>;
  if (record.effectiveTo && record.effectiveTo < asOf) return <Badge>Ended{record.endReason ? ` · ${END_REASON_LABELS[record.endReason]}` : ""}</Badge>;
  return <Badge variant="success">Approved</Badge>;
}

export function ApprovedTimekeepersSection({ agreement, canWrite, onChanged }: {
  agreement: RatebookAgreement;
  canWrite: boolean;
  /** Called after a successful write so the parent can reload the agreement and show the message. */
  onChanged: (message: string) => void;
}) {
  const agreementUid = agreement.agreementUid;
  const count = agreement.approvedTimekeeperCount > 0 ? agreement.approvedTimekeeperCount : 0;
  const hasRecords = count > 0;
  const [today] = useState(localToday);
  const [asOfInput, setAsOfInput] = useState(today);
  const [showEnded, setShowEnded] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [importOpen, setImportOpen] = useState(false);
  const asOf = asOfInput || today;
  // The API's asOf filter returns only the records effective that day, so "Show ended" loads the full list instead.
  const load = useCallback(
    (signal: AbortSignal) => hasRecords ? listApprovedTimekeepers(agreementUid, showEnded ? undefined : asOf, signal) : Promise.resolve(NO_RECORDS),
    [agreementUid, asOf, hasRecords, showEnded],
  );
  const query = useBillingQuery(load);
  const loadGaps = useCallback((signal: AbortSignal) => listAgreementCoverageGaps(agreementUid, signal), [agreementUid]);
  const gaps = useBillingQuery(loadGaps);
  const { reload } = query;
  const records = query.data ?? NO_RECORDS;
  const sourceRequired = agreement.status !== "PROPOSED";
  const close = useCallback(() => setDialog(null), []);

  function done(message: string) {
    setDialog(null);
    reload();
    gaps.reload();
    onChanged(message);
  }

  const addButton = canWrite && <Button variant={hasRecords ? "secondary" : "primary"} onClick={() => setDialog({ type: "add" })}>Add timekeeper</Button>;

  return (
    <section aria-label="Approved timekeepers" className="min-w-0 space-y-4 border-t border-border pt-5">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-bold text-ink">Approved timekeepers</h3>
        {hasRecords && <Badge>{count} on record</Badge>}
        {canWrite && <Button variant="secondary" onClick={() => setImportOpen(true)}>Import approval export</Button>}
      </div>
      {!hasRecords ? (
        <div className="space-y-4">
          <EmptyState
            title="No dated approvals yet"
            description="This agreement uses its flat list of approved IDs. Add dated approvals to check invoices against who was approved on each service date."
            icon={<HiOutlineUserGroup className="h-5 w-5" />}
          />
          {addButton && <div className="flex justify-center">{addButton}</div>}
        </div>
      ) : <>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
            <Field label="As of" className="w-44">
              <Input type="date" value={asOfInput} onChange={(event) => setAsOfInput(event.currentTarget.value)} />
            </Field>
            <label className="flex cursor-pointer items-center gap-2.5 pb-2.5 text-sm font-semibold text-ink">
              <input type="checkbox" className={checkboxClassName} checked={showEnded} onChange={(event) => setShowEnded(event.currentTarget.checked)} />
              Show ended
            </label>
          </div>
          {addButton}
        </div>
        <QueryFeedback {...query} />
        {!query.loading && !query.error && records.length === 0 && (
          <EmptyNote>{showEnded ? "No approval records found." : `No timekeepers are approved on ${asOf}. Turn on “Show ended” to see every record, including approvals that have ended or not yet started.`}</EmptyNote>
        )}

        {records.length > 0 && <>
          <TableCard>
            <table className="w-full min-w-[920px] border-collapse text-left text-sm">
              <thead>
                <tr className={tableHeadRowClassName}>
                  <th scope="col" className={thClassName}>Timekeeper ID</th>
                  <th scope="col" className={thClassName}>Name</th>
                  <th scope="col" className={thClassName}>Grade</th>
                  <th scope="col" className={thClassName}>Rate</th>
                  <th scope="col" className={thClassName}>Approved from</th>
                  <th scope="col" className={thClassName}>Approved to</th>
                  <th scope="col" className={thClassName}>Status</th>
                  {canWrite && <th scope="col" className={thClassName}><span className="sr-only">Actions</span></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {records.map((record) => (
                  <tr key={record.uid}>
                    <th scope="row" className={`${tdClassName} font-normal`}>
                      <span className="break-all font-mono text-sm font-bold text-ink">{record.timekeeperId}</span>
                      {record.supersedesTimekeeperId && <Badge className="mt-1.5 flex w-fit normal-case tracking-normal">Replaced <span className="ml-1 font-mono">{record.supersedesTimekeeperId}</span></Badge>}
                    </th>
                    <td className={`${tdClassName} text-ink/60`}>{record.displayName || "—"}</td>
                    <td className={`${tdClassName} text-ink/80`}>{record.grade || "—"}</td>
                    <td className={`${tdClassName} whitespace-nowrap tabular-nums`}><RateCell record={record} agreement={agreement} /></td>
                    <td className={`${tdClassName} whitespace-nowrap tabular-nums text-ink/80`}>{fmtDate(record.effectiveFrom)}</td>
                    <td className={`${tdClassName} whitespace-nowrap tabular-nums text-ink/80`}>{record.effectiveTo ? fmtDate(record.effectiveTo) : "Open"}</td>
                    <td className={`${tdClassName} whitespace-nowrap`}><RecordStatus record={record} asOf={asOf} /></td>
                    {canWrite && <td className={`${tdClassName} whitespace-nowrap text-right`}>
                      {!isEnded(record) && <span className="inline-flex gap-4 text-xs">
                        <button type="button" className={`cursor-pointer ${linkClassName}`} aria-label={`End approval for ${record.timekeeperId}`} onClick={() => setDialog({ type: "end", record })}>End approval</button>
                        <button type="button" className={`cursor-pointer ${linkClassName}`} aria-label={`Replace ID ${record.timekeeperId}`} onClick={() => setDialog({ type: "replace", record })}>Replace ID</button>
                      </span>}
                    </td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </TableCard>
          <p className={helpClassName}>Names are for reference only. Invoices are matched on the timekeeper ID.</p>
        </>}
      </>}

      <RecordedAgreementGaps query={gaps} />
      <Modal isOpen={canWrite && importOpen} onClose={() => setImportOpen(false)} title="Import approval export" size="2xl">
        {importOpen && <ApprovalImportForm agreementUid={agreementUid} onCancel={() => setImportOpen(false)} onDone={() => {
          setImportOpen(false);
          done("Approval export imported. Agreement rates were unchanged.");
        }} />}
      </Modal>

      <Modal isOpen={canWrite && dialog?.type === "add"} onClose={close} title="Add timekeeper" size="2xl">
        <AddTimekeeperForm agreement={agreement} sourceRequired={sourceRequired} onClose={close} onDone={done} />
      </Modal>
      <Modal isOpen={canWrite && dialog?.type === "end"} onClose={close} title="End approval" size="xl">
        {dialog?.type === "end" && <EndApprovalForm agreementUid={agreementUid} record={dialog.record} today={today} sourceRequired={sourceRequired} onClose={close} onDone={done} />}
      </Modal>
      <Modal isOpen={canWrite && dialog?.type === "replace"} onClose={close} title="Replace ID" size="xl">
        {dialog?.type === "replace" && <ReplaceIdForm agreementUid={agreementUid} record={dialog.record} today={today} sourceRequired={sourceRequired} onClose={close} onDone={done} />}
      </Modal>
    </section>
  );
}

function RecordedAgreementGaps({ query }: { query: ReturnType<typeof useBillingQuery<import("@/lib/api/modules/ratebook.api").RecordedCoverageGap[]>> }) {
  return <section aria-label="Recorded agreement coverage gaps" className="space-y-2">
    <h4 className="text-sm font-bold text-ink">Recorded coverage gaps</h4>
    <QueryFeedback {...query} />
    {!query.loading && !query.error && query.data?.length === 0 && <EmptyNote>No open recorded agreement gaps.</EmptyNote>}
    <RecordedGapList gaps={query.data ?? []} />
  </section>;
}

export function RecordedGapList({ gaps }: { gaps: import("@/lib/api/modules/ratebook.api").RecordedCoverageGap[] }) {
  return <ul className="divide-y divide-border">
    {gaps.map(gap => <li key={gap.uid} className="space-y-1 py-2 text-sm text-ink">
      <p className="font-semibold">{gap.label} · {gap.scope === "CLIENT" ? "Client" : "Agreement"}</p>
      <p>First seen {fmtDate(gap.firstSeenAt)}</p>
      <p>{gap.reason}</p>
      {gap.acceptedReason && <p>Accepted {gap.acceptedAt ? fmtDate(gap.acceptedAt) : ""} · {gap.acceptedReason}</p>}
    </li>)}
  </ul>;
}

function ApprovalImportForm({ agreementUid, onCancel, onDone }: { agreementUid: string; onCancel: () => void; onDone: () => void }) {
  const action = useBillingAction();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<TimekeeperImportResult | null>(null);
  function runPreview() {
    if (!file) return;
    void action.run(async () => {
      setPreview(null);
      const result = await importApprovedTimekeepers(agreementUid, file, true);
      if (result.imported) throw new Error("The preview returned an unexpected import status.");
      setPreview(result);
    });
  }
  function confirm() {
    if (!file || !preview || preview.imported || !preview.additions.length) return;
    void action.run(async () => {
      const result = await importApprovedTimekeepers(agreementUid, file, false);
      if (!result.imported) throw new Error("The import was not confirmed. Refresh the approvals before retrying.");
      onDone();
    });
  }
  return <div className="space-y-4">
    <p className={helpClassName}>Preview the CSV or XLSX before confirming. Only approved rows can be added. Agreement rates are never changed.</p>
    <Field label="Approval export">
      <Input type="file" accept=".csv,.xlsx" disabled={action.busy} onChange={event => {
        setFile(event.currentTarget.files?.[0] ?? null);
        setPreview(null);
      }} />
    </Field>
    <ActionError message={action.error} />
    <Button onClick={runPreview} disabled={!file || action.busy}>Preview export</Button>
    {preview && <div aria-live="polite" className="space-y-2">
      <h4 className="font-bold">Preview · {preview.rowsRead} rows</h4>
      <p>{preview.additions.length} to add · {preview.matches.length} already recorded · {preview.rejections.length} rejected</p>
      <ul className="space-y-1 text-sm">
        {preview.additions.map(row => <li key={row.rowNumber}>Row {row.rowNumber} · {row.timekeeperId} · {row.sourceLevel ?? "No source level"} → {row.grade ?? "No agreement grade"} · from {row.effectiveFrom}</li>)}
        {preview.matches.map(row => <li key={row.rowNumber}>Row {row.rowNumber} · {row.timekeeperId} · {row.sourceLevel ?? "No source level"} → {row.grade ?? "No agreement grade"} · {row.note}</li>)}
        {preview.rejections.map(row => <li key={row.rowNumber}>Row {row.rowNumber} · {row.timekeeperId ?? "Missing ID"} · {row.reason}</li>)}
        {preview.discrepancies.map(row => <li key={`rate-${row.rowNumber}`}>Row {row.rowNumber} · {row.timekeeperId} · Rate differs from agreement</li>)}
      </ul>
      <Button onClick={confirm} disabled={action.busy || !preview.additions.length}>Confirm import</Button>
    </div>}
    <Button variant="secondary" onClick={onCancel} disabled={action.busy}>Cancel</Button>
  </div>;
}

/* ---------- Dialog plumbing ---------- */

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]):not([type="hidden"]):not([tabindex="-1"]), textarea:not([disabled]), a[href]';

/**
 * Form body for the shared Modal: moves focus to the first field on open, keeps Tab inside the
 * dialog, closes on Escape and returns focus to the control that opened it.
 */
function DialogForm({ onSubmit, onClose, busy, error, submitLabel, children }: {
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
  busy: boolean;
  error?: string;
  submitLabel: string;
  children: ReactNode;
}) {
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const form = formRef.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    form?.querySelector<HTMLElement>("input:not([type='hidden']):not([readonly]), textarea")?.focus();
    return () => { if (opener?.isConnected) opener.focus(); };
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      // The Modal's panel (title bar + scroll area) is two levels above the form.
      const panel = formRef.current?.parentElement?.parentElement;
      if (!panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!panel.contains(active)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-5">
      <ActionError message={error} />
      <fieldset disabled={busy} className="space-y-5">{children}</fieldset>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy}>{submitLabel}</Button>
        <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
      </div>
    </form>
  );
}

/** Stores the inline errors and focuses the first invalid field. Returns true when there are any. */
function useFieldErrors() {
  const [errors, setErrors] = useState<Errors>({});
  function reject(form: HTMLFormElement, next: Errors) {
    setErrors(next);
    const first = Object.keys(next)[0];
    if (!first) return false;
    const field = form.elements.namedItem(first);
    if (field instanceof HTMLElement) field.focus();
    return true;
  }
  return { errors, reject };
}

function TextField({ label, name, error, hint, className, ...input }: { label: string; name: string; error?: string; hint?: ReactNode; className?: string } & Omit<InputProps, "error" | "className" | "name">) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      <Input name={name} error={Boolean(error)} aria-invalid={error ? true : undefined} autoComplete="off" {...input} />
    </Field>
  );
}

function SourceReferenceField({ required, error }: { required: boolean; error?: string }) {
  return <TextField label={required ? "Source reference" : "Source reference (optional)"} name="sourceReference" error={error} required={required} maxLength={512} placeholder={SOURCE_PLACEHOLDER} className="sm:col-span-2" />;
}

const SOURCE_REQUIRED_MESSAGE = "Enter where this change is recorded.";

/* ---------- Add ---------- */

function AddTimekeeperForm({ agreement, sourceRequired, onClose, onDone }: { agreement: RatebookAgreement; sourceRequired: boolean; onClose: () => void; onDone: (message: string) => void }) {
  const action = useBillingAction();
  const { errors, reject } = useFieldErrors();
  const [defaultFrom] = useState(() => agreement.effectiveFrom ?? localToday());

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const timekeeperId = fieldText(data, "timekeeperId");
    const rateText = sourceRequired ? "" : fieldText(data, "agreedRate");
    const effectiveFrom = fieldText(data, "effectiveFrom");
    const effectiveTo = fieldText(data, "effectiveTo");
    const sourceReference = fieldText(data, "sourceReference");
    const next: Errors = {};
    if (!timekeeperId) next.timekeeperId = "Enter the ID exactly as it appears on invoices.";
    if (rateText && !(Number(rateText) > 0)) next.agreedRate = "Enter a rate above zero.";
    if (!effectiveFrom) next.effectiveFrom = "Choose the first approved day.";
    else if (agreement.effectiveFrom && effectiveFrom < agreement.effectiveFrom) next.effectiveFrom = `Must be on or after the agreement start, ${fmtDate(agreement.effectiveFrom)}.`;
    else if (agreement.effectiveTo && effectiveFrom > agreement.effectiveTo) next.effectiveFrom = `Must be on or before the agreement end, ${fmtDate(agreement.effectiveTo)}.`;
    if (effectiveTo && effectiveFrom && effectiveTo < effectiveFrom) next.effectiveTo = "Must be on or after the approved-from date.";
    if (sourceRequired && !sourceReference) next.sourceReference = SOURCE_REQUIRED_MESSAGE;
    if (reject(form, next)) return;
    void action.run(async () => {
      await addApprovedTimekeeper(agreement.agreementUid, {
        timekeeperId,
        displayName: fieldText(data, "displayName") || null,
        grade: fieldText(data, "grade") || null,
        agreedRate: rateText ? Number(rateText) : null,
        effectiveFrom,
        effectiveTo: effectiveTo || null,
        sourceReference: sourceReference || null,
      });
      onDone(`Timekeeper ${timekeeperId} approved from ${fmtDate(effectiveFrom)}.`);
    });
  }

  return (
    <DialogForm onSubmit={submit} onClose={onClose} busy={action.busy} error={action.error} submitLabel="Add timekeeper">
      <div className={gridClassName}>
        <TextField label="Timekeeper ID" name="timekeeperId" error={errors.timekeeperId} required maxLength={255} hint="The ID that appears on invoices." />
        <TextField label="Name (optional)" name="displayName" maxLength={255} hint="For reference only." />
        <TextField label="Grade (optional)" name="grade" maxLength={255} />
        {sourceRequired
          ? <p className={`self-center ${helpClassName}`}>Rate changes on an agreed agreement go through an amendment.</p>
          : <TextField label="Agreed rate (optional)" name="agreedRate" error={errors.agreedRate} type="number" min="0" step="0.01" inputMode="decimal" hint={`In ${agreement.currency}. Leave blank to use the agreement rate.`} />}
        <TextField label="Approved from" name="effectiveFrom" error={errors.effectiveFrom} type="date" required defaultValue={defaultFrom} min={agreement.effectiveFrom ?? undefined} max={agreement.effectiveTo ?? undefined} />
        <TextField label="Approved to (optional)" name="effectiveTo" error={errors.effectiveTo} type="date" max={agreement.effectiveTo ?? undefined} />
        <SourceReferenceField required={sourceRequired} error={errors.sourceReference} />
      </div>
    </DialogForm>
  );
}

/* ---------- End ---------- */

function EndApprovalForm({ agreementUid, record, today, sourceRequired, onClose, onDone }: {
  agreementUid: string;
  record: ApprovedTimekeeper;
  today: string;
  sourceRequired: boolean;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const action = useBillingAction();
  const { errors, reject } = useFieldErrors();
  const [reason, setReason] = useState<EndApprovedTimekeeperInput["reason"]>("LEFT_FIRM");
  const noteRequired = reason === "OTHER";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const effectiveTo = fieldText(data, "effectiveTo");
    const note = fieldText(data, "note");
    const sourceReference = fieldText(data, "sourceReference");
    const next: Errors = {};
    if (!effectiveTo) next.effectiveTo = "Choose the last approved day.";
    else if (effectiveTo < record.effectiveFrom) next.effectiveTo = `Must be on or after the approved-from date, ${fmtDate(record.effectiveFrom)}.`;
    if (noteRequired && !note) next.note = "Add a note explaining the reason.";
    if (sourceRequired && !sourceReference) next.sourceReference = SOURCE_REQUIRED_MESSAGE;
    if (reject(form, next)) return;
    void action.run(async () => {
      await endApprovedTimekeeper(agreementUid, record.uid, { effectiveTo, reason, note: note || null, sourceReference: sourceReference || null });
      onDone(`Approval for ${record.timekeeperId} ends on ${fmtDate(effectiveTo)}.`);
    });
  }

  return (
    <DialogForm onSubmit={submit} onClose={onClose} busy={action.busy} error={action.error} submitLabel="End approval">
      <RecordSummary record={record} />
      <div className={gridClassName}>
        <TextField label="Last approved day" name="effectiveTo" error={errors.effectiveTo} type="date" required defaultValue={today < record.effectiveFrom ? record.effectiveFrom : today} min={record.effectiveFrom} hint="The record is kept. Time after this day is not approved." />
        <SelectField label="Reason" value={reason} onChange={(value) => setReason(value as EndApprovedTimekeeperInput["reason"])} options={END_REASON_OPTIONS} />
        <TextField label={noteRequired ? "Note" : "Note (optional)"} name="note" error={errors.note} required={noteRequired} maxLength={1000} className="sm:col-span-2" />
        <SourceReferenceField required={sourceRequired} error={errors.sourceReference} />
      </div>
    </DialogForm>
  );
}

/* ---------- Replace ID ---------- */

function ReplaceIdForm({ agreementUid, record, today, sourceRequired, onClose, onDone }: {
  agreementUid: string;
  record: ApprovedTimekeeper;
  today: string;
  sourceRequired: boolean;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const action = useBillingAction();
  const { errors, reject } = useFieldErrors();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const newTimekeeperId = fieldText(data, "newTimekeeperId");
    const effectiveFrom = fieldText(data, "effectiveFrom");
    const sourceReference = fieldText(data, "sourceReference");
    const next: Errors = {};
    if (!newTimekeeperId) next.newTimekeeperId = "Enter the new ID exactly as it appears on invoices.";
    else if (newTimekeeperId.toLowerCase() === record.timekeeperId.toLowerCase()) next.newTimekeeperId = "The new ID must be different from the current ID.";
    if (!effectiveFrom) next.effectiveFrom = "Choose the first day the new ID applies.";
    else if (effectiveFrom <= record.effectiveFrom) next.effectiveFrom = `Must be after the current approved-from date, ${fmtDate(record.effectiveFrom)}.`;
    if (sourceRequired && !sourceReference) next.sourceReference = SOURCE_REQUIRED_MESSAGE;
    if (reject(form, next)) return;
    void action.run(async () => {
      await replaceApprovedTimekeeperId(agreementUid, record.uid, { newTimekeeperId, effectiveFrom, note: fieldText(data, "note") || null, sourceReference: sourceReference || null });
      onDone(`ID ${record.timekeeperId} replaced by ${newTimekeeperId} from ${fmtDate(effectiveFrom)}.`);
    });
  }

  return (
    <DialogForm onSubmit={submit} onClose={onClose} busy={action.busy} error={action.error} submitLabel="Replace ID">
      <RecordSummary record={record} />
      <div className={gridClassName}>
        <TextField label="New timekeeper ID" name="newTimekeeperId" error={errors.newTimekeeperId} required maxLength={255} />
        <TextField label="Effective from" name="effectiveFrom" error={errors.effectiveFrom} type="date" required defaultValue={today > record.effectiveFrom ? today : ""} />
        <p className={`sm:col-span-2 ${helpClassName}`}>The old ID stays on record and stops being approved the day before.</p>
        <TextField label="Note (optional)" name="note" maxLength={1000} className="sm:col-span-2" />
        <SourceReferenceField required={sourceRequired} error={errors.sourceReference} />
      </div>
    </DialogForm>
  );
}

function RecordSummary({ record }: { record: ApprovedTimekeeper }) {
  return (
    <dl className={gridClassName}>
      <Detail label="Current ID"><span className="break-all font-mono">{record.timekeeperId}</span>{record.displayName ? <span className="font-normal text-ink/60"> · {record.displayName}</span> : null}</Detail>
      <Detail label="Approved from">{fmtDate(record.effectiveFrom)}{record.effectiveTo ? ` to ${fmtDate(record.effectiveTo)}` : ""}</Detail>
    </dl>
  );
}
