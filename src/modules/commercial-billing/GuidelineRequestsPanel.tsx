"use client";

import { usePermission } from "@/hooks/usePermission";
import { PERMISSIONS } from "@/lib/utils/permissions";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Input, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import {
  createGuidelineRequest, getGuidelineRequestEmailDraft, listGuidelineCoverageGaps, listGuidelineRequestReminders, listGuidelineRequestEvents, listGuidelineRequests,
  listGuidelineSourceDocuments, sendGuidelineRequestToClientPortal, updateGuidelineRequest,
} from "@/lib/api/modules/preflight.api";
import type { GuidelineRequestEmailDraft } from "@/lib/api/modules/preflight.api";
import type { GuidelineCoverageGap, GuidelineRequest, GuidelineRequestEvent, GuidelineRequestReminder, GuidelineRequestStatus, GuidelineSourceDocument } from "./preflight.types";
import { dueBadge, newRequestBlockedReason } from "./guidelineRequestDue";
import { PersonName } from "./PersonName";
import {
  ActionError, Button, ClientField, EmptyNote, Field, PanelHeader, QueryFeedback, SelectField, StatusBadge, Timeline, TimelineItem, Uid,
  checkboxClassName, fieldText, focusRingClassName, gridClassName, helpClassName, humanLabel, insetClassName, useBillingAction, useBillingQuery,
} from "./billing-ui";
import { formatDate, formatDateTime } from "@/lib/utils/format";
import { formatDate as fmtDate } from "@/lib/utils/format";
import { SkeletonLines } from "@/components/ui/Skeleton";

const nextStatuses: Record<GuidelineRequestStatus, GuidelineRequestStatus[]> = {
  REQUESTED: ["SENT", "CANCELLED"],
  SENT: ["RESPONSE_RECEIVED", "DOCUMENT_RECEIVED", "CANCELLED"],
  RESPONSE_RECEIVED: ["DOCUMENT_RECEIVED", "CANCELLED"],
  DOCUMENT_RECEIVED: ["CANCELLED"],
  CLOSED: [],
  CANCELLED: [],
};
const noEndDateReason = "Source confirms no end date";

export function GuidelineRequestsPanel({ clients, canWrite, refreshKey, onDraftGuideline }: {
  clients: ReturnType<typeof import("./billing-ui").useBillingClients>;
  canWrite: boolean;
  refreshKey: number;
  onDraftGuideline: (request: GuidelineRequest) => void;
}) {
  const requests = useBillingQuery(listGuidelineRequests);
  const coverageGaps = useBillingQuery(listGuidelineCoverageGaps);
  const reminders = useBillingQuery(listGuidelineRequestReminders);
  const [showForm, setShowForm] = useState(false);
  const [draftClientUid, setDraftClientUid] = useState("");
  const action = useBillingAction();
  const clientName = (uid: string) => clients.find((client) => client.uid === uid)?.name ?? uid;
  const requestableClientUids = new Set((coverageGaps.data ?? [])
    .filter((gap) => !gap.activeRequestUid).map((gap) => gap.clientProfileUid));
  const requestableClients = clients.filter((client) => requestableClientUids.has(client.uid));
  const blockedReason = coverageGaps.loading ? null : newRequestBlockedReason(coverageGaps.data);

  const reloadRequests = requests.reload;
  const reloadCoverageGaps = coverageGaps.reload;
  const reloadReminders = reminders.reload;
  useEffect(() => {
    if (refreshKey > 0) {
      reloadRequests();
      reloadCoverageGaps();
      reloadReminders();
    }
  }, [refreshKey, reloadRequests, reloadCoverageGaps, reloadReminders]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void action.run(async () => {
      await createGuidelineRequest({
        clientProfileUid: fieldText(data, "clientProfileUid"),
        entityProfileUid: fieldText(data, "entityProfileUid") || undefined,
        matterReference: fieldText(data, "matterReference") || undefined,
        ownerUid: fieldText(data, "ownerUid") || undefined,
        dueOn: fieldText(data, "dueOn") || undefined,
      });
      setShowForm(false);
      setDraftClientUid("");
      requests.reload();
      coverageGaps.reload();
      reminders.reload();
    });
  }

  return (
    <div className="space-y-5 border-t border-border pt-6" aria-label="Guideline request tracker">
      <PanelHeader
        as="h3"
        title="Guideline requests"
        description="Track requests and client replies. Sending requests and publishing rules remain human actions."
        actions={canWrite && <Button variant="secondary" disabled={coverageGaps.loading || requestableClients.length === 0}
          aria-describedby={blockedReason ? "guideline-new-request-reason" : undefined}
          onClick={() => { setDraftClientUid(""); setShowForm(true); }}>New request</Button>}
      />
      {canWrite && blockedReason && <p id="guideline-new-request-reason" className={helpClassName}>{blockedReason}</p>}
      {!showForm && <ActionError message={action.error} />}
      {!!reminders.data?.length && (
        <div className={`${insetClassName} space-y-3`} aria-label="Guideline requests due soon or overdue">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="text-sm font-bold text-ink">Due soon or overdue</h4>
            <span className="text-xs text-ink/60">Dates in your firm’s timezone</span>
          </div>
          <ul className="divide-y divide-border">
            {reminders.data.map((reminder) => (
              <li key={reminder.requestUid} className="flex min-w-0 flex-wrap items-baseline justify-between gap-2 py-2 text-sm">
                <span className="min-w-0 truncate font-semibold text-ink">{clientName(reminder.clientProfileUid)}</span>
                <span className="flex items-center gap-2 text-xs tabular-nums text-ink/70">
                  {humanLabel(reminder.status)} · due {formatDate(reminder.dueOn)}
                  <DueBadgeView reminder={reminder} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className={`${insetClassName} space-y-3`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="text-sm font-bold text-ink">Missing or expired coverage</h4>
          <span className="text-xs text-ink/60">Based on published guideline dates for today</span>
        </div>
        <QueryFeedback {...coverageGaps} />
        {!coverageGaps.loading && coverageGaps.data?.length === 0 && <p className="text-sm text-ink/60">No e-billed client profiles need a current published guideline.</p>}
        {!!coverageGaps.data?.length && <ul className="divide-y divide-border">
          {coverageGaps.data.map((gap) => <CoverageGapRow key={gap.clientProfileUid} gap={gap}
            canWrite={canWrite} onRequest={() => { setDraftClientUid(gap.clientProfileUid); setShowForm(true); }} />)}
        </ul>}
      </div>
      <Modal isOpen={canWrite && showForm} onClose={() => setShowForm(false)} title="Start a guideline request" size="2xl">
        <form onSubmit={submit} className="space-y-5">
          <ActionError message={action.error} />
          <div className={gridClassName}>
            <ClientField clients={requestableClients} value={draftClientUid} onChange={setDraftClientUid} />
            <Field label="Matter reference (optional)"><Input name="matterReference" maxLength={255} placeholder="Client or matter reference" /></Field>
            <Field label="Owner user ID"><Input name="ownerUid" maxLength={128} placeholder="Leave blank to assign to yourself" /></Field>
            <Field label="Due date"><Input name="dueOn" type="date" /></Field>
          </div>
          <p className={helpClassName}>Guideline requests are client-level. Entity-specific guideline coverage is not modeled in this workflow yet.</p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={action.busy}>Create request</Button>
            <Button variant="secondary" disabled={action.busy} onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </form>
      </Modal>
      <QueryFeedback {...requests} />
      {!requests.loading && requests.data?.length === 0 && <EmptyNote>No guideline requests are being tracked.</EmptyNote>}
      {!!requests.data?.length && <ul className="space-y-3">
        {requests.data.map((request) => <RequestCard key={request.uid} request={request}
          reminder={reminders.data?.find((reminder) => reminder.requestUid === request.uid)}
          clientName={clientName(request.clientProfileUid)} canWrite={canWrite} onSaved={() => { requests.reload(); reminders.reload(); }}
          onDraftGuideline={() => onDraftGuideline(request)} />)}
      </ul>}
    </div>
  );
}

function CoverageGapRow({ gap, canWrite, onRequest }: {
  gap: GuidelineCoverageGap; canWrite: boolean; onRequest: () => void;
}) {
  return <li className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
    <div className="min-w-0">
      <p className="text-sm font-semibold text-ink">{gap.clientName}</p>
      <p className="text-xs text-ink/60">{gap.coverageStatus === "EXPIRED"
        ? `Expired${gap.lastCoverageTo ? ` on ${fmtDate(gap.lastCoverageTo)}` : ""}`
        : "No published guideline is effective today"}</p>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <StatusBadge status={gap.coverageStatus} />
      {gap.activeRequestUid
        ? <span className="text-xs text-ink/65">Request {humanLabel(gap.activeRequestStatus ?? "REQUESTED")}{gap.activeRequestDueOn ? ` · due ${fmtDate(gap.activeRequestDueOn)}` : ""}</span>
        : canWrite && <Button variant="secondary" onClick={onRequest}>Start guideline request</Button>}
    </div>
  </li>;
}

function RequestCard({ request, reminder, clientName, canWrite, onSaved, onDraftGuideline }: {
  request: GuidelineRequest; reminder: GuidelineRequestReminder | undefined; clientName: string; canWrite: boolean; onSaved: () => void; onDraftGuideline: () => void;
}) {
  const action = useBillingAction();
  const [documents, setDocuments] = useState<GuidelineSourceDocument[]>([]);
  const [documentsError, setDocumentsError] = useState<string>();
  const [historyOpen, setHistoryOpen] = useState(false);
  // History is keyed by request version, so loading is derived rather than set inside the effect.
  const historyKey = historyOpen ? `${request.uid}:${request.updatedAt}` : null;
  const [loadedHistory, setLoadedHistory] = useState<{ key: string; events: GuidelineRequestEvent[]; error?: string }>();
  const historyCurrent = loadedHistory && loadedHistory.key === historyKey ? loadedHistory : undefined;
  const history = historyCurrent?.events ?? [];
  const historyError = historyCurrent?.error;
  const historyLoading = historyKey !== null && !historyCurrent;
  const delivery = useBillingAction();
  const [emailDraft, setEmailDraft] = useState<GuidelineRequestEmailDraft>();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    listGuidelineSourceDocuments(request.clientProfileUid, controller.signal).then(setDocuments, (error: unknown) => {
      if (!controller.signal.aborted) setDocumentsError(error instanceof Error ? error.message : "Could not load client guideline PDFs.");
    });
    return () => controller.abort();
  }, [request.clientProfileUid]);

  useEffect(() => {
    if (!historyKey) return;
    const controller = new AbortController();
    listGuidelineRequestEvents(request.uid, controller.signal).then(
      (events) => { if (!controller.signal.aborted) setLoadedHistory({ key: historyKey, events }); },
      (error: unknown) => {
        if (!controller.signal.aborted) setLoadedHistory({ key: historyKey, events: [], error: error instanceof Error ? error.message : "Could not load request history." });
      });
    return () => controller.abort();
  }, [historyKey, request.uid]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void action.run(async () => {
      await updateGuidelineRequest(request.uid, {
        status: fieldText(data, "status") as GuidelineRequestStatus,
        ownerUid: fieldText(data, "ownerUid") || undefined,
        dueOn: fieldText(data, "dueOn") || undefined,
        clientResponse: fieldText(data, "clientResponse"),
        sourceDocumentUid: fieldText(data, "sourceDocumentUid") || undefined,
        coverageFrom: fieldText(data, "coverageFrom") || undefined,
        coverageTo: fieldText(data, "coverageTo") || undefined,
        coverageDatesUnavailableReason: data.get("coverageToOpenEnded") === "on"
          ? noEndDateReason
          : fieldText(data, "coverageDatesUnavailableReason") || undefined,
        note: fieldText(data, "note") || undefined,
      });
      onSaved();
    });
  }

  const options = [request.status, ...nextStatuses[request.status]];
  const lyspTeam = usePermission(PERMISSIONS.USAGE_CROSS_FIRM_READ);
  const locked = Boolean(request.linkedGuidelineUid);
  const summaryClassName = `w-fit cursor-pointer rounded-full text-xs font-bold text-ink/70 hover:text-ink ${focusRingClassName}`;
  return (
    <li className="space-y-3 rounded-2xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-ink">{clientName}{request.entityProfileUid ? ` · entity ${request.entityProfileUid}` : ""}{request.matterReference ? ` · matter ${request.matterReference}` : ""}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink/60">
            <span>Owner <PersonName uid={request.ownerUid} />{request.dueOn ? ` · Due ${fmtDate(request.dueOn)}` : " · No due date"}</span>
            {!["CLOSED", "CANCELLED"].includes(request.status) && <DueBadgeView reminder={reminder} />}
          </div>
          {request.linkedGuidelineUid && <p className="mt-1 text-xs text-ink/60">Guideline draft linked{lyspTeam && <> · <Uid>{request.linkedGuidelineUid}</Uid></>}</p>}
          {canWrite && request.status === "DOCUMENT_RECEIVED" && request.linkedGuidelineUid
            && <p role="status" className={`mt-1 ${helpClassName}`}>Awaiting publication and its effective date; the linked request will close automatically when the guideline is current.</p>}
          {canWrite && request.status === "DOCUMENT_RECEIVED"
            && <p className={`mt-1 ${helpClassName}`}>To abandon this request, select Cancelled and record the reason. A linked draft remains available for separate review.</p>}
          {request.clientResponse && <p className="mt-2 max-w-3xl text-sm text-ink/75">Client response: {request.clientResponse}</p>}
          {request.coverageFrom && <p className="mt-1 text-xs text-ink/60">Coverage {fmtDate(request.coverageFrom)} to {fmtDate(request.coverageTo)}</p>}
        </div>
        <Badge className="shrink-0" variant={request.status === "CLOSED" ? "success" : request.status === "CANCELLED" ? "neutral" : "warning"}>
          {humanLabel(request.status)}
        </Badge>
      </div>
      {canWrite && request.status === "REQUESTED" && <div className="space-y-3">
        <ActionError message={delivery.error} />
        <div className="flex flex-wrap gap-2">
          <Button loading={delivery.busy} onClick={() => void delivery.run(async () => { await sendGuidelineRequestToClientPortal(request.uid); onSaved(); })}>Send to client portal</Button>
          <Button variant="secondary" disabled={delivery.busy} onClick={() => void delivery.run(async () => { setCopied(false); setEmailDraft(await getGuidelineRequestEmailDraft(request.uid)); })}>Draft email instead</Button>
        </div>
        <p className={helpClassName}>The portal needs an active client portal user. Without one, send the drafted email yourself and mark the request sent.</p>
        {emailDraft && <div className={`${insetClassName} space-y-2 text-sm`}>
          <p><span className="font-bold text-ink">To</span> {emailDraft.to ?? "No client contact email on record"}</p>
          <p><span className="font-bold text-ink">Subject</span> {emailDraft.subject}</p>
          <pre className="max-w-full whitespace-pre-wrap break-words font-sans text-ink/80">{emailDraft.body}</pre>
          <Button variant="secondary" onClick={() => {
            void navigator.clipboard.writeText(`Subject: ${emailDraft.subject}\n\n${emailDraft.body}`).then(() => setCopied(true));
          }}>{copied ? "Copied" : "Copy email"}</Button>
        </div>}
      </div>}
      {request.status === "SENT" && <p className={helpClassName}>Waiting for the client to answer or upload its guidelines.</p>}
      {canWrite && request.status === "DOCUMENT_RECEIVED" && request.sourceDocumentUid && !request.linkedGuidelineUid
        && <Button variant="secondary" onClick={onDraftGuideline}>Draft guideline from received PDF</Button>}
      {canWrite && options.length > 1 && <details>
        <summary className={summaryClassName}>Update request</summary>
        <form onSubmit={submit} className={`${insetClassName} mt-3 grid min-w-0 gap-4 sm:grid-cols-2`}>
          <SelectField label="Status" name="status" defaultValue={request.status} options={options.map((status) => ({ value: status, label: humanLabel(status) }))} />
          <Field label="Owner user ID"><Input name="ownerUid" defaultValue={request.ownerUid} maxLength={128} required /></Field>
          <Field label="Due date"><Input name="dueOn" type="date" defaultValue={request.dueOn ?? ""} /></Field>
          <SelectField
            label="Received guideline PDF"
            name="sourceDocumentUid"
            defaultValue={request.sourceDocumentUid ?? ""}
            disabled={locked}
            options={[{ value: "", label: "No document attached" }, ...documents.map((document) => ({ value: document.uid, label: document.originalFileName }))]}
          />
          <Field label="Coverage starts"><Input name="coverageFrom" type="date" defaultValue={request.coverageFrom ?? ""} disabled={locked} /></Field>
          <Field label="Coverage ends"><Input name="coverageTo" type="date" defaultValue={request.coverageTo ?? ""} disabled={locked} /></Field>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink/75 sm:col-span-2">
            <input name="coverageToOpenEnded" type="checkbox" defaultChecked={request.coverageDatesUnavailableReason === noEndDateReason}
              disabled={locked} className={checkboxClassName} />
            The source explicitly states there is no end date
          </label>
          <Field label="Reason coverage dates are unavailable" className="sm:col-span-2"><Input name="coverageDatesUnavailableReason"
            defaultValue={request.coverageDatesUnavailableReason === noEndDateReason ? "" : request.coverageDatesUnavailableReason ?? ""}
            maxLength={1000} placeholder="Required when the date range cannot be determined" disabled={locked} /></Field>
          {locked && <p className={`${helpClassName} sm:col-span-2`}>The received PDF and coverage dates are locked to the linked draft. Update the draft before publication if a correction is needed.</p>}
          <Field label="Client response"><Textarea name="clientResponse" defaultValue={request.clientResponse ?? ""} maxLength={8000} rows={3} /></Field>
          <Field label="Update note for audit history"><Textarea name="note" maxLength={2000} rows={3} placeholder="What changed or what did the client say?" /></Field>
          <div className="space-y-3 sm:col-span-2">
            <ActionError message={action.error || documentsError} />
            <Button type="submit" loading={action.busy}>Save request update</Button>
          </div>
        </form>
      </details>}
      {!canWrite && documentsError && <div role="status"><Alert variant="warning" message={documentsError} /></div>}
      <details open={historyOpen} onToggle={(event) => setHistoryOpen(event.currentTarget.open)}>
        <summary className={summaryClassName}>Audit history</summary>
        <div className="mt-3 space-y-2">
          {historyLoading && <SkeletonLines label="Loading request history" />}
          {historyError && <div role="alert"><Alert variant="error" message={historyError} /></div>}
          {history.length > 0 && <Timeline>
            {history.map((event) => <TimelineItem key={event.uid} title={humanLabel(event.toStatus)} meta={<>{formatDateTime(event.changedAt)} · {event.changedBy}</>}>
              {event.note && <p>{event.note}</p>}
              {event.sourceDocumentUid && <p>Guideline source attached · coverage {event.coverageFrom ? fmtDate(event.coverageFrom) : "not recorded"} to {event.coverageTo ? fmtDate(event.coverageTo) : "not recorded"}</p>}
              {event.coverageDatesUnavailableReason === noEndDateReason
                ? <p>The source explicitly states no end date.</p>
                : event.coverageDatesUnavailableReason && <p>Coverage dates unavailable: {event.coverageDatesUnavailableReason}</p>}
              {event.linkedGuidelineUid && <p>Guideline draft linked{lyspTeam && <> · <Uid>{event.linkedGuidelineUid}</Uid></>}</p>}
            </TimelineItem>)}
          </Timeline>}
          {!historyLoading && !historyError && historyOpen && history.length === 0 && <p className="text-xs text-ink/60">No request history is available.</p>}
        </div>
      </details>
    </li>
  );
}

/** The same badge in the reminder list and on the request card, from the server's firm-timezone day count. */
function DueBadgeView({ reminder }: { reminder: GuidelineRequestReminder | undefined }) {
  const badge = dueBadge(reminder);
  return badge ? <Badge variant={badge.variant}>{badge.label}</Badge> : null;
}
