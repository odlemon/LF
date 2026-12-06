"use client";

import { useCallback, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import type { BadgeVariant } from "@/components/ui/Badge";
import { usePermission } from "@/hooks/usePermission";
import { PERMISSIONS } from "@/lib/utils/permissions";
import {
  NEED_LABELS, confirmFollowup, dismissFollowup, formatMoney, getApprovalReport, getWipUpload, listClientRequests,
  listWipUploads, sendClientRequest, uploadWip,
} from "@/lib/api/modules/clientApprovals.api";
import type { ApprovalNeed, ApprovalReportRow, ItemStatus, UploadDetail } from "@/lib/api/modules/clientApprovals.api";
import {
  ActionError, Button, EmptyNote, PanelHeader, QueryFeedback, fileInputClassName, helpClassName, labelClassName,
  panelClassName, useBillingAction, useBillingQuery,
} from "../billing-ui";
import { formatDateTime } from "@/lib/utils/format";
import { formatDate as fmtDate } from "@/lib/utils/format";

const STATUS_VARIANT: Record<ItemStatus, BadgeVariant> = {
  SENT: "info", APPROVED: "success", DECLINED: "error", EXPIRED: "warning",
};

const controlClassName = "h-9 min-w-0 rounded-full border border-border bg-field px-4 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink";

function inDays(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Stage 4: unbilled time compared with agreed team and rates, before bills are drafted. */
export function ApprovalsNeededPanel() {
  const canWrite = usePermission(PERMISSIONS.PREFLIGHT_WRITE);
  const canWriteRatebook = usePermission(PERMISSIONS.RATEBOOK_WRITE);
  const [detail, setDetail] = useState<UploadDetail>();
  const [file, setFile] = useState<File | null>(null);
  const [billDate, setBillDate] = useState(inDays(0));
  const [reportRefresh, setReportRefresh] = useState(0);
  const upload = useBillingAction();
  const loadUploads = useCallback((signal: AbortSignal) => listWipUploads(signal), []);
  const uploads = useBillingQuery(loadUploads);
  const loadRequests = useCallback((signal: AbortSignal) => listClientRequests(signal), []);
  const requests = useBillingQuery(loadRequests);

  function submitUpload(event: FormEvent) {
    event.preventDefault();
    if (!file) return;
    void upload.run(async () => {
      setDetail(await uploadWip(file, undefined, billDate || undefined));
      uploads.reload();
    });
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <section className={panelClassName}>
        <PanelHeader eyebrow="Before bills are drafted" title="Approvals needed"
          description="Upload unbilled time and the planned bill date. Lysp compares each entry with the client's active agreement, approved team and guidelines in force, and lists what needs the client's approval, citing the rule each one rests on. If the file has a narrative column it is ignored and never stored." />
        {canWrite && (
          <form onSubmit={submitUpload} className="mt-5 flex min-w-0 flex-wrap items-center gap-3">
            <label className="flex min-w-0 items-center gap-2 text-xs text-ink/70">Planned bill date
              <input type="date" aria-label="Planned bill date" value={billDate} onChange={(e) => setBillDate(e.target.value)} className={controlClassName} />
            </label>
            <input type="file" aria-label="Unbilled time file" accept=".csv,.xlsx"
              className={`${controlClassName} ${fileInputClassName} w-full sm:w-auto`}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <Button type="submit" disabled={!file || upload.busy} loading={upload.busy}>Compare with Ratebook</Button>
          </form>
        )}
        <p className={`mt-3 ${helpClassName}`}>
          Columns: matter_reference, timekeeper_id, timekeeper_name, grade, work_date, hours, rate, currency (a narrative column is ignored). CSV or XLSX, up to 2 MB.
        </p>
        <ActionError message={upload.error} />
        <QueryFeedback loading={uploads.loading} error={uploads.error} reload={uploads.reload} />
        {uploads.data && uploads.data.length > 0 && (
          <ul className="mt-5 flex min-w-0 flex-col divide-y divide-border">
            {uploads.data.map((u) => (
              <li key={u.uid} className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{u.fileName ?? "Unbilled time"}</p>
                  <p className="text-xs tabular-nums text-ink/60">
                    {formatDateTime(u.uploadedAt)} · {u.lineCount} {u.lineCount === 1 ? "line" : "lines"} · {u.needCount} {u.needCount === 1 ? "need" : "needs"}
                    {u.errorCount > 0 ? ` · ${u.errorCount} row errors` : ""}
                  </p>
                </div>
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  {Object.entries(u.valueAtRiskByCurrency).map(([ccy, amount]) => (
                    <Badge key={ccy} variant="warning">{formatMoney(amount, ccy)} at risk</Badge>
                  ))}
                  <Button variant="secondary" className="h-9"
                    onClick={() => void upload.run(async () => setDetail(await getWipUpload(u.uid)))}>Open</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {detail && <UploadNeeds detail={detail} canWrite={canWrite}
        onSent={async () => { setDetail(await getWipUpload(detail.upload.uid)); requests.reload(); setReportRefresh((value) => value + 1); }} />}

      <ApprovalsReport refreshKey={reportRefresh} />

      <section className={panelClassName}>
        <PanelHeader eyebrow="Client portal" title="Sent requests"
          description="Requests appear in the client's portal. Approvals never change the Ratebook on their own: the rates team confirms each one." />
        <QueryFeedback loading={requests.loading} error={requests.error} reload={requests.reload} />
        {requests.data?.length === 0 && <EmptyNote>No requests sent yet.</EmptyNote>}
        <div className="mt-4 flex min-w-0 flex-col gap-4">
          {requests.data?.map((r) => (
            <div key={r.uid} className="min-w-0 rounded-2xl border border-border p-4">
              <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
                <p className="min-w-0 truncate text-sm font-bold text-ink">{r.clientName ?? r.clientProfileUid} · {r.matterReference}</p>
                <p className="text-xs tabular-nums text-ink/60">Due {fmtDate(r.dueOn)}</p>
              </div>
              <ul className="mt-3 flex min-w-0 flex-col gap-2">
                {r.items.map((item) => (
                  <li key={item.uid} className="flex min-w-0 flex-col gap-2 rounded-xl bg-field/50 p-3">
                    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                      <p className="min-w-0 text-sm text-ink">
                        <span className="font-semibold">{item.timekeeperName ?? item.timekeeperId}</span>
                        <span className="text-ink/60"> · {NEED_LABELS[item.needType]} · </span>
                        <span className="tabular-nums">{formatMoney(item.proposedRate, item.currency)}</span>
                        {item.agreedRate != null && <span className="tabular-nums text-ink/60"> (agreed {formatMoney(item.agreedRate, item.currency)})</span>}
                      </p>
                      <Badge variant={STATUS_VARIANT[item.status]}>{item.status.toLowerCase()}</Badge>
                    </div>
                    {item.clientComment && <p className="break-words text-xs text-ink/70">Client: {item.clientComment}</p>}
                    {item.followup === "OPEN" && canWriteRatebook && (
                      <FollowupActions itemUid={item.uid} timekeeper={item.needType === "TIMEKEEPER_NOT_APPROVED"} onDone={requests.reload} />
                    )}
                    {item.followup === "OPEN" && !canWriteRatebook && <p className={helpClassName}>Waiting for the rates team to confirm in Ratebook.</p>}
                    {(item.followup === "CONFIRMED" || item.followup === "DISMISSED") && (
                      <p className={helpClassName}>Ratebook follow-up {item.followup.toLowerCase()}{item.followupNote ? `: ${item.followupNote}` : ""}</p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function FollowupActions({ itemUid, timekeeper, onDone }: { itemUid: string; timekeeper: boolean; onDone: () => void }) {
  const action = useBillingAction();
  const [note, setNote] = useState("");
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <input aria-label="Follow-up note" placeholder="Note (required to dismiss)" value={note}
        onChange={(e) => setNote(e.target.value)} className={controlClassName} />
      <div className="flex flex-wrap gap-2">
        <Button className="h-9" disabled={action.busy}
          onClick={() => void action.run(async () => { await confirmFollowup(itemUid, { note: note || undefined }); onDone(); })}>
          {timekeeper ? "Add to approved team" : "Confirm, amendment raised"}
        </Button>
        <Button variant="secondary" className="h-9" disabled={action.busy || note.trim().length < 10}
          onClick={() => void action.run(async () => { await dismissFollowup(itemUid, note); onDone(); })}>Dismiss</Button>
      </div>
      <ActionError message={action.error} />
    </div>
  );
}

function UploadNeeds({ detail, canWrite, onSent }: { detail: UploadDetail; canWrite: boolean; onSent: () => Promise<void> }) {
  const groups = useMemo(() => {
    const map = new Map<string, ApprovalNeed[]>();
    for (const need of detail.needs) {
      const key = `${need.clientProfileUid}|${need.matterReference}`;
      map.set(key, [...(map.get(key) ?? []), need]);
    }
    return [...map.values()];
  }, [detail.needs]);

  return (
    <section className={panelClassName}>
      <PanelHeader eyebrow="Comparison" title={detail.upload.fileName ?? "Unbilled time"}
        description={`${detail.upload.lineCount} ${detail.upload.lineCount === 1 ? "line" : "lines"} checked. Value at risk is shown per currency and never added across currencies.`} />
      <div className="mt-3 flex flex-wrap gap-2">
        {Object.entries(detail.upload.valueAtRiskByCurrency).map(([ccy, amount]) => (
          <Badge key={ccy} variant="warning">{formatMoney(amount, ccy)} at risk</Badge>
        ))}
      </div>
      {groups.length === 0 && <EmptyNote>No approvals needed: every resolved line matches an approved timekeeper and agreed rate.</EmptyNote>}
      <div className="mt-4 flex min-w-0 flex-col gap-4">
        {groups.map((needs) => <NeedGroup key={`${needs[0].clientProfileUid}|${needs[0].matterReference}`}
          uploadUid={detail.upload.uid} needs={needs} canWrite={canWrite} onSent={onSent} />)}
      </div>
      {detail.unresolved.length > 0 && (
        <div className="mt-5 min-w-0">
          <p className={labelClassName}>Needs firm action first</p>
          <ul className="mt-2 flex flex-col gap-1">
            {detail.unresolved.map((u) => (
              <li key={u.rowNumber} className="break-words text-xs text-ink/70">Row {u.rowNumber} · {u.matterReference} · {u.timekeeperId}: {u.reason}</li>
            ))}
          </ul>
        </div>
      )}
      {detail.errors.length > 0 && (
        <div className="mt-5 min-w-0">
          <p className={labelClassName}>Rows not read</p>
          <ul className="mt-2 flex flex-col gap-1">
            {detail.errors.map((e) => <li key={e.rowNumber} className="break-words text-xs text-red-600">Row {e.rowNumber}: {e.message}</li>)}
          </ul>
        </div>
      )}
    </section>
  );
}

function NeedGroup({ uploadUid, needs, canWrite, onSent }: { uploadUid: string; needs: ApprovalNeed[]; canWrite: boolean; onSent: () => Promise<void> }) {
  const first = needs[0];
  const action = useBillingAction();
  const [dueOn, setDueOn] = useState(inDays(7));
  const [message, setMessage] = useState("");
  const unsent = needs.filter((n) => !n.sentItemUid);
  return (
    <div className="min-w-0 rounded-2xl border border-border p-4">
      <p className="min-w-0 truncate text-sm font-bold text-ink">{first.clientName ?? first.clientProfileUid} · {first.matterReference}</p>
      <div className="mt-3 min-w-0 overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="text-[11px] font-bold uppercase tracking-wider text-ink/55">
            <tr><th className="py-2 pr-3">Timekeeper</th><th className="py-2 pr-3">Need</th><th className="py-2 pr-3 text-right">Hours</th>
              <th className="py-2 pr-3 text-right">Rate</th><th className="py-2 pr-3 text-right">Agreed</th><th className="py-2 pr-3 text-right">At risk</th><th className="py-2">Status</th></tr>
          </thead>
          <tbody>
            {needs.map((n) => (
              <tr key={n.key} className="border-t border-border">
                <td className="py-2 pr-3"><span className="font-semibold">{n.timekeeperName ?? n.timekeeperId}</span>{n.grade && <span className="text-ink/60"> · {n.grade}</span>}</td>
                <td className="py-2 pr-3">{NEED_LABELS[n.needType]}{n.citation && <span className="mt-0.5 block max-w-[16rem] break-words text-[11px] text-ink/55" title={n.citation.clause ?? undefined}>{n.citation.source}{n.citation.clause ? ` · ${n.citation.clause}` : ""}</span>}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{n.hours}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{formatMoney(n.proposedRate, n.currency)}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{formatMoney(n.agreedRate, n.currency)}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{formatMoney(n.valueAtRisk, n.currency)}</td>
                <td className="py-2">{n.sentStatus ? <Badge variant={STATUS_VARIANT[n.sentStatus]}>{n.sentStatus.toLowerCase()}</Badge> : <span className="text-xs text-ink/60">Not sent</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {canWrite && unsent.length > 0 && (
        <div className="mt-4 flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <input type="date" aria-label="Due date" value={dueOn} onChange={(e) => setDueOn(e.target.value)} className={controlClassName} />
          <input aria-label="Message to client" placeholder="Message to client (optional)" value={message}
            onChange={(e) => setMessage(e.target.value)} className={`${controlClassName} sm:flex-1`} />
          <Button className="h-9" disabled={action.busy || !dueOn} loading={action.busy}
            onClick={() => void action.run(async () => {
              await sendClientRequest(uploadUid, { clientProfileUid: first.clientProfileUid, matterReference: first.matterReference, dueOn, messageToClient: message || undefined });
              await onSent();
            })}>Send {unsent.length} to client portal</Button>
        </div>
      )}
      <ActionError message={action.error} />
    </div>
  );
}

function monthStart(monthsBack: number) {
  const date = new Date();
  date.setDate(1);
  date.setMonth(date.getMonth() - monthsBack);
  return date.toISOString().slice(0, 10);
}

/** REQ-061: approvals raised and what became of them, by month and client. Counts only. */
/** `refreshKey` moves when requests are sent from this page, so the counts never lag the list below. */
function ApprovalsReport({ refreshKey }: { refreshKey: number }) {
  const [from, setFrom] = useState(monthStart(5));
  const [to, setTo] = useState(inDays(0));
  // refreshKey is read so a send re-runs the query with the same dates.
  const load = useCallback((signal: AbortSignal) => { void refreshKey; return getApprovalReport(from, to, signal); }, [from, to, refreshKey]);
  const report = useBillingQuery(load);
  const columns: [string, (row: ApprovalReportRow) => number][] = [
    ["Raised", (r) => r.raised], ["Approved before billing", (r) => r.approvedBeforeBilling],
    ["Approved after", (r) => r.approvedAfterBilling], ["Open", (r) => r.open], ["Declined", (r) => r.declined],
    ["Expired", (r) => r.expired], ["Later rejected, same reason", (r) => r.laterRejectedSameReason],
  ];
  return (
    <section className={panelClassName}>
      <PanelHeader eyebrow="Reporting" title="Approvals report"
        description="Requests sent to clients by month and client: approved before the planned bill date, still open, declined or expired, and how many were later rejected on an invoice for the same reason." />
      <div className="mt-4 flex min-w-0 flex-wrap items-center gap-2">
        <input type="date" aria-label="From" value={from} onChange={(e) => setFrom(e.target.value)} className={controlClassName} />
        <input type="date" aria-label="To" value={to} onChange={(e) => setTo(e.target.value)} className={controlClassName} />
      </div>
      <QueryFeedback loading={report.loading} error={report.error} reload={report.reload} />
      {report.data && report.data.rows.length === 0 && <EmptyNote>No approval requests were sent in these dates.</EmptyNote>}
      {report.data && report.data.rows.length > 0 && (
        <div className="mt-4 min-w-0 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="text-[11px] font-bold uppercase tracking-wider text-ink/55">
              <tr><th className="py-2 pr-3">Month</th><th className="py-2 pr-3">Client</th>
                {columns.map(([label]) => <th key={label} className="py-2 pr-3 text-right">{label}</th>)}</tr>
            </thead>
            <tbody>
              {report.data.rows.map((row) => (
                <tr key={`${row.month}|${row.clientProfileUid}`} className="border-t border-border">
                  <td className="py-2 pr-3 tabular-nums">{row.month}</td>
                  <td className="max-w-[12rem] truncate py-2 pr-3">{row.clientName ?? row.clientProfileUid}</td>
                  {columns.map(([label, value]) => <td key={label} className="py-2 pr-3 text-right tabular-nums">{value(row)}</td>)}
                </tr>
              ))}
              <tr className="border-t-2 border-ink/20 font-semibold">
                <td className="py-2 pr-3" colSpan={2}>Total</td>
                {columns.map(([label, value]) => <td key={label} className="py-2 pr-3 text-right tabular-nums">{value(report.data!.totals)}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
