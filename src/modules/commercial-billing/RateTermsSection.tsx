"use client";

import { useCallback, useState } from "react";
import type { FormEvent } from "react";
import { HiOutlineScale } from "react-icons/hi";
import { Badge } from "@/components/ui/Badge";
import { DatePicker } from "@/components/ui/DatePicker";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { addRateTerm, listRateTerms, removeRateTerm } from "@/lib/api/modules/ratebook.api";
import {
  ActionError, Button, Field, QueryFeedback, SelectField, TableCard, focusRingClassName, gridClassName, helpClassName, insetClassName,
  linkClassName, money, numericTdClassName, tableHeadRowClassName, tdClassName, thClassName, useBillingAction, useBillingQuery,
} from "./billing-ui";
import { PersonName } from "./PersonName";
import type { RateSourceType, RateSubjectType, RateTerm, RateTermType, RatebookAgreement } from "./ratebook.types";
import { formatDateTime } from "@/lib/utils/format";
import { formatDate as fmtDate } from "@/lib/utils/format";

/** Mirrors the backend RateResolver.PRECEDENCE ladder. */
export const RATE_PRECEDENCE = [
  { title: "Matter override for the named timekeeper", detail: "A dated rate on this agreement version for one timekeeper ID. The most specific rate wins." },
  { title: "Matter override for the grade", detail: "A dated rate for a grade. If the timekeeper also has a different named rate, the check goes to REVIEW instead of choosing." },
  { title: "Named timekeeper rate", detail: "The dated approval record's rate, otherwise the agreement's named rate." },
  { title: "Grade rate", detail: "The agreement's rate for the grade billed on the line." },
  { title: "Agreed discount on the firm standard rate", detail: "Used only where no explicit rate exists: the firm standard card rate for the grade less the agreed percentage (a grade discount before an all-grades discount)." },
  { title: "Firm standard rate", detail: "Shown for reference only. It is never treated as an agreed rate." },
];

export const SOURCE_TYPE_LABELS: Record<RateSourceType, string> = {
  MANUAL: "Manual entry",
  RATE_IMPORT: "Rate file import",
  NEGOTIATION: "Negotiation / engagement",
  STANDARD_CARD: "Firm standard card",
};

const SOURCE_OPTIONS = (Object.keys(SOURCE_TYPE_LABELS) as RateSourceType[]).map((value) => ({ value, label: SOURCE_TYPE_LABELS[value] }));
const TERM_TYPE_OPTIONS: { value: RateTermType; label: string }[] = [
  { value: "OVERRIDE", label: "Matter override (rate)" },
  { value: "DISCOUNT", label: "Agreed discount (% off standard)" },
];
const NO_TERMS: RateTerm[] = [];

function rateText(amount: number, currency: string) {
  try {
    return money(amount, currency);
  } catch {
    return `${currency} ${amount}`;
  }
}

function subjectText(term: Pick<RateTerm, "subjectType" | "subject">) {
  if (term.subjectType === "ALL") return "All grades";
  return `${term.subjectType === "TIMEKEEPER" ? "Timekeeper" : "Grade"} ${term.subject ?? ""}`;
}

function windowText(from: string | null, to: string | null) {
  if (!from) return "—";
  return to ? `${from} to ${to}` : `${from} onward`;
}

export function RateTermsSection({ agreement, canWrite, onChanged }: {
  agreement: RatebookAgreement;
  canWrite: boolean;
  onChanged: (message: string) => void;
}) {
  const agreementUid = agreement.agreementUid;
  const load = useCallback((signal: AbortSignal) => listRateTerms(agreementUid, signal), [agreementUid]);
  const query = useBillingQuery(load);
  const action = useBillingAction();
  const [adding, setAdding] = useState(false);
  const terms = query.data ?? NO_TERMS;
  const overrides = terms.filter((term) => term.termType === "OVERRIDE");
  const discounts = terms.filter((term) => term.termType === "DISCOUNT");
  const editable = canWrite && agreement.status === "PROPOSED";
  const close = useCallback(() => setAdding(false), []);

  function done(message: string) {
    setAdding(false);
    query.reload();
    onChanged(message);
  }

  function remove(term: RateTerm) {
    void action.run(async () => {
      await removeRateTerm(agreementUid, term.uid);
      done(`Removed the draft ${term.termType === "OVERRIDE" ? "override" : "discount"} for ${subjectText(term).toLowerCase()}.`);
    });
  }

  return (
    <section aria-label="Matter overrides and discounts" className="min-w-0 space-y-4 border-t border-border pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h3 className="text-sm font-bold text-ink">Matter overrides and discounts</h3>
          {terms.length > 0 && <Badge>{terms.length} on this version</Badge>}
        </div>
        {editable && <Button variant={terms.length ? "secondary" : "primary"} onClick={() => setAdding(true)}>Add override or discount</Button>}
      </div>
      <p className={helpClassName}>
        Dated rates for matter {agreement.matterReference ?? "(pending)"} in {agreement.currency}. They belong to this version and are agreed and activated with it.
        {agreement.status !== "PROPOSED" && " To change them, create an amendment."}
      </p>
      <ActionError message={action.error} />
      <QueryFeedback {...query} />
      {!query.loading && !query.error && terms.length === 0 && (
        <EmptyState title="No overrides or discounts" description="Named and grade rates above apply. Add a matter override for a dated rate change, or an agreed discount on the firm standard rate." icon={<HiOutlineScale className="h-5 w-5" />} />
      )}
      {overrides.length > 0 && (
        <TableCard>
          <table className="w-full min-w-[860px] border-collapse text-left text-sm">
            <caption className="sr-only">Matter overrides</caption>
            <thead>
              <tr className={tableHeadRowClassName}>
                <th scope="col" className={thClassName}>Override for</th>
                <th scope="col" className={`${thClassName} text-right`}>Rate</th>
                <th scope="col" className={thClassName}>Effective</th>
                <th scope="col" className={thClassName}>Source</th>
                <th scope="col" className={thClassName}>Recorded</th>
                {editable && <th scope="col" className={thClassName}><span className="sr-only">Actions</span></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {overrides.map((term) => <TermRow key={term.uid} term={term} editable={editable} busy={action.busy} onRemove={remove}
                value={term.rate == null ? "—" : rateText(term.rate, term.currency)} />)}
            </tbody>
          </table>
        </TableCard>
      )}
      {discounts.length > 0 && (
        <TableCard>
          <table className="w-full min-w-[860px] border-collapse text-left text-sm">
            <caption className="sr-only">Agreed discounts on the firm standard rate</caption>
            <thead>
              <tr className={tableHeadRowClassName}>
                <th scope="col" className={thClassName}>Discount for</th>
                <th scope="col" className={`${thClassName} text-right`}>Off standard</th>
                <th scope="col" className={thClassName}>Effective</th>
                <th scope="col" className={thClassName}>Source</th>
                <th scope="col" className={thClassName}>Recorded</th>
                {editable && <th scope="col" className={thClassName}><span className="sr-only">Actions</span></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {discounts.map((term) => <TermRow key={term.uid} term={term} editable={editable} busy={action.busy} onRemove={remove}
                value={term.discountPercent == null ? "—" : `${term.discountPercent}%`} />)}
            </tbody>
          </table>
        </TableCard>
      )}
      {discounts.length > 0 && <p className={helpClassName}>A discount applies only where no override, named or grade rate exists; the expected rate is the firm standard card rate for the grade less the percentage. Use “Resolve a rate” to see the computed rate.</p>}
      <details className={insetClassName}>
        <summary className={`w-fit cursor-pointer rounded-md text-sm font-bold text-ink hover:text-ink/70 ${focusRingClassName}`}>Rate precedence</summary>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-ink/80">
          {RATE_PRECEDENCE.map((step) => <li key={step.title}><span className="font-semibold text-ink">{step.title}.</span> {step.detail}</li>)}
        </ol>
        <p className={`mt-3 ${helpClassName}`}>Proposed or agreed-but-not-active rates are shown for context and never used. Two live agreements for the same matter, conflicting rates, or a rate in another currency put the check in REVIEW; Lysp never converts currencies.</p>
      </details>
      <Modal isOpen={editable && adding} onClose={close} title="Add override or discount" size="2xl">
        {adding && <AddRateTermForm agreement={agreement} onClose={close} onDone={done} />}
      </Modal>
    </section>
  );
}

function TermRow({ term, value, editable, busy, onRemove }: { term: RateTerm; value: string; editable: boolean; busy: boolean; onRemove: (term: RateTerm) => void }) {
  return (
    <tr>
      <th scope="row" className={`${tdClassName} min-w-0 font-normal`}>
        <span className="wrap-anywhere font-semibold text-ink">{subjectText(term)}</span>
        {term.note && <p className={`mt-1 wrap-anywhere ${helpClassName}`}>{term.note}</p>}
      </th>
      <td className={`${numericTdClassName} font-semibold text-ink`}>{value}</td>
      <td className={`${tdClassName} whitespace-nowrap tabular-nums text-ink/80`}>{windowText(term.effectiveFrom, term.effectiveTo)}</td>
      <td className={`${tdClassName} min-w-0 text-ink/80`}>
        <span className="block">{SOURCE_TYPE_LABELS[term.sourceType]}</span>
        {term.sourceReference && <span className={`block wrap-anywhere ${helpClassName}`}>{term.sourceReference}</span>}
        {term.carriedFromUid && <Badge className="mt-1.5 w-fit">Carried from previous version</Badge>}
      </td>
      <td className={`${tdClassName} text-ink/80`}>
        <PersonName uid={term.recordedBy} />
        <span className={`block tabular-nums ${helpClassName}`}>{formatDateTime(term.recordedAt)}</span>
      </td>
      {editable && <td className={`${tdClassName} whitespace-nowrap text-right`}>
        <button type="button" disabled={busy} className={`cursor-pointer text-xs ${linkClassName}`} aria-label={`Remove ${subjectText(term)}`} onClick={() => onRemove(term)}>Remove</button>
      </td>}
    </tr>
  );
}

function AddRateTermForm({ agreement, onClose, onDone }: { agreement: RatebookAgreement; onClose: () => void; onDone: (message: string) => void }) {
  const action = useBillingAction();
  const [termType, setTermType] = useState<RateTermType>("OVERRIDE");
  const [subjectType, setSubjectType] = useState<RateSubjectType>("TIMEKEEPER");
  const [sourceType, setSourceType] = useState<RateSourceType>("MANUAL");
  const [from, setFrom] = useState(agreement.effectiveFrom ?? "");
  const [to, setTo] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const subjectOptions: { value: RateSubjectType; label: string }[] = termType === "OVERRIDE"
    ? [{ value: "TIMEKEEPER", label: "Named timekeeper" }, { value: "GRADE", label: "Grade" }]
    : [{ value: "GRADE", label: "Grade" }, { value: "ALL", label: "All grades" }];

  function changeType(next: string) {
    const type = next as RateTermType;
    setTermType(type);
    setSubjectType(type === "OVERRIDE" ? "TIMEKEEPER" : "ALL");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const subject = String(data.get("subject") ?? "").trim();
    const amount = String(data.get("amount") ?? "").trim();
    const sourceReference = String(data.get("sourceReference") ?? "").trim();
    const next: Record<string, string> = {};
    if (subjectType !== "ALL" && !subject) next.subject = subjectType === "TIMEKEEPER" ? "Enter the timekeeper ID exactly as on invoices." : "Enter the grade.";
    if (termType === "OVERRIDE" && !/^\d{1,15}(?:\.\d{1,4})?$/.test(amount)) next.amount = "Enter a non-negative rate with up to four decimals.";
    if (termType === "DISCOUNT" && !(Number(amount) > 0 && Number(amount) < 100)) next.amount = "Enter a percentage above 0 and below 100.";
    if (!from) next.from = "Choose the first day the term applies.";
    else if (agreement.effectiveFrom && from < agreement.effectiveFrom) next.from = `Must be on or after the agreement start, ${fmtDate(agreement.effectiveFrom)}.`;
    if (to && from && to < from) next.to = "Must be on or after the start date.";
    else if (to && agreement.effectiveTo && to > agreement.effectiveTo) next.to = `Must be on or before the agreement end, ${fmtDate(agreement.effectiveTo)}.`;
    if (sourceType !== "MANUAL" && !sourceReference) next.sourceReference = "Cite the file, negotiation or rate card the rate came from.";
    setErrors(next);
    if (Object.keys(next).length) return;
    void action.run(async () => {
      const term = await addRateTerm(agreement.agreementUid, {
        termType,
        subjectType,
        subject: subjectType === "ALL" ? null : subject,
        rate: termType === "OVERRIDE" ? Number(amount) : null,
        discountPercent: termType === "DISCOUNT" ? Number(amount) : null,
        currency: agreement.currency,
        effectiveFrom: from,
        effectiveTo: to || null,
        sourceType,
        sourceReference: sourceReference || null,
        note: String(data.get("note") ?? "").trim() || null,
      });
      onDone(`Added ${term.termType === "OVERRIDE" ? "matter override" : "discount"} for ${subjectText(term).toLowerCase()} from ${fmtDate(term.effectiveFrom)}.`);
    });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <ActionError message={action.error} />
      <fieldset disabled={action.busy} className="space-y-5">
        <div className={gridClassName}>
          <SelectField label="Term" options={TERM_TYPE_OPTIONS} value={termType} onChange={changeType} />
          <SelectField label="Applies to" options={subjectOptions} value={subjectType} onChange={(value) => setSubjectType(value as RateSubjectType)} />
          {subjectType !== "ALL" && (
            <Field label={subjectType === "TIMEKEEPER" ? "Timekeeper ID" : "Grade"} error={errors.subject} hint={subjectType === "TIMEKEEPER" ? "Must be an approved timekeeper before the version is agreed." : "Matched to the grade billed on the line, ignoring case."}>
              <Input name="subject" maxLength={255} autoComplete="off" error={Boolean(errors.subject)} />
            </Field>
          )}
          <Field label={termType === "OVERRIDE" ? `Rate (${agreement.currency})` : "Discount (% off standard)"} error={errors.amount}>
            <Input name="amount" type="number" inputMode="decimal" min="0" step={termType === "OVERRIDE" ? "0.01" : "0.0001"} error={Boolean(errors.amount)} />
          </Field>
          <Field label="Effective from" error={errors.from}>
            <DatePicker value={from} onChange={setFrom} error={errors.from} />
          </Field>
          <Field label="Effective to (optional)" error={errors.to} hint="Leave empty to run until the agreement version ends.">
            <DatePicker value={to} onChange={setTo} placeholder="Open" error={errors.to} />
          </Field>
          <SelectField label="Source" options={SOURCE_OPTIONS} value={sourceType} onChange={(value) => setSourceType(value as RateSourceType)} />
          <Field label={sourceType === "MANUAL" ? "Source reference (optional)" : "Source reference"} error={errors.sourceReference}>
            <Input name="sourceReference" maxLength={255} autoComplete="off" placeholder="Engagement letter, rate file or card" error={Boolean(errors.sourceReference)} />
          </Field>
          <Field label="Note (optional)" className="sm:col-span-2"><Textarea name="note" rows={2} maxLength={2000} /></Field>
        </div>
        <p className={helpClassName}>Currency is the agreement currency, {agreement.currency}. Periods for the same timekeeper, grade or discount cannot overlap.</p>
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={action.busy}>Add term</Button>
        <Button variant="secondary" onClick={onClose} disabled={action.busy}>Cancel</Button>
      </div>
    </form>
  );
}
