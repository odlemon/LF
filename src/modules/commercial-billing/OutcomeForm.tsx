"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Input } from "@/components/ui/Input";
import { recordOutcome } from "@/lib/api/modules/preflight.api";
import { ActionError, Button, Field, SelectField, fieldText, gridClassName, humanLabel, insetClassName, useBillingAction } from "./billing-ui";
import { OUTCOME_TYPES } from "./preflight.types";
import type { CreateOutcome, InvoiceCheck, RecordableOutcomeType } from "./preflight.types";

export type PendingPaymentAttempt = { idempotencyKey: string; occurredOn: string; paymentAmount: string };

function pendingPaymentStorageKey(invoiceUid: string) {
  return `lysp.preflight.pending-payment:${invoiceUid}`;
}

export function readPendingPayment(invoiceUid: string): PendingPaymentAttempt | null {
  try {
    const raw = sessionStorage.getItem(pendingPaymentStorageKey(invoiceUid));
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<PendingPaymentAttempt>;
    if (typeof value.idempotencyKey !== "string" || typeof value.occurredOn !== "string" || typeof value.paymentAmount !== "string") return null;
    return value as PendingPaymentAttempt;
  } catch {
    return null;
  }
}

export function OutcomeForm({ check, pendingPayment, onSaved, onCancel }: { check: InvoiceCheck; pendingPayment: PendingPaymentAttempt | null; onSaved: () => void; onCancel: () => void }) {
  const [type, setType] = useState<RecordableOutcomeType>(pendingPayment ? "PAYMENT_RECEIVED" : OUTCOME_TYPES[0]);
  const [occurredOn, setOccurredOn] = useState(pendingPayment?.occurredOn ?? "");
  const [paymentAmount, setPaymentAmount] = useState(pendingPayment?.paymentAmount ?? "");
  const action = useBillingAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const occurredOnValue = fieldText(form, "occurredOn");
    void action.run(async () => {
      let outcome: CreateOutcome;
      let submittedPaymentKey: string | null = null;
      if (type === "PAYMENT_RECEIVED") {
        const amountText = fieldText(form, "paymentAmount");
        const previous = readPendingPayment(check.invoiceUid);
        const attempt = previous && previous.occurredOn === occurredOnValue && previous.paymentAmount === amountText
          ? previous
          : { idempotencyKey: crypto.randomUUID(), occurredOn: occurredOnValue, paymentAmount: amountText };
        sessionStorage.setItem(pendingPaymentStorageKey(check.invoiceUid), JSON.stringify(attempt));
        submittedPaymentKey = attempt.idempotencyKey;
        outcome = { type, occurredOn: occurredOnValue, paymentAmount: Number(amountText), idempotencyKey: attempt.idempotencyKey };
      } else if (type === "REDUCED") {
        outcome = { type, occurredOn: occurredOnValue, reductionAmount: Number(fieldText(form, "reductionAmount")) };
      } else {
        outcome = { type, occurredOn: occurredOnValue };
      }
      await recordOutcome(check.uid, outcome);
      if (submittedPaymentKey && readPendingPayment(check.invoiceUid)?.idempotencyKey === submittedPaymentKey) {
        sessionStorage.removeItem(pendingPaymentStorageKey(check.invoiceUid));
      }
      onSaved();
    });
  }

  return (
    <form onSubmit={submit} className={`${insetClassName} space-y-4`}>
      <ActionError message={action.error} />
      <fieldset disabled={action.busy} className="space-y-4">
        <div className={gridClassName}>
          <SelectField label="Outcome" value={type} onChange={(value) => setType(value as RecordableOutcomeType)} options={OUTCOME_TYPES.map((value) => ({ value, label: humanLabel(value) }))} />
          <Field label="Date observed"><Input name="occurredOn" type="date" required value={occurredOn} onChange={(event) => setOccurredOn(event.target.value)} /></Field>
          {type === "REDUCED" && <Field label={`Reduction amount (${check.currency})`}><Input name="reductionAmount" type="number" min="0" step="any" required /></Field>}
          {type === "PAYMENT_RECEIVED" && <Field label={`Payment amount (${check.currency})`}><Input name="paymentAmount" type="number" min="0.0001" step="any" required value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} /></Field>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={action.busy}>Save outcome</Button>
          <Button variant="secondary" onClick={onCancel}>Cancel</Button>
        </div>
      </fieldset>
    </form>
  );
}
