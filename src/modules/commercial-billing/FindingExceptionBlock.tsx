"use client";

import { localToday } from "@/lib/utils/format";
import { useState } from "react";
import type { FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Input, Textarea } from "@/components/ui/Input";
import { decideFindingException, requestFindingException, withdrawFindingException } from "@/lib/api/modules/preflight.api";
import {
  ActionError, Button, Field, SelectField, Timeline, TimelineItem, checkboxClassName, helpClassName, labelClassName, linkClassName,
  money, useBillingAction,
} from "./billing-ui";
import { RequestRevisionBadges, RequestRevisionNotes } from "./RequestRevisionNotes";
import type { ExceptionEvent, FindingException, PreflightReviewer, RequestLifecycle } from "./preflight.types";
import { formatDate, formatDateTime } from "@/lib/utils/format";
import { formatDate as fmtDate } from "@/lib/utils/format";

type Decision = "EXCEPTION_ACCEPTED" | "EXCEPTION_DECLINED";

const DECISION_OPTIONS = [
  { value: "EXCEPTION_ACCEPTED", label: "Accept exception" },
  { value: "EXCEPTION_DECLINED", label: "Decline" },
];

const quietActionClassName = `${linkClassName} w-fit cursor-pointer text-xs text-ink/70`;

/** The API compares the expiry against the UTC date. */
function todayUtc() {
  return localToday();
}

function eventTitle(event: ExceptionEvent) {
  switch (event.type) {
    case "EXCEPTION_REQUESTED": return `Exception requested from ${event.reviewerName} · ${event.recordedByName}`;
    case "EXCEPTION_ACCEPTED": return `Exception accepted · ${event.recordedByName}`;
    case "EXCEPTION_DECLINED": return `Exception declined · ${event.recordedByName}`;
    // System events, recorded when a corrected revision was uploaded, as the user who uploaded it.
    case "EXCEPTION_CARRIED_FORWARD": return `Carried to a corrected revision · upload by ${event.recordedByName}`;
    case "EXCEPTION_INVALIDATED": return `Invalidated by a corrected revision · upload by ${event.recordedByName}`;
    default: return `Request withdrawn · ${event.recordedByName}`;
  }
}

/**
 * Partner exception on one verified finding: request → pending → accept / decline → history.
 * The sibling of the "Partner review" block; the finding itself is rendered by the caller and never hidden.
 */
export function FindingExceptionBlock({ findingKey, exception, events, currency, canWrite, canReview, checkIsLatest, currentUserUid, reviewers, checkUid, requestLifecycle = [], onSaved }: {
  findingKey: string;
  exception?: FindingException;
  events: ExceptionEvent[];
  currency: string;
  canWrite: boolean;
  canReview: boolean;
  checkIsLatest: boolean;
  currentUserUid: string;
  reviewers: PreflightReviewer[];
  checkUid: string;
  /** R35: this finding's requests on this revision, plus stale ones from earlier revisions awaiting reissue. */
  requestLifecycle?: RequestLifecycle[];
  onSaved: () => void;
}) {
  const action = useBillingAction();
  const [showRequest, setShowRequest] = useState(false);
  const [reviewerUid, setReviewerUid] = useState("");
  const [requestReason, setRequestReason] = useState("");
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [withdrawReason, setWithdrawReason] = useState("");
  const [decision, setDecision] = useState<Decision>("EXCEPTION_ACCEPTED");
  const [decisionReason, setDecisionReason] = useState("");
  const [conditions, setConditions] = useState("");
  const [expiresOn, setExpiresOn] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [understood, setUnderstood] = useState(false);

  const latest = events.at(-1);
  const pendingEvent = latest?.type === "EXCEPTION_REQUESTED" ? latest : undefined;
  const pending = Boolean(pendingEvent) || exception?.state === "PENDING" || exception?.requestPending === true;
  const pendingRequestUid = pendingEvent?.requestUid ?? exception?.requestUid ?? null;
  const pendingReviewerUid = pendingEvent?.reviewerUid ?? exception?.reviewerUid ?? null;
  const pendingReviewerName = pendingEvent?.reviewerName ?? exception?.reviewerName ?? "the assigned partner";
  const state = exception?.state;
  const accepted = state === "ACCEPTED";
  const declined = state === "DECLINED";
  const expired = state === "EXPIRED";
  const assignedToCurrentUser = pending && pendingReviewerUid === currentUserUid;
  // A decision recorded on this revision; a carried acceptance has no event here, so fall back to the standing entry.
  const ruling = events.findLast((event) => event.type === "EXCEPTION_ACCEPTED" || event.type === "EXCEPTION_DECLINED");
  const decidedBy = exception?.reviewerName ?? ruling?.recordedByName;
  const decidedOn = exception?.decidedAt ?? ruling?.recordedAt;
  const canRequest = canWrite && checkIsLatest && !pending && !accepted;
  const otherReviewers = reviewers.filter((reviewer) => reviewer.uid !== currentUserUid);
  const acceptValid = understood && (!expiresOn || expiresOn >= todayUtc());
  const decisionValid = decisionReason.trim().length >= 10 && (decision === "EXCEPTION_ACCEPTED" ? acceptValid : nextAction.trim().length >= 10);

  // A corrected revision closed the request on this revision (carried or stale); the lifecycle badges say which.
  const closedByRevision = latest?.type === "EXCEPTION_CARRIED_FORWARD" || latest?.type === "EXCEPTION_INVALIDATED";

  if (!exception && events.length === 0 && !canRequest && requestLifecycle.length === 0) return null;

  function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void action.run(async () => {
      await requestFindingException(checkUid, { findingKey, reviewerUid, reason: requestReason.trim() });
      setRequestReason("");
      setReviewerUid("");
      setShowRequest(false);
      onSaved();
    });
  }

  function submitWithdrawal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pendingRequestUid) return;
    void action.run(async () => {
      await withdrawFindingException(checkUid, pendingRequestUid, withdrawReason.trim());
      setWithdrawReason("");
      setShowWithdraw(false);
      onSaved();
    });
  }

  function submitDecision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pendingRequestUid || !decisionValid) return;
    void action.run(async () => {
      await decideFindingException(checkUid, pendingRequestUid, decision === "EXCEPTION_ACCEPTED" ? {
        decision,
        reason: decisionReason.trim(),
        ...(conditions.trim() ? { conditions: conditions.trim() } : {}),
        ...(expiresOn ? { expiresOn } : {}),
        clientApprovalNotImplied: true,
      } : { decision, reason: decisionReason.trim(), nextAction: nextAction.trim() });
      setDecisionReason("");
      setConditions("");
      setExpiresOn("");
      setNextAction("");
      setUnderstood(false);
      onSaved();
    });
  }

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-field/40 p-4">
      <ActionError message={action.error} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className={labelClassName}>Partner exception</h4>
        <div className="flex flex-wrap items-center gap-2">
          {accepted && <Badge variant="primary">Exception accepted</Badge>}
          {declined && <Badge variant="error">Exception declined</Badge>}
          {expired && <Badge>Exception expired</Badge>}
          <RequestRevisionBadges entries={requestLifecycle} checkUid={checkUid} />
          {pending ? <Badge variant="warning">Exception pending</Badge> : !exception && !closedByRevision && <Badge>{latest?.type === "EXCEPTION_WITHDRAWN" ? "Withdrawn" : "Not requested"}</Badge>}
        </div>
      </div>

      {pending && <div role="status" className="space-y-1">
        <p className="font-semibold text-ink">Partner exception requested · assigned to {pendingReviewerName}</p>
        {pendingEvent && <p className="text-xs text-ink/60">Requested by {pendingEvent.recordedByName} · {formatDateTime(pendingEvent.recordedAt)}</p>}
        <p className="text-ink/80">{pendingEvent?.reason ?? exception?.reason}</p>
      </div>}

      {accepted && exception && <div role="status" className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          {exception.standingExceptionUid && <Badge variant="info">Standing exception</Badge>}
          <p className="font-semibold text-ink">{exception.standingExceptionUid ? "Accepted by standing exception" : "Accepted as a firm exception"}{decidedBy ? `${exception.standingExceptionUid ? " created by" : " by"} ${decidedBy}` : ""}{decidedOn ? ` · ${formatDate(decidedOn)}` : ""}</p>
        </div>
        {exception.reason && <p className="text-ink/80">{exception.reason}</p>}
        {exception.conditions && <p className="text-ink/80">Conditions: {exception.conditions}</p>}
        {exception.expiresOn && <p className="text-ink/80">Covers until {fmtDate(exception.expiresOn)}</p>}
        <p className="text-ink/80">Expected write-down <span className="font-semibold tabular-nums text-ink">{money(exception.acceptedExposure ?? exception.exposure, currency)}</span></p>
        {exception.carriedFromCheckUid && <p className={helpClassName}>Carried forward from an earlier revision</p>}
        {exception.standingExceptionUid && <p className={helpClassName}>Auto-accepted under a standing partner exception. Each use is recorded in the use audit trail under Preflight Exceptions.</p>}
        <p className={helpClassName}>The finding stays on record. This is the firm&apos;s internal decision and does not record client approval.</p>
      </div>}

      {declined && exception && <div role="status" className="space-y-1">
        <p className="font-semibold text-ink">Exception declined{decidedBy ? ` by ${decidedBy}` : ""} · corrective action remains required.</p>
        {exception.nextAction && <p className="text-ink/80">Next action: {exception.nextAction}</p>}
      </div>}

      {expired && exception && <p role="status" className="text-ink/80">The accepted exception{exception.expiresOn ? ` expired on ${fmtDate(exception.expiresOn)}` : " has expired"}. The finding counts again.</p>}

      {assignedToCurrentUser && canReview && checkIsLatest && <form className="space-y-4 border-t border-border pt-4" onSubmit={submitDecision}>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Exception decision" ariaLabel="Exception decision" value={decision} onChange={(value) => setDecision(value as Decision)} options={DECISION_OPTIONS} />
        </div>
        <Field label="Reason for this decision">
          <Textarea rows={3} minLength={10} maxLength={2000} required value={decisionReason} onChange={(event) => setDecisionReason(event.target.value)} placeholder="Record what you considered and why you reached this decision." />
        </Field>
        {decision === "EXCEPTION_ACCEPTED" && <>
          <Field label="Conditions" hint="Optional.">
            <Textarea rows={2} maxLength={2000} value={conditions} onChange={(event) => setConditions(event.target.value)} placeholder="Any limit or condition attached to this acceptance." />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Expires on" hint="Optional. Applies up to and including this day.">
              <Input type="date" min={todayUtc()} value={expiresOn} onChange={(event) => setExpiresOn(event.target.value)} />
            </Field>
          </div>
          <label className="flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" required checked={understood} onChange={(event) => setUnderstood(event.target.checked)} className={`mt-0.5 ${checkboxClassName}`} />
            <span className="font-semibold text-ink">I understand this records the firm&apos;s internal decision and does not record client approval.</span>
          </label>
        </>}
        {decision === "EXCEPTION_DECLINED" && <Field label="Corrective action / next step">
          <Textarea rows={2} minLength={10} maxLength={2000} required value={nextAction} onChange={(event) => setNextAction(event.target.value)} placeholder="State what the billing team must do before this invoice goes out." />
        </Field>}
        <Button type="submit" disabled={action.busy || !decisionValid}>
          {action.busy ? "Saving exception decision…" : "Record exception decision"}
        </Button>
      </form>}
      {pending && !assignedToCurrentUser && <p className={helpClassName}>Awaiting the assigned partner. Only that reviewer can decide this request.</p>}
      {pending && canWrite && checkIsLatest && pendingRequestUid && (showWithdraw ? <form className="space-y-4 border-t border-border pt-4" onSubmit={submitWithdrawal}>
        <Field label="Reason for withdrawing">
          <Textarea rows={2} minLength={10} maxLength={2000} required value={withdrawReason} onChange={(event) => setWithdrawReason(event.target.value)} placeholder="Explain why this exception request is no longer needed." />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="secondary" disabled={action.busy || withdrawReason.trim().length < 10}>{action.busy ? "Withdrawing request…" : "Confirm withdrawal"}</Button>
          <Button variant="secondary" disabled={action.busy} onClick={() => { setShowWithdraw(false); setWithdrawReason(""); }}>Cancel</Button>
        </div>
      </form> : <button type="button" className={quietActionClassName} onClick={() => setShowWithdraw(true)}>Withdraw request</button>)}

      {canRequest && (showRequest ? <form className="space-y-4 border-t border-border pt-4" onSubmit={submitRequest}>
        <p className={helpClassName}>Use this when the firm intends to bill this item despite the finding. The finding stays on record.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Assign partner"
            ariaLabel="Assign exception approver"
            value={reviewerUid}
            onChange={setReviewerUid}
            placeholder="Choose an authorized reviewer"
            options={otherReviewers.map((reviewer) => ({ value: reviewer.uid, label: reviewer.displayName }))}
          />
        </div>
        {otherReviewers.length === 0 && <p role="note" className={helpClassName}>No other authorized partner reviewer is available. Ask a firm administrator to assign PREFLIGHT_REVIEW.</p>}
        <Field label="Why this should be accepted">
          <Textarea rows={3} minLength={10} maxLength={2000} required value={requestReason} onChange={(event) => setRequestReason(event.target.value)} placeholder="Explain why the firm intends to bill this item as it stands." />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={action.busy || !reviewerUid || requestReason.trim().length < 10}>
            {action.busy ? "Sending exception request…" : "Send exception request"}
          </Button>
          <Button variant="secondary" disabled={action.busy} onClick={() => { setShowRequest(false); setRequestReason(""); }}>Cancel</Button>
        </div>
      </form> : <button type="button" className={quietActionClassName} onClick={() => setShowRequest(true)}>Request partner exception</button>)}
      {!checkIsLatest && <p className={helpClassName}>Partner exceptions are limited to the latest invoice revision.</p>}
      <RequestRevisionNotes entries={requestLifecycle} checkUid={checkUid} canWrite={canWrite} onSaved={onSaved} />

      {events.length > 0 && <div className="space-y-3 border-t border-border pt-4">
        <h5 className={labelClassName}>Exception history</h5>
        <Timeline ariaLabel="Partner exception history">
          {events.map((event) => <TimelineItem key={event.uid} title={<>{eventTitle(event)} · {formatDateTime(event.recordedAt)}</>}>
            <p>{event.reason}</p>
            {event.conditions && <p>Conditions: {event.conditions}</p>}
            {event.expiresOn && <p>Expires on {fmtDate(event.expiresOn)}</p>}
            {event.nextAction && <p>Next action: {event.nextAction}</p>}
          </TimelineItem>)}
        </Timeline>
      </div>}
    </div>
  );
}
