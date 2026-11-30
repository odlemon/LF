"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/Badge";
import { LineEvidence } from "./LineEvidence";
import {
  BILLING_ROUTE_LABELS, Detail, EmptyNote, Pager, StatusBadge, TableCard, Uid, gridClassName, helpClassName, humanLabel, labelClassName,
  money, tableHeadRowClassName, tdClassName, thClassName, useBillingClients,
} from "./billing-ui";
import type { BillingRoute, CheckLine, CoverageSnapshot, Finding, InvoiceIdentity } from "./preflight.types";
import { PersonName } from "./PersonName";
import { formatDateTime } from "@/lib/utils/format";
import { formatDate as fmtDate } from "@/lib/utils/format";

type Clients = ReturnType<typeof useBillingClients>;

/** A client profile reference: the name when it is known, with the internal UID as muted secondary text. */
function ClientRef({ uid, clients, fallback }: { uid?: string | null; clients: Clients; fallback: string }) {
  if (!uid) return <span className="font-normal text-ink/50">{fallback}</span>;
  const name = clients.find((client) => client.uid === uid)?.name;
  return <>{name && <span className="block">{name}</span>}<Uid className="block">{uid}</Uid></>;
}

export function IdentityBadge({ identity }: { identity?: InvoiceIdentity | null }) {
  const confirmed = identity?.status === "CONFIRMED";
  return <Badge variant={confirmed ? "success" : "warning"}>{confirmed ? "Confirmed" : "REVIEW · confirmation required"}</Badge>;
}

export function IdentityEvidence({ identity, clients }: { identity?: InvoiceIdentity | null; clients: Clients }) {
  const confirmed = identity?.status === "CONFIRMED";
  return (
    <div className="space-y-4">
      <p className={helpClassName}>
        {confirmed
          ? "The resolver reported this identity as confirmed."
          : "Not confirmed by the backend. Treat the invoice as REVIEW until exact firm mappings pass and a biller attests to the uploaded identifiers."}
      </p>
      {!identity ? <EmptyNote>No identity evidence was returned by the backend; confirmation is required.</EmptyNote> : <>
        <dl className={`${gridClassName} lg:grid-cols-3`}>
          {!confirmed && <Detail label="Backend identity status">{humanLabel(identity.status)}</Detail>}
          <Detail label="Namespace · source">{identity.namespace} · {identity.sourceSystem}</Detail>
          <Detail label="Client identifier"><span className="break-all font-mono">{identity.clientIdentifier}</span></Detail>
          <Detail label="Entity identifier (optional)">{identity.entityIdentifier ? <span className="break-all font-mono">{identity.entityIdentifier}</span> : <span className="font-normal text-ink/50">Not provided</span>}</Detail>
          <Detail label="Resolved client profile"><ClientRef uid={identity.resolvedClientProfileUid} clients={clients} fallback="Not resolved" /></Detail>
          <Detail label="Resolved entity profile"><ClientRef uid={identity.resolvedEntityProfileUid} clients={clients} fallback="Not resolved" /></Detail>
          {confirmed && <Detail label="Confirmed by"><PersonName uid={identity.confirmedBy} fallback="Not returned by backend" /></Detail>}
          {confirmed && <Detail label="Confirmed at">{identity.confirmedAt ? formatDateTime(identity.confirmedAt) : "Not returned by backend"}</Detail>}
        </dl>
        {identity.dates.length > 0 && <div className="space-y-2">
          <h4 className={labelClassName}>Service-date resolution</h4>
          <ul className="divide-y divide-border rounded-2xl border border-border text-sm">
            {identity.dates.map((item) => <li key={`${fmtDate(item.serviceDate)}-${item.clientStatus}-${item.entityStatus}`} className="grid gap-x-4 gap-y-1 p-3 sm:grid-cols-2 lg:grid-cols-4">
              <span className="font-bold tabular-nums">{fmtDate(item.serviceDate)}</span>
              <span className="min-w-0">Client: {humanLabel(item.clientStatus)}{item.resolvedClientProfileUid && <Uid className="block">{item.resolvedClientProfileUid}</Uid>}</span>
              <span className="min-w-0">Entity: {humanLabel(item.entityStatus)}{item.resolvedEntityProfileUid && <Uid className="block">{item.resolvedEntityProfileUid}</Uid>}</span>
              <span className="min-w-0 break-all">Ratebook target: {item.resolvedMatterReference || (item.matterStatus === "MATCHED" ? "Not returned" : humanLabel(item.matterStatus || "NOT_RECORDED"))}</span>
            </li>)}
          </ul>
        </div>}
      </>}
    </div>
  );
}

export function RouteCoverageEvidence({ route, platform, snapshots, findings, clients }: {
  route?: BillingRoute | null;
  platform?: string | null;
  snapshots: CoverageSnapshot[];
  findings: Finding[];
  clients: Clients;
}) {
  const rows = [...snapshots].sort((left, right) => left.serviceDate.localeCompare(right.serviceDate));
  return (
    <div className="space-y-5">
      <p className={helpClassName}>Route and coverage decisions as persisted with this check; not refreshed from current client settings.</p>
      <dl className={gridClassName}>
        <Detail label="Submitted billing route">{route ? BILLING_ROUTE_LABELS[route] : "Not recorded on this check"}</Detail>
        <Detail label="Submitted billing platform">{platform || "Not recorded"}</Detail>
      </dl>
      <div className="space-y-2">
        <h4 className={labelClassName}>Coverage by service date <span className="font-normal">· {rows.length}</span></h4>
        {rows.length === 0 ? <EmptyNote>No per-service-date coverage snapshots were stored with this check.</EmptyNote> : <>
          <TableCard className="hidden md:block">
            <table className="w-full min-w-[1040px] border-collapse text-left text-xs">
              <thead><tr className={tableHeadRowClassName}>
                <th scope="col" className={thClassName}>Service date</th><th scope="col" className={thClassName}>Client profile</th><th scope="col" className={thClassName}>Parent profile</th><th scope="col" className={thClassName}>Billing route</th><th scope="col" className={thClassName}>Platform</th><th scope="col" className={thClassName}>Coverage</th><th scope="col" className={thClassName}>Identifier</th><th scope="col" className={thClassName}>Platform pack</th><th scope="col" className={thClassName}>Guideline</th>
              </tr></thead>
              <tbody className="divide-y divide-border">{rows.map((item, index) => <tr key={`${fmtDate(item.serviceDate)}:${item.clientProfileUid}:${index}`}>
                <td className={`${tdClassName} whitespace-nowrap font-bold tabular-nums`}>{fmtDate(item.serviceDate)}</td>
                <td className={`${tdClassName} font-semibold`}><ClientRef uid={item.clientProfileUid} clients={clients} fallback="Not recorded" /></td>
                <td className={`${tdClassName} font-semibold`}><ClientRef uid={item.parentClientProfileUid} clients={clients} fallback="No parent recorded" /></td>
                <td className={`${tdClassName} whitespace-nowrap`}>{BILLING_ROUTE_LABELS[item.billingRoute]}</td>
                <td className={`${tdClassName} break-words`}>{item.billingPlatform || "Not specified"}</td>
                <td className={tdClassName}><Badge>{item.coverageStatus ? humanLabel(item.coverageStatus) : "Not reported"}</Badge></td>
                <td className={tdClassName}><Badge>{item.identifierStatus ? humanLabel(item.identifierStatus) : "Not reported"}</Badge></td>
                <td className={tdClassName}><Badge>{item.platformPackStatus ? humanLabel(item.platformPackStatus) : "Not reported"}</Badge></td>
                <td className={tdClassName}><Badge>{item.guidelineStatus ? humanLabel(item.guidelineStatus) : "Not reported"}</Badge></td>
              </tr>)}</tbody>
            </table>
          </TableCard>
          <ul className="space-y-2 md:hidden">{rows.map((item, index) => <li key={`${fmtDate(item.serviceDate)}:${item.clientProfileUid}:${index}`}>
            <article className="min-w-0 rounded-2xl border border-border bg-surface p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2"><h5 className="font-bold tabular-nums">{fmtDate(item.serviceDate)}</h5><Uid className="max-w-full">{item.clientProfileUid}</Uid></div>
              <p className="mt-2 text-xs text-ink/60">Parent profile: <Uid>{item.parentClientProfileUid || "No parent recorded"}</Uid></p>
              <p className="mt-2 text-xs">{BILLING_ROUTE_LABELS[item.billingRoute]}{item.billingPlatform ? ` · ${item.billingPlatform}` : " · Platform not specified"}</p>
              <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-border pt-3">
                <StatusCell label="Coverage" value={item.coverageStatus} />
                <StatusCell label="Identifier" value={item.identifierStatus} />
                <StatusCell label="Platform pack" value={item.platformPackStatus} />
                <StatusCell label="Guideline" value={item.guidelineStatus} />
              </dl>
            </article>
          </li>)}</ul>
        </>}
        <p className={helpClassName}>Parent profile IDs are shown as recorded; no parent coverage or identifier status is inherited.</p>
      </div>
      <div className="space-y-2">
        <h4 className={labelClassName}>Coverage findings{findings.length ? ` · ${findings.length}` : ""}</h4>
        {findings.length ? <ul className="space-y-2">{findings.map((finding) => <li key={`${finding.code}:${finding.lineNumber}`} className="flex items-start gap-3 rounded-2xl border border-border bg-surface p-3 text-sm">
          <StatusBadge status={finding.severity} className="mt-0.5 shrink-0" />
          <div className="min-w-0"><span className="font-semibold">{finding.message}</span>{finding.suggestedAction && <p className="mt-1 text-ink/65">{finding.suggestedAction}</p>}</div>
        </li>)}</ul> : <p className={helpClassName}>Coverage findings, if any, are included in the invoice findings.</p>}
      </div>
    </div>
  );
}

function StatusCell({ label, value }: { label: string; value: string | null | undefined }): ReactNode {
  return <div className="min-w-0"><dt className={labelClassName}>{label}</dt><dd className="mt-1"><Badge>{value ? humanLabel(value) : "Not reported"}</Badge></dd></div>;
}

export function InvoiceLines({ lines, currency, canReadRatebook }: { lines: CheckLine[]; currency: string; canReadRatebook: boolean }) {
  const [page, setPage] = useState(0);
  const linePageSize = 50;
  const start = page * linePageSize;
  const visibleLines = lines.slice(start, start + linePageSize);
  const formatRate = (rate: number) => new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 4 }).format(rate);

  return (
    <div className="space-y-3 text-sm">
      <p className={helpClassName}>Evidence is shown as recorded for this check. Older checks may not contain rate or approval evidence.</p>
      {lines.length === 0 ? <EmptyNote>No invoice lines recorded.</EmptyNote> : <>
        <TableCard>
          <table className="w-full min-w-[900px] border-collapse text-left text-xs">
            <thead><tr className={tableHeadRowClassName}>
              <th scope="col" className={thClassName}>Line</th><th scope="col" className={thClassName}>Service date</th><th scope="col" className={thClassName}>Timekeeper</th><th scope="col" className={thClassName}>Grade</th><th scope="col" className={thClassName}>Task</th><th scope="col" className={`${thClassName} text-right`}>Hours</th><th scope="col" className={`${thClassName} text-right`}>Rate</th><th scope="col" className={`${thClassName} text-right`}>Amount</th><th scope="col" className={thClassName}>Evidence at check</th>
            </tr></thead>
            <tbody className="divide-y divide-border">{visibleLines.map((line) => <tr key={line.lineNumber} className="transition-colors hover:bg-field/50">
              <td className={`${tdClassName} font-semibold`}>{line.lineNumber} · {line.lineReference}</td>
              <td className={`${tdClassName} whitespace-nowrap tabular-nums`}>{fmtDate(line.serviceDate)}</td>
              <td className={tdClassName}>{line.timekeeperId}</td>
              <td className={tdClassName}>{line.grade || "—"}</td>
              <td className={tdClassName}>{line.taskCode || "—"}</td>
              <td className={`${tdClassName} text-right tabular-nums`}>{line.hours}</td>
              <td className={`${tdClassName} text-right tabular-nums`}>{formatRate(line.unitRate)}</td>
              <td className={`${tdClassName} text-right font-semibold tabular-nums`}>{money(line.amount, currency)}</td>
              <td className={`${tdClassName} text-ink/75`}><LineEvidence line={line} currency={currency} canReadRatebook={canReadRatebook} /></td>
            </tr>)}</tbody>
          </table>
        </TableCard>
        {lines.length > linePageSize && <Pager
          summary={<>Lines {start + 1}–{Math.min(start + linePageSize, lines.length)} of {lines.length}</>}
          previousLabel="Previous lines"
          nextLabel="Next lines"
          previousDisabled={page === 0}
          nextDisabled={start + linePageSize >= lines.length}
          onPrevious={() => setPage(page - 1)}
          onNext={() => setPage(page + 1)}
        />}
      </>}
    </div>
  );
}
