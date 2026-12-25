"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Badge } from "@/components/ui/Badge";
import { Input, Textarea } from "@/components/ui/Input";
import {
  createStandingException, listStandingExceptionEligibleCodes, listStandingExceptions, revokeStandingException,
} from "@/lib/api/modules/preflight.api";
import { formatDate, formatDateTime, localToday } from "@/lib/utils/format";
import {
  ActionError, Button, Field, PanelHeader, QueryFeedback, SelectField, TableCard, Uid, checkboxClassName, eyebrowClassName,
  helpClassName, humanLabel, labelClassName, linkClassName, money, panelClassName, tableHeadRowClassName, tdClassName, thClassName,
  useBillingAction, useBillingClients, useBillingQuery,
} from "./billing-ui";
import { STANDING_EXCEPTION_LIFECYCLE_LABELS, standingExceptionLifecycle } from "./standingExceptionLifecycle";
import type { StandingException } from "./preflight.types";

function plusDaysIso(days: number) {
  return localToday(new Date(Date.now() + days * 24 * 60 * 60 * 1000));
}

/**
 * REQ-095: standing partner exceptions for a client, finding rule and period, with an optional cap.
 * Each auto-accepted finding is listed with its exposure and check link as the use audit trail.
 */
export function StandingExceptionsPanel({ clients, canReview, onChanged }: {
  clients: ReturnType<typeof useBillingClients>;
  canReview: boolean;
  onChanged?: () => void;
}) {
  const loadExceptions = useCallback((signal: AbortSignal) => listStandingExceptions(signal), []);
  const exceptions = useBillingQuery(loadExceptions);
  const loadCodes = useCallback((signal: AbortSignal) => listStandingExceptionEligibleCodes(signal), []);
  const codes = useBillingQuery(loadCodes);

  const [showForm, setShowForm] = useState(false);
  const [clientProfileUid, setClientProfileUid] = useState("");
  const [findingCode, setFindingCode] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState(localToday());
  const [effectiveTo, setEffectiveTo] = useState(plusDaysIso(30));
  const [capAmount, setCapAmount] = useState("");
  const [capCurrency, setCapCurrency] = useState("USD");
  const [reason, setReason] = useState("");
  const [understood, setUnderstood] = useState(false);
  const action = useBillingAction();

  const hasCap = capAmount.trim() !== "";
  const capValid = !hasCap || (Number(capAmount) > 0 && /^[A-Za-z]{3}$/.test(capCurrency.trim()));
  const formValid = clientProfileUid !== "" && findingCode !== "" && effectiveFrom !== "" && effectiveTo !== ""
    && effectiveTo >= effectiveFrom && reason.trim().length >= 10 && understood && capValid;

  function resetForm() {
    setClientProfileUid("");
    setFindingCode("");
    setEffectiveFrom(localToday());
    setEffectiveTo(plusDaysIso(30));
    setCapAmount("");
    setCapCurrency("USD");
    setReason("");
    setUnderstood(false);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!formValid) return;
    void action.run(async () => {
      await createStandingException({
        clientProfileUid,
        findingCode,
        effectiveFrom,
        effectiveTo,
        reason: reason.trim(),
        ...(hasCap ? { capAmount: Number(capAmount), capCurrency: capCurrency.trim().toUpperCase() } : {}),
        clientApprovalNotImplied: true,
      });
      resetForm();
      setShowForm(false);
      exceptions.reload();
      onChanged?.();
    });
  }

  function clientName(uid: string) {
    return clients.find((client) => client.uid === uid)?.name ?? <Uid>{uid}</Uid>;
  }

  return (
    <section id="exceptions" aria-label="Exceptions" className={`${panelClassName} space-y-4`}>
      <PanelHeader
        title="Exceptions"
        description="Standing partner exceptions for a client, rule and period, with an optional cap. A matching finding on a later check is auto-accepted and every use is recorded below. A standing exception is the firm's internal decision and never a record of client approval."
        actions={canReview && !showForm ? <Button onClick={() => setShowForm(true)}>New standing exception</Button> : undefined}
      />
      <QueryFeedback {...exceptions} />
      <QueryFeedback {...codes} />
      <ActionError message={action.error} />

      {showForm && <form className="space-y-4 rounded-2xl border border-border bg-field/40 p-4" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          {clients.length > 0 ? <SelectField
            label="Client"
            ariaLabel="Standing exception client"
            value={clientProfileUid}
            onChange={setClientProfileUid}
            placeholder="Choose a client"
            options={clients.map((client) => ({ value: client.uid, label: client.name, description: client.uid }))}
          /> : <Field label="Client profile">
            <Input name="clientProfileUid" value={clientProfileUid} onChange={(event) => setClientProfileUid(event.currentTarget.value)} placeholder="Enter the client profile ID" required />
          </Field>}
          <SelectField
            label="Rule"
            ariaLabel="Standing exception rule"
            value={findingCode}
            onChange={setFindingCode}
            placeholder="Choose an eligible finding rule"
            options={(codes.data ?? []).map((code) => ({ value: code, label: humanLabel(code) }))}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Period starts" hint="Applies to checks evaluated from this day.">
            <Input type="date" aria-label="Standing exception start date" value={effectiveFrom} onChange={(event) => setEffectiveFrom(event.currentTarget.value)} required />
          </Field>
          <Field label="Period ends" hint="Applies up to and including this day.">
            <Input type="date" aria-label="Standing exception end date" min={effectiveFrom} value={effectiveTo} onChange={(event) => setEffectiveTo(event.currentTarget.value)} required />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Cap amount" hint="Optional. Maximum total exposure auto-accepted under this exception.">
            <Input type="number" min="0" step="0.01" aria-label="Standing exception cap amount" value={capAmount} onChange={(event) => setCapAmount(event.currentTarget.value)} placeholder="No cap" />
          </Field>
          <Field label="Cap currency" hint="Required with a cap; a bill in another currency is not auto-accepted.">
            <Input maxLength={3} aria-label="Standing exception cap currency" value={capCurrency} onChange={(event) => setCapCurrency(event.currentTarget.value.toUpperCase())} placeholder="USD" disabled={!hasCap} />
          </Field>
        </div>
        <Field label="Reason for this standing exception">
          <Textarea rows={3} minLength={10} maxLength={2000} required value={reason} onChange={(event) => setReason(event.currentTarget.value)} placeholder="Record why the firm pre-approves this recurring exception and any limits." />
        </Field>
        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input type="checkbox" required checked={understood} onChange={(event) => setUnderstood(event.target.checked)} className={`mt-0.5 ${checkboxClassName}`} />
          <span className="font-semibold text-ink">I understand this records the firm&apos;s internal decision and does not record client approval.</span>
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={action.busy || !formValid}>{action.busy ? "Creating standing exception…" : "Create standing exception"}</Button>
          <Button variant="secondary" disabled={action.busy} onClick={() => { setShowForm(false); resetForm(); }}>Cancel</Button>
        </div>
      </form>}

      {!exceptions.loading && exceptions.data?.length === 0 && <p className="text-sm text-ink/60">No standing exceptions yet.{canReview ? " Create one to auto-accept a recurring finding." : ""}</p>}
      {!!exceptions.data?.length && <ul className="space-y-4">
        {exceptions.data.map((exception) => <StandingExceptionCard
          key={exception.uid}
          exception={exception}
          clientName={clientName(exception.clientProfileUid)}
          canReview={canReview}
          onRevoked={() => { exceptions.reload(); onChanged?.(); }}
        />)}
      </ul>}
    </section>
  );
}

function StandingExceptionCard({ exception, clientName, canReview, onRevoked }: {
  exception: StandingException;
  clientName: ReactNode;
  canReview: boolean;
  onRevoked: () => void;
}) {
  const action = useBillingAction();
  const [showRevoke, setShowRevoke] = useState(false);
  const [revokeReason, setRevokeReason] = useState("");
  const active = exception.status === "ACTIVE";
  const lifecycle = standingExceptionLifecycle(exception, localToday());
  const lifecycleEyebrow = lifecycle === "EFFECTIVE" ? "Standing exception" : `${humanLabel(lifecycle)} standing exception`;
  const lifecycleVariant = lifecycle === "EFFECTIVE" ? "success" : lifecycle === "SCHEDULED" ? "info" : lifecycle === "EXPIRED" ? "warning" : undefined;
  const lifecycleNote = lifecycle === "SCHEDULED"
    ? `Starts ${formatDate(exception.effectiveFrom)}. New checks before then are not accepted under this exception.`
    : lifecycle === "EXPIRED"
      ? `Ended ${formatDate(exception.effectiveTo)}. Recorded uses stay visible; later checks are not accepted under this exception.`
      : null;
  const capText = exception.capAmount != null
    ? `${money(exception.usedAmount, exception.capCurrency ?? "USD")} of ${money(exception.capAmount, exception.capCurrency ?? "USD")} cap used`
    : `No cap · ${exception.uses.length} ${exception.uses.length === 1 ? "use" : "uses"} recorded`;

  function submitRevoke(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (revokeReason.trim().length < 10) return;
    void action.run(async () => {
      await revokeStandingException(exception.uid, revokeReason.trim());
      setRevokeReason("");
      setShowRevoke(false);
      onRevoked();
    });
  }

  return (
    <li className="space-y-4 rounded-2xl border border-border bg-field/40 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={eyebrowClassName}>{lifecycleEyebrow}</p>
          <h3 className="mt-0.5 flex flex-wrap items-center gap-2 font-bold text-ink">
            {clientName} · {humanLabel(exception.findingCode)}
          </h3>
          <p className="mt-1 text-sm text-ink/70">{formatDate(exception.effectiveFrom)} – {formatDate(exception.effectiveTo)} · {capText}</p>
          <p className="mt-1 text-xs text-ink/60">Created by {exception.createdByName} · {formatDateTime(exception.createdAt)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={lifecycleVariant}>{STANDING_EXCEPTION_LIFECYCLE_LABELS[lifecycle]}</Badge>
          {canReview && active && !showRevoke && <Button variant="secondary" onClick={() => setShowRevoke(true)}>Revoke</Button>}
        </div>
      </div>
      <p className="text-sm text-ink/80">{exception.reason}</p>
      {lifecycleNote && <p className="text-xs text-ink/60">{lifecycleNote}</p>}
      {exception.status === "REVOKED" && <p className="text-xs text-ink/60">
        Revoked by {exception.revokedByName} · {formatDateTime(exception.revokedAt)}{exception.revokeReason ? ` · ${exception.revokeReason}` : ""}
      </p>}
      <ActionError message={action.error} />
      {showRevoke && <form className="space-y-3 border-t border-border pt-3" onSubmit={submitRevoke}>
        <Field label="Reason for revoking">
          <Textarea rows={2} minLength={10} maxLength={2000} required value={revokeReason} onChange={(event) => setRevokeReason(event.currentTarget.value)} placeholder="Explain why this standing exception is no longer approved." />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="secondary" disabled={action.busy || revokeReason.trim().length < 10}>{action.busy ? "Revoking…" : "Confirm revocation"}</Button>
          <Button variant="secondary" disabled={action.busy} onClick={() => { setShowRevoke(false); setRevokeReason(""); }}>Cancel</Button>
        </div>
      </form>}

      <div className="space-y-2 border-t border-border pt-3">
        <h4 className={labelClassName}>Use audit trail <span className="font-normal">· {exception.uses.length}</span></h4>
        {exception.uses.length === 0
          ? <p className={helpClassName}>{lifecycle === "REVOKED" || lifecycle === "EXPIRED" ? "No uses were recorded under this exception." : "No uses recorded yet. A matching finding on a later check is auto-accepted and listed here."}</p>
          : <TableCard>
            <table className="w-full min-w-[720px] border-collapse text-left text-sm" aria-label="Standing exception use audit trail">
              <thead>
                <tr className={tableHeadRowClassName}>
                  <th scope="col" className={thClassName}>Invoice</th>
                  <th scope="col" className={thClassName}>Rule</th>
                  <th scope="col" className={`${thClassName} text-right`}>Exposure</th>
                  <th scope="col" className={thClassName}>Used at</th>
                  <th scope="col" className={thClassName}>Check</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {exception.uses.map((use) => <tr key={use.uid}>
                  <td className={`${tdClassName} font-semibold`}>{use.invoiceReference}</td>
                  <td className={tdClassName}>{humanLabel(use.findingCode)}</td>
                  <td className={`${tdClassName} whitespace-nowrap text-right tabular-nums font-semibold`}>{money(use.exposureAmount, use.currency)}</td>
                  <td className={`${tdClassName} whitespace-nowrap text-ink/70`}>{formatDateTime(use.usedAt)}</td>
                  <td className={tdClassName}>
                    <Link href={`/commercial-billing?view=preflight&check=${encodeURIComponent(use.checkUid)}`} className={`${linkClassName} text-xs`}>Open check</Link>
                    <Uid className="mt-0.5 block">{use.findingKey}</Uid>
                  </td>
                </tr>)}
              </tbody>
            </table>
          </TableCard>}
      </div>
    </li>
  );
}
