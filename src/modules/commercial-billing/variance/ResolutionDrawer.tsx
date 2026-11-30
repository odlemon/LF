"use client";

import { useCallback, useState } from "react";
import type { FormEvent } from "react";
import { Drawer } from "@/components/ui/Drawer";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useAuth } from "@/hooks/useAuth";
import {
  assignDiscrepancy, getDiscrepancy, listRateVarianceAssignees, resolveDiscrepancy,
} from "@/lib/api/modules/rate-variance.api";
import { PersonName } from "../PersonName";
import {
  ActionError, Button, Detail, EmptyNote, Field, QueryFeedback, TableCard, Timeline, TimelineItem, helpClassName, insetClassName,
  numericTdClassName, tableHeadRowClassName, tdClassName, thClassName, useBillingAction, useBillingQuery,
} from "../billing-ui";
import type { DiscrepancyDetail, ItemEvent, ResolutionKind } from "./rate-variance.types";
import {
  ItemStatusBadge, KindBadge, RESOLUTION_LABELS, RecurringBadge, amount, dateTime, hours, subjectLabel,
} from "./variance-ui";
import { formatDate as fmtDate } from "@/lib/utils/format";

const RESOLUTION_HELP: Record<ResolutionKind, string> = {
  CORRECTED_IN_PMS: "The billed rate was wrong and has been fixed in the practice management system.",
  AGREEMENT_AMENDED: "The agreement was wrong or out of date; link the amended Ratebook agreement.",
  ACCEPTED_AS_BILLED: "The billed rate stands. Say why, for example a client-approved exception.",
  WRITE_OFF: "The difference will be written off. Record the money in the invoice outcome ledger as a WRITE_OFF reduction.",
};

export function ResolutionDrawer({ itemUid, canWrite, onClose, onChanged }: {
  itemUid: string | null;
  canWrite: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  return (
    <Drawer isOpen={!!itemUid} onClose={onClose} title="Rate discrepancy" size="xl">
      {itemUid && <ResolutionBody key={itemUid} itemUid={itemUid} canWrite={canWrite} onChanged={onChanged} />}
    </Drawer>
  );
}

function ResolutionBody({ itemUid, canWrite, onChanged }: { itemUid: string; canWrite: boolean; onChanged: () => void }) {
  const load = useCallback((signal: AbortSignal) => getDiscrepancy(itemUid, signal), [itemUid]);
  const query = useBillingQuery(load);
  const [detail, setDetail] = useState<DiscrepancyDetail>();
  const current = detail ?? query.data;

  if (!current) return <QueryFeedback loading={query.loading} error={query.error} reload={query.reload} />;

  const updated = (next: DiscrepancyDetail) => {
    setDetail(next);
    onChanged();
  };
  const { item } = current;

  return (
    <div className="min-w-0 space-y-6">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <KindBadge kind={item.kind} />
          <ItemStatusBadge status={item.status} />
          {item.recurring && <RecurringBadge />}
        </div>
        <h3 className="text-lg font-bold tracking-tight text-ink wrap-anywhere">{item.matterReference} · {subjectLabel(item.subjectType, item.subject)}</h3>
        <dl className={`${insetClassName} grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4`}>
          <Detail label="Variance"><span className="tabular-nums">{amount(item.varianceAmount, item.currency, true)}</span></Detail>
          <Detail label="Billed"><span className="tabular-nums">{amount(item.billedAmount, item.currency)}</span></Detail>
          <Detail label="Hours"><span className="tabular-nums">{hours(item.hours)}</span></Detail>
          <Detail label="Lines"><span className="tabular-nums">{item.lineCount}</span></Detail>
          <Detail label="Invoices"><span className="tabular-nums">{current.recurrence.invoiceCount}</span></Detail>
          <Detail label="Months"><span className="tabular-nums">{current.recurrence.periodCount}</span></Detail>
          <Detail label="Assignee"><PersonName uid={item.assigneeUid} fallback="Unassigned" /></Detail>
          <Detail label="Uploaded by">{item.uploadedBy.map((uid, index) => <span key={uid}>{index > 0 && ", "}<PersonName uid={uid} /></span>)}</Detail>
        </dl>
        {item.recurring && (
          <p className={helpClassName}>Recurring: seen on {current.recurrence.invoiceReferences.join(", ")} across {current.recurrence.periods.join(", ")}.</p>
        )}
        {item.restatedLineCount > 0 && <p className={helpClassName}>{item.restatedLineCount} earlier line{item.restatedLineCount === 1 ? " was" : "s were"} restated by a later extract and no longer count.</p>}
      </section>

      {canWrite && item.status !== "RESOLVED" && <WorkForms detail={current} onUpdated={updated} />}

      <section className="space-y-3">
        <h4 className="text-sm font-bold text-ink">Billed lines</h4>
        <TableCard>
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead>
              <tr className={tableHeadRowClassName}>
                <th className={thClassName}>Invoice</th>
                <th className={thClassName}>Date</th>
                <th className={`${thClassName} text-right`}>Hours</th>
                <th className={`${thClassName} text-right`}>Billed rate</th>
                <th className={`${thClassName} text-right`}>Agreed rate</th>
                <th className={`${thClassName} text-right`}>Variance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {current.lines.map((line) => (
                <tr key={line.uid} className={line.current ? "" : "text-ink/45 line-through"}>
                  <td className={tdClassName}><span className="font-semibold">{line.invoiceReference}</span><span className="block text-xs text-ink/50">Row {line.sourceRowId}</span></td>
                  <td className={`${tdClassName} whitespace-nowrap tabular-nums`}>{fmtDate(line.serviceDate)}</td>
                  <td className={numericTdClassName}>{hours(line.hours)}</td>
                  <td className={numericTdClassName}>{amount(line.billedRate, line.currency)}</td>
                  <td className={numericTdClassName} title={line.explanation ?? undefined}>{amount(line.agreedRate, line.currency)}</td>
                  <td className={numericTdClassName}>{amount(line.varianceAmount, line.currency, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
        {current.lines[0]?.explanation && <p className={`${helpClassName} wrap-anywhere`}>Ratebook: {current.lines[0].explanation}</p>}
      </section>

      <section className="space-y-3">
        <h4 className="text-sm font-bold text-ink">History</h4>
        {current.events.length === 0 ? <EmptyNote>No one has picked this up yet.</EmptyNote> : (
          <Timeline ariaLabel="Discrepancy history">
            {[...current.events].reverse().map((event) => <EventItem key={event.uid} event={event} />)}
          </Timeline>
        )}
      </section>
    </div>
  );
}

function EventItem({ event }: { event: ItemEvent }) {
  const title = event.type === "ASSIGNED" ? <>Assigned to <PersonName uid={event.assigneeUid} /></>
    : event.type === "RESOLVED" ? <>Resolved: {event.resolution ? RESOLUTION_LABELS[event.resolution] : "Resolved"}</>
      : <>Reopened by a new extract</>;
  return (
    <TimelineItem title={title} meta={<><PersonName uid={event.recordedBy} /> · {dateTime(event.recordedAt)}</>}>
      {event.reason && <p>{event.reason}</p>}
      {event.agreementUid && <p className="break-all text-xs">Agreement {event.agreementUid}</p>}
    </TimelineItem>
  );
}

function WorkForms({ detail, onUpdated }: { detail: DiscrepancyDetail; onUpdated: (next: DiscrepancyDetail) => void }) {
  const { user } = useAuth();
  const assigneesQuery = useBillingQuery(listRateVarianceAssignees);
  const assignAction = useBillingAction();
  const resolveAction = useBillingAction();
  const [assignee, setAssignee] = useState(detail.item.assigneeUid ?? "");
  const [resolution, setResolution] = useState<ResolutionKind>("CORRECTED_IN_PMS");
  const isUploader = !!user?.id && detail.item.uploadedBy.includes(user.id);
  const assignedElsewhere = !!detail.item.assigneeUid && !!user?.id && detail.item.assigneeUid !== user.id;
  const eligible = (assigneesQuery.data ?? []).filter((person) => !detail.item.uploadedBy.includes(person.uid));

  function assign() {
    if (!assignee) return;
    void assignAction.run(async () => onUpdated(await assignDiscrepancy(detail.item.uid, assignee)));
  }

  function resolve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const reason = String(form.get("reason") ?? "").trim();
    const agreementUid = String(form.get("agreementUid") ?? "").trim();
    void resolveAction.run(async () => {
      if ((resolution === "ACCEPTED_AS_BILLED" || resolution === "WRITE_OFF") && !reason) throw new Error("Give a reason for this resolution.");
      if (resolution === "AGREEMENT_AMENDED" && !agreementUid) throw new Error("Enter the amended agreement ID.");
      onUpdated(await resolveDiscrepancy(detail.item.uid, {
        resolution,
        reason: reason || null,
        agreementUid: resolution === "AGREEMENT_AMENDED" ? agreementUid : null,
      }));
    });
  }

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <section className={`${insetClassName} space-y-3`} aria-label="Assign">
        <h4 className="text-sm font-bold text-ink">Assign</h4>
        <ActionError message={assignAction.error} />
        <Select
          label="Rates team member"
          ariaLabel="Rates team member"
          value={assignee}
          onChange={setAssignee}
          placeholder={assigneesQuery.loading ? "Loading…" : "Choose a person"}
          options={eligible.map((person) => ({ value: person.uid, label: person.name }))}
          disabled={assignAction.busy}
        />
        <p className={helpClassName}>Only people with Ratebook write access who did not upload the extract are listed.</p>
        <Button variant="secondary" loading={assignAction.busy} disabled={!assignee || assignee === detail.item.assigneeUid} onClick={assign}>Assign</Button>
      </section>

      <form onSubmit={resolve} className={`${insetClassName} space-y-3`} aria-label="Resolve">
        <h4 className="text-sm font-bold text-ink">Resolve</h4>
        <ActionError message={resolveAction.error} />
        {isUploader ? (
          <p className={helpClassName}>You uploaded an extract this discrepancy comes from, so a different person on the rates team must resolve it.</p>
        ) : assignedElsewhere ? (
          <p className={helpClassName}>This discrepancy is assigned to <PersonName uid={detail.item.assigneeUid} />. Only they can resolve it.</p>
        ) : (
          <fieldset disabled={resolveAction.busy} className="space-y-3">
            <Select
              label="Resolution"
              ariaLabel="Resolution"
              value={resolution}
              onChange={(value) => setResolution(value as ResolutionKind)}
              options={(Object.keys(RESOLUTION_LABELS) as ResolutionKind[]).map((kind) => ({ value: kind, label: RESOLUTION_LABELS[kind] }))}
            />
            <p className={helpClassName}>{RESOLUTION_HELP[resolution]}</p>
            {resolution === "AGREEMENT_AMENDED" && (
              <Field label="Amended agreement ID"><Input name="agreementUid" maxLength={36} placeholder="Agreement UID" required /></Field>
            )}
            <Field label={resolution === "ACCEPTED_AS_BILLED" || resolution === "WRITE_OFF" ? "Reason" : "Note (optional)"}>
              <Textarea name="reason" rows={3} maxLength={2000} />
            </Field>
            <Button type="submit" loading={resolveAction.busy}>Record resolution</Button>
          </fieldset>
        )}
      </form>
    </div>
  );
}
