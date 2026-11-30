"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import type { BadgeVariant } from "@/components/ui/Badge";
import { Badge } from "@/components/ui/Badge";
import { DatePicker } from "@/components/ui/DatePicker";
import { Input } from "@/components/ui/Input";
import { resolveRate } from "@/lib/api/modules/ratebook.api";
import {
  ActionError, Button, EmptyNote, Field, TableCard, gridClassName, helpClassName, humanLabel, insetClassName, labelClassName, money,
  numericTdClassName, tableHeadRowClassName, tdClassName, thClassName, useBillingAction,
} from "./billing-ui";
import { PersonName } from "./PersonName";
import { SOURCE_TYPE_LABELS } from "./RateTermsSection";
import type { RateCandidate, RateLayer, RateResolutionPreview, RatebookAgreement, ResolutionStatus } from "./ratebook.types";
import { formatDateTime } from "@/lib/utils/format";
import { formatDate as fmtDate } from "@/lib/utils/format";

const LAYER_LABELS: Record<RateLayer, string> = {
  MATTER_OVERRIDE: "Matter override",
  NAMED_TIMEKEEPER: "Named rate",
  GRADE: "Grade rate",
  DISCOUNTED_STANDARD: "Discount on standard",
  STANDARD_REFERENCE: "Standard (reference)",
  PROPOSED: "Proposed",
};

const STATUS_LABELS: Record<ResolutionStatus, { label: string; variant: BadgeVariant }> = {
  RESOLVED: { label: "Rate applies", variant: "success" },
  NO_AGREED_RATE: { label: "No agreed rate · REVIEW", variant: "warning" },
  NO_AGREEMENT: { label: "No live agreement · REVIEW", variant: "warning" },
  AMBIGUOUS: { label: "Ambiguous · REVIEW", variant: "warning" },
  CURRENCY_MISMATCH: { label: "Currency mismatch · REVIEW", variant: "warning" },
};

function rateText(amount: number | null, currency: string | null) {
  if (amount == null) return "—";
  if (!currency) return String(amount);
  try {
    return money(amount, currency);
  } catch {
    return `${currency} ${amount}`;
  }
}

function localToday() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/** "Resolve a rate": asks the backend which Ratebook layer would apply to a line and shows every candidate. */
export function RateResolutionTool({ agreement }: { agreement: RatebookAgreement }) {
  const action = useBillingAction();
  const [serviceDate, setServiceDate] = useState(() => agreement.effectiveFrom && agreement.effectiveFrom > localToday() ? agreement.effectiveFrom : localToday());
  const [result, setResult] = useState<RateResolutionPreview>();
  const [inputError, setInputError] = useState<string>();
  const matter = agreement.matterReference;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const timekeeperId = String(data.get("timekeeperId") ?? "").trim();
    const grade = String(data.get("grade") ?? "").trim();
    const currency = String(data.get("currency") ?? "").trim().toUpperCase();
    if (!timekeeperId && !grade) return setInputError("Enter a timekeeper ID, a grade, or both.");
    if (!serviceDate) return setInputError("Choose the service date.");
    if (!/^[A-Z]{3}$/.test(currency)) return setInputError("Enter a three-letter currency code.");
    setInputError(undefined);
    void action.run(async () => {
      setResult(await resolveRate({
        clientProfileUid: agreement.clientProfileUid,
        matterReference: matter ?? "",
        timekeeperId: timekeeperId || null,
        grade: grade || null,
        serviceDate,
        currency,
      }));
    });
  }

  const resolution = result?.resolution;
  const status = resolution ? STATUS_LABELS[resolution.status] : undefined;

  return (
    <section aria-label="Resolve a rate" className="min-w-0 space-y-4 border-t border-border pt-5">
      <div>
        <h3 className="text-sm font-bold text-ink">Resolve a rate</h3>
        <p className={`mt-1 ${helpClassName}`}>Shows which rate Preflight would hold a line to for this client matter, and why. Every version of the matter is considered; only a live version in the line currency is used.</p>
      </div>
      {!matter ? <EmptyNote>Add a matter reference to this agreement to resolve rates.</EmptyNote> : <>
        <form onSubmit={submit} noValidate className={`${insetClassName} space-y-4`}>
          <ActionError message={inputError ?? action.error} />
          <fieldset disabled={action.busy} className={`${gridClassName} lg:grid-cols-4`}>
            <Field label="Timekeeper ID"><Input name="timekeeperId" maxLength={255} autoComplete="off" placeholder="TK007" /></Field>
            <Field label="Grade"><Input name="grade" maxLength={255} autoComplete="off" placeholder="Partner" /></Field>
            <Field label="Service date"><DatePicker value={serviceDate} onChange={setServiceDate} /></Field>
            <Field label="Line currency"><Input name="currency" maxLength={3} defaultValue={agreement.currency} autoComplete="off" /></Field>
          </fieldset>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" loading={action.busy}>Resolve rate</Button>
            <span className={`min-w-0 wrap-anywhere ${helpClassName}`}>Matter {matter}</span>
          </div>
        </form>
        {resolution && status && (
          <div aria-live="polite" className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant={status.variant}>{status.label}</Badge>
              {resolution.appliedLayer && <Badge>{LAYER_LABELS[resolution.appliedLayer]}</Badge>}
              {resolution.expectedRate != null && <span className="text-lg font-bold tabular-nums text-ink">{rateText(resolution.expectedRate, resolution.currency)}</span>}
            </div>
            <p className="wrap-anywhere text-sm text-ink/80">{resolution.explanation}</p>
            {resolution.applied?.recordedBy && <p className={helpClassName}>Recorded by <PersonName uid={resolution.applied.recordedBy} />{resolution.applied.recordedAt ? ` · ${formatDateTime(resolution.applied.recordedAt)}` : ""}</p>}
            {resolution.candidates.length > 0 && <CandidateTable title="Candidates considered" candidates={resolution.candidates} />}
            {resolution.proposed.length > 0 && <CandidateTable title="Proposed rates (context only, never used)" candidates={resolution.proposed} />}
            {result.agreements.length > 0 && (
              <div className="min-w-0">
                <h4 className={labelClassName}>Agreement versions dated over {fmtDate(result.request.serviceDate)}</h4>
                <ul className="mt-2 space-y-1 text-sm text-ink/80">
                  {result.agreements.map((item) => <li key={item.agreementUid} className="wrap-anywhere">v{item.version} · {humanLabel(item.status)} · {item.currency} · {item.reason}</li>)}
                </ul>
              </div>
            )}
          </div>
        )}
      </>}
    </section>
  );
}

function CandidateTable({ title, candidates }: { title: string; candidates: RateCandidate[] }) {
  return (
    <div className="min-w-0 space-y-2">
      <h4 className={labelClassName}>{title}</h4>
      <TableCard>
        <table className="w-full min-w-[820px] border-collapse text-left text-sm">
          <thead>
            <tr className={tableHeadRowClassName}>
              <th scope="col" className={thClassName}>Layer</th>
              <th scope="col" className={thClassName}>Basis</th>
              <th scope="col" className={`${thClassName} text-right`}>Rate</th>
              <th scope="col" className={thClassName}>Effective</th>
              <th scope="col" className={thClassName}>Source</th>
              <th scope="col" className={thClassName}>Use</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {candidates.map((candidate, index) => (
              <tr key={`${candidate.layer}-${candidate.termUid ?? candidate.agreementUid ?? "std"}-${index}`} className={candidate.applied ? "bg-field" : undefined}>
                <td className={`${tdClassName} whitespace-nowrap font-semibold text-ink`}>{LAYER_LABELS[candidate.layer]}{candidate.agreementVersion != null ? ` · v${candidate.agreementVersion}` : ""}</td>
                <td className={`${tdClassName} min-w-0 wrap-anywhere text-ink/80`}>{candidate.description}{candidate.discountPercent != null ? ` (${candidate.discountPercent}% off ${rateText(candidate.standardRate, candidate.currency)})` : ""}</td>
                <td className={`${numericTdClassName} font-semibold text-ink`}>{rateText(candidate.rate, candidate.currency)}</td>
                <td className={`${tdClassName} whitespace-nowrap tabular-nums text-ink/80`}>{candidate.effectiveFrom ? `${fmtDate(candidate.effectiveFrom)}${candidate.effectiveTo ? ` to ${fmtDate(candidate.effectiveTo)}` : " onward"}` : "—"}</td>
                <td className={`${tdClassName} min-w-0 text-ink/80`}>
                  <span className="block">{candidate.sourceType ? SOURCE_TYPE_LABELS[candidate.sourceType] : "—"}</span>
                  {candidate.sourceReference && <span className={`block wrap-anywhere ${helpClassName}`}>{candidate.sourceReference}</span>}
                </td>
                <td className={`${tdClassName} whitespace-nowrap`}>{candidate.applied ? <Badge variant="success">Applied</Badge> : candidate.usedForCompliance ? <Badge>Lower precedence</Badge> : <Badge>Reference only</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}
