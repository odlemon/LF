"use client";

import { useState, type FormEvent } from "react";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { saveAgreement } from "@/lib/api/modules/ratebook.api";
import { ActionError, Button, ClientField, Field, fieldText, gridClassName, helpClassName, insetClassName, useBillingAction, useBillingClients } from "./billing-ui";
import { useRecordedClientNumber } from "./ClientNumberDrift";
import { gradeLabel, type GradeLabels } from "./gradeLabels";
import { RATE_TYPE_LABELS, type RatebookAgreement, type RatebookRateType } from "./ratebook.types";

const RATE_TYPE_OPTIONS = [
  { value: "", label: "Not chosen yet" },
  ...(Object.entries(RATE_TYPE_LABELS) as [RatebookRateType, string][]).map(([value, label]) => ({ value, label })),
];

function readRates(value: string, label: string) {
  const rates = new Map<string, number>();
  for (const line of value.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const separator = line.lastIndexOf("=");
    const key = separator >= 0 ? line.slice(0, separator).trim() : "";
    const amount = line.slice(separator + 1).trim();
    if (!key || !/^\d{1,15}(?:\.\d{1,4})?$/.test(amount)) {
      throw new Error(`${label} must have one ID and non-negative rate per line, for example TK007=450.`);
    }
    if (rates.has(key)) throw new Error(`${label} contains the ID ${key} more than once.`);
    rates.set(key, Number(amount));
  }
  return Object.fromEntries(rates);
}

function displayRates(rates?: Record<string, number>) {
  return Object.entries(rates ?? {}).map(([id, amount]) => `${id}=${amount}`).join("\n");
}

const EMPTY_GRADE_LABELS: GradeLabels = new Map();

export function AgreementForm({ agreement, clients, onSaved, gradeLabels = EMPTY_GRADE_LABELS }: {
  agreement?: RatebookAgreement;
  clients: ReturnType<typeof useBillingClients>;
  onSaved: (agreement: RatebookAgreement) => void;
  gradeLabels?: GradeLabels;
}) {
  const action = useBillingAction();
  const [chosenClient, setChosenClient] = useState(agreement?.clientProfileUid ?? "");
  const recordedNumber = useRecordedClientNumber(chosenClient || undefined);
  const clientNumberText = agreement?.externalClientNumber && !chosenClient ? agreement.externalClientNumber
    : !chosenClient ? "Choose a client"
    : recordedNumber === undefined ? "Reading the client record…"
    : recordedNumber === "" ? "Not recorded on the client yet" : recordedNumber;
  const candidates = Object.entries(agreement?.gradeRateCandidates ?? {}).filter(([, values]) => values.length > 1);
  const fixedScope = !!agreement?.previousAgreementUid;
  const [rateType, setRateType] = useState<string>(agreement?.rateType ?? "");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void action.run(async () => {
      const result = await saveAgreement({
        clientProfileUid: fieldText(form, "clientProfileUid"),
        externalClientNumber: null,
        matterReference: fieldText(form, "matterReference") || null,
        currency: fieldText(form, "currency").toUpperCase(),
        effectiveFrom: fieldText(form, "effectiveFrom") || null,
        effectiveTo: fieldText(form, "effectiveTo") || null,
        timekeeperRates: readRates(fieldText(form, "timekeeperRates"), "Named rates"),
        gradeRates: readRates(fieldText(form, "gradeRates"), "Grade rates"),
        approvedTimekeeperIds: fieldText(form, "approvedTimekeepers").split(/\r?\n/).map((id) => id.trim()).filter(Boolean),
        rateType: (rateType || null) as RatebookRateType | null,
      }, agreement?.agreementUid);
      onSaved(result);
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      {agreement && <h3 className="text-sm font-bold text-ink">Edit proposed agreement</h3>}
      <ActionError message={action.error} />
      <fieldset disabled={action.busy} className="space-y-5">
        <div className={gridClassName}>
          <ClientField clients={clients} defaultValue={agreement?.clientProfileUid} onChange={setChosenClient} readOnly={fixedScope || agreement?.source === "ENGAGEMENT_PACK"} />
          <Field label="Client number" hint="Never typed here: it is read from the client record, where it is entered once."><Input value={clientNumberText} readOnly disabled /></Field>
          <Field label="Matter reference"><Input name="matterReference" defaultValue={agreement?.matterReference ?? ""} readOnly={fixedScope} placeholder="M-007" /></Field>
          <Field label="Currency"><Input name="currency" pattern="[A-Za-z]{3}" maxLength={3} defaultValue={agreement?.currency} readOnly={fixedScope || agreement?.source === "ENGAGEMENT_PACK"} placeholder="GBP" required /></Field>
          <Field label="Effective from"><Input name="effectiveFrom" type="date" defaultValue={agreement?.effectiveFrom ?? ""} /></Field>
          <Field label="Effective to"><Input name="effectiveTo" type="date" defaultValue={agreement?.effectiveTo ?? ""} /></Field>
          <Select label="Rate type" ariaLabel="Rate type" options={RATE_TYPE_OPTIONS} value={rateType} onChange={setRateType} />
        </div>
        <p className={helpClassName}>Before marking agreed: record the client’s PMS number on its coverage, and enter the rate type, matter reference, start date and at least one rate, and add every named timekeeper with a rate to the approved list.</p>
        <p className={helpClassName}>These are the base rates for the whole agreement period. Dated matter overrides and agreed discounts on the firm standard rate are added under “Matter overrides and discounts” on the agreement and follow the same agree and activate steps.</p>
        {candidates.length > 0 && <div className={`${insetClassName} text-sm`}>
          <p className="font-bold text-ink">Imported grades with multiple rates</p>
          <p className={helpClassName}>Confirm one rate for each grade in the Grade rates field before marking the proposal agreed.</p>
          <ul className="mt-2 space-y-1 font-semibold">{candidates.map(([grade, rates]) => <li key={grade}>{gradeLabel(grade, gradeLabels)} <span className="font-mono text-xs font-normal text-ink/55">{grade}</span> · {rates.join(", ")} {agreement?.currency}</li>)}</ul>
        </div>}
        <div className={gridClassName}>
          <Field label="Grade rates" hint="One per line, ID=rate."><Textarea name="gradeRates" rows={4} defaultValue={displayRates(agreement?.gradeRates)} placeholder="PARTNER=450" /></Field>
          <Field label="Named rates" hint="One per line, ID=rate."><Textarea name="timekeeperRates" rows={4} defaultValue={displayRates(agreement?.timekeeperRates)} placeholder="TK007=450" /></Field>
          <Field label="Approved timekeeper IDs" className="sm:col-span-2"><Textarea name="approvedTimekeepers" rows={3} defaultValue={agreement?.approvedTimekeeperIds.join("\n")} placeholder="One ID per line" /></Field>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-border pt-5">
          <Button type="submit" loading={action.busy}>Save proposed agreement</Button>
        </div>
      </fieldset>
    </form>
  );
}
