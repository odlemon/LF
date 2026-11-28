"use client";

import { useCallback, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { dismissRiskRow, getRiskRegister, restoreRiskRow, type RiskRow } from "@/lib/api/modules/billing-controls.api";
import { RiskRegisterExportButtons } from "./ExportButtons";
import {
  ActionError, Button, CollapsibleSection, EmptyNote, QueryFeedback, helpClassName, humanLabel, insetClassName, labelClassName,
  useBillingAction, useBillingQuery,
} from "./billing-ui";

/**
 * REQ-094 (D-65/D-69): the guideline risk register of one reading, in the run view, so nobody types a run
 * reference. Departures can be dismissed with a reason and restored; the register exports to Word and Excel.
 */
export function RiskRegisterPanel({ runUid, canWrite }: { runUid: string; canWrite: boolean }) {
  const [open, setOpen] = useState(false);
  const load = useCallback((signal: AbortSignal) => open ? getRiskRegister(runUid, signal) : Promise.resolve(undefined), [open, runUid]);
  const register = useBillingQuery(load);
  const data = register.data;

  return (
    <CollapsibleSection
      title="Risk register"
      ariaLabel="Guideline risk register"
      open={open}
      onOpenChange={setOpen}
      badge={data ? <span className="text-xs tabular-nums text-ink/60">{data.openDepartures} open</span> : undefined}
    >
      <div className="space-y-4">
        <p className={helpClassName}>
          This guideline&apos;s clauses compared with the firm&apos;s positions. Figures and flag phrases are compared in code; clauses nothing
          settles are listed for a person to read. A first review, not legal advice.
        </p>
        <QueryFeedback loading={open && register.loading && !data} error={register.error} reload={register.reload} />
        {data && (
          <>
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <dl className="grid grid-cols-2 gap-x-5 gap-y-1 text-xs sm:grid-cols-4">
                <Stat label="Clauses read" value={data.clausesRead} />
                <Stat label="Positions" value={data.positions} />
                <Stat label="Open departures" value={data.openDepartures} />
                <Stat label="To read" value={data.notCompared.length} />
              </dl>
              <RiskRegisterExportButtons runUid={runUid} />
            </div>
            <p className={labelClassName}>{data.label}</p>
            {data.positions === 0 && <EmptyNote>The firm has no active positions yet, so nothing can depart from them. Pricing adds positions under Billing controls.</EmptyNote>}
            <RowGroup title="Departs from the firm's position" rows={data.departures} runUid={runUid} canWrite={canWrite} onChanged={register.reload}
              empty="No clause departs from the firm's positions." />
            <RowGroup title="Not compared, read it" rows={data.notCompared} runUid={runUid} canWrite={false} onChanged={register.reload}
              empty="Every clause on a position's topic was settled by a figure or flag." />
            <RowGroup title="Within the firm's position" rows={data.within} runUid={runUid} canWrite={false} onChanged={register.reload}
              empty="No clause was found within a position." collapsed />
            {data.aiStatus && <p className={helpClassName}>{data.aiStatus}</p>}
          </>
        )}
      </div>
    </CollapsibleSection>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-ink/60">{label}</dt>
      <dd className="text-base font-bold tabular-nums text-ink">{value}</dd>
    </div>
  );
}

function RowGroup({ title, rows, runUid, canWrite, onChanged, empty, collapsed = false }: {
  title: string; rows: RiskRow[]; runUid: string; canWrite: boolean; onChanged: () => void; empty: string; collapsed?: boolean;
}) {
  const [show, setShow] = useState(!collapsed);
  return (
    <section className="space-y-2" aria-label={title}>
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-ink">{title} <span className="tabular-nums text-ink/60">({rows.length})</span></h4>
        {collapsed && rows.length > 0 && (
          <Button variant="secondary" className="h-8" onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</Button>
        )}
      </div>
      {rows.length === 0 && <EmptyNote>{empty}</EmptyNote>}
      {show && rows.length > 0 && (
        <ul className="space-y-2">
          {rows.map((row) => <RiskRowItem key={row.rowKey} row={row} runUid={runUid} canWrite={canWrite} onChanged={onChanged} />)}
        </ul>
      )}
    </section>
  );
}

function RiskRowItem({ row, runUid, canWrite, onChanged }: { row: RiskRow; runUid: string; canWrite: boolean; onChanged: () => void }) {
  const [reason, setReason] = useState("");
  const action = useBillingAction();
  const departs = row.outcome === "DEPARTS";
  return (
    <li className={`${insetClassName} space-y-2 text-sm ${row.dismissed ? "opacity-70" : ""}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold text-ink">{row.clauseRef ? `Clause ${row.clauseRef}` : `Page ${row.page}`}</span>
        {row.topic && <Badge>{humanLabel(row.topic)}</Badge>}
        {departs && row.severity && <Badge variant={row.severity === "HIGH" ? "error" : row.severity === "MEDIUM" ? "warning" : "neutral"}>{humanLabel(row.severity)}</Badge>}
        {row.dismissed && <Badge variant="neutral">Dismissed</Badge>}
      </div>
      <blockquote className="border-l-2 border-ink/30 pl-3 text-xs text-ink/80 wrap-anywhere">&ldquo;{row.quote}&rdquo;</blockquote>
      {row.positionStatement && <p className="text-xs text-ink/70 wrap-anywhere">Firm position: {row.positionStatement}</p>}
      {row.why && <p className="text-xs text-ink/70 wrap-anywhere">{row.why}</p>}
      {row.suggestedResponse && departs && <p className="text-xs text-ink/70 wrap-anywhere">Suggested response: {row.suggestedResponse}</p>}
      {row.dismissed && row.dismissalReason && <p className="text-xs text-ink/60 wrap-anywhere">Reason: {row.dismissalReason}</p>}
      {canWrite && departs && (row.dismissed ? (
        <Button variant="secondary" className="h-8" disabled={action.busy}
          onClick={() => void action.run(async () => { await restoreRiskRow(runUid, row.rowKey); onChanged(); })}>
          {action.busy ? "Restoring…" : "Restore"}
        </Button>
      ) : (
        <form className="flex min-w-0 flex-col gap-2 sm:flex-row" onSubmit={(event) => {
          event.preventDefault();
          void action.run(async () => { await dismissRiskRow(runUid, row.rowKey, reason.trim()); setReason(""); onChanged(); });
        }}>
          <Input aria-label="Reason for dismissing" placeholder="Reason (at least 10 characters)" className="flex-1" value={reason}
            maxLength={1000} onChange={(event) => setReason(event.target.value)} />
          <Button type="submit" variant="secondary" className="h-9" disabled={action.busy || reason.trim().length < 10}>
            {action.busy ? "Saving…" : "Dismiss"}
          </Button>
        </form>
      ))}
      <ActionError message={action.error} />
    </li>
  );
}
