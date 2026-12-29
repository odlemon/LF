"use client";

import { hierarchyLabel } from "./hierarchyLabel";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { HiOutlineOfficeBuilding } from "react-icons/hi";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useAuth } from "@/hooks/useAuth";
import { usePermission } from "@/hooks/usePermission";
import { confirmClientBillingCoverage, getClientCoverage, listClientCoverage } from "@/lib/api/modules/client-coverage.api";
import { listClientCoverageGapHistory } from "@/lib/api/modules/client-coverage.api";
import { PERMISSIONS } from "@/lib/utils/permissions";
import { COVERAGE_FORM_LABELS, CoverageEditor, MatterIdentifierManagement, period, today } from "./ClientCoverageForms";
import type { CoverageForm } from "./ClientCoverageForms";
import { ClientGapBadges, ClientTermsSection, MISSING_REASON_LABELS, approvalSummaryText } from "./ClientTermsSection";
import { RecordedGapList } from "./ApprovedTimekeepersSection";
import { ClientAiPolicyCard } from "./coverage/ClientAiPolicyCard";
import { ClientRestrictionCard } from "./coverage/RestrictedClients";
import {
  ActionError, Button, EmptyNote, Field, Pager, QueryFeedback, TableCard, Uid, eyebrowClassName, focusRingClassName, helpClassName,
  coverageGapLabel, humanLabel, labelClassName, panelClassName, tableHeadRowClassName, tdClassName, thClassName, useBillingAction,
  useBillingQuery,
} from "./billing-ui";
import type {
  BillingCoverageStatus,
  ClientBillingCoverage,
  ClientCoverageDetail,
  ClientCoveragePage,
  ClientCoverageSummary,
  RatesCoverageStatus,
} from "./client-coverage.types";
import { PersonName } from "./PersonName";
import { ClientCoverageExportButton } from "./ExportButtons";
import { DuplicateClientsSection } from "./DuplicateClientsSection";
import { formatDateTime } from "@/lib/utils/format";

const PAGE_SIZE = 50;
function unpackPage(payload: ClientCoveragePage | undefined) {
  if (!payload) return { items: [] as ClientCoverageSummary[], totalPages: 0, totalElements: 0, hasNext: false };
  return {
    items: payload.items,
    totalPages: payload.totalElements > 0 ? Math.ceil(payload.totalElements / payload.size) : 0,
    totalElements: payload.totalElements,
    hasNext: payload.hasNext,
  };
}

function statusLabel(status?: BillingCoverageStatus | null, pendingConfirmation = false) {
  if (!status || status === "UNKNOWN") return "Unknown · no verified record";
  if (status === "PENDING") return "Pending · verification required";
  if (status === "NOT_REQUIRED" && pendingConfirmation) return "Not required · awaiting second user";
  return humanLabel(status);
}

function CoverageBadge({ status, pendingConfirmation }: { status?: BillingCoverageStatus | null; pendingConfirmation?: boolean }) {
  const isPending = status === "PENDING" || (status === "NOT_REQUIRED" && pendingConfirmation);
  return (
    <Badge variant="neutral">
      <span aria-hidden="true" className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${isPending ? "bg-ink/50" : status === "COVERED" ? "bg-ink" : "border border-current bg-transparent"}`} />
      {statusLabel(status, pendingConfirmation)}
    </Badge>
  );
}

function CoverageSummaryBadges({ statuses, pendingConfirmation }: { statuses: BillingCoverageStatus[]; pendingConfirmation: boolean }) {
  const visibleStatuses: BillingCoverageStatus[] = statuses.length > 0 ? statuses : ["UNKNOWN"];
  return <div className="flex flex-wrap gap-1.5">
    {visibleStatuses.map((status) => <CoverageBadge key={status} status={status} pendingConfirmation={pendingConfirmation && status === "NOT_REQUIRED"} />)}
  </div>;
}

export function ClientCoveragePanel({ initialClientUid }: { initialClientUid?: string } = {}) {
  const canWrite = usePermission(PERMISSIONS.RATEBOOK_WRITE);
  const [asOf, setAsOf] = useState(today);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [selectedUid, setSelectedUid] = useState<string | undefined>(initialClientUid);
  const [refreshKey, setRefreshKey] = useState(0);
  const [notice, setNotice] = useState<string>();
  const load = useCallback((signal: AbortSignal) => listClientCoverage({ asOf, page, size: PAGE_SIZE }, signal), [asOf, page]);
  const result = useBillingQuery(load);
  const pageData = useMemo(() => unpackPage(result.data), [result.data]);
  // A client opened from a Ratebook link stays selected even when it is not on the current list page.
  const activeClientUid = selectedUid && (selectedUid === initialClientUid || pageData.items.some((client) => client.clientProfileUid === selectedUid))
    ? selectedUid
    : pageData.items[0]?.clientProfileUid;
  const visibleClients = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    if (!term) return pageData.items;
    return pageData.items.filter((client) => `${client.clientName} ${client.clientProfileUid}`.toLocaleLowerCase().includes(term));
  }, [pageData.items, search]);

  const covered = pageData.items.filter((client) => client.billingCoverageStatuses.includes("COVERED")).length;
  const unknown = pageData.items.filter((client) => client.billingCoverageStatuses.includes("UNKNOWN")).length;
  const pending = pageData.items.filter((client) => client.billingCoverageStatuses.includes("PENDING") || client.billingCoveragePendingConfirmation).length;
  const knownGaps = pageData.items.filter((client) => client.billingCoverageStatuses.includes("NOT_COVERED")).length;
  const withTermGaps = pageData.items.filter((client) => client.coverageGaps.length > 0).length;

  function onChanged(message?: string) {
    if (message) setNotice(message);
    setRefreshKey((value) => value + 1);
    result.reload();
  }

  return (
    <div className="min-w-0 space-y-6" data-testid="client-coverage-view">
      <section aria-labelledby="coverage-title" className="overflow-hidden rounded-[2rem] border border-border/60 bg-surface shadow-sm">
        <div className="flex flex-col gap-5 border-b border-border px-5 py-5 sm:px-6 sm:py-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className={eyebrowClassName}>Ratebook · client data</p>
            <h2 id="coverage-title" className="mt-1 text-xl font-bold tracking-tight text-ink">Clients &amp; coverage</h2>
            <p className="mt-1 max-w-2xl text-sm text-ink/60">Client links, external system identifiers and recorded billing coverage at a point in time.</p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-end">
            <Field label="View as of">
              <Input aria-label="View as of" type="date" value={asOf} onChange={(event) => { setAsOf(event.target.value || today()); setPage(0); }} className="min-w-[160px]" />
            </Field>
            <Button variant="secondary" onClick={result.reload} disabled={result.loading}>Refresh records</Button>
            <ClientCoverageExportButton asOf={asOf} />
          </div>
        </div>
        <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <SummaryMetric label="Clients on this page" value={pageData.items.length.toLocaleString()} />
          <SummaryMetric label="Covered on this page" value={covered.toLocaleString()} detail="At the selected date" />
          <SummaryMetric label="Clients with coverage gaps" value={withTermGaps.toLocaleString()} detail={`${unknown} e-billing unknown · ${pending} pending · ${knownGaps} not covered`} />
        </div>
      </section>

      <section aria-label="Client coverage records" className={`${panelClassName} min-w-0 space-y-4`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="text-lg font-bold tracking-tight text-ink">Firm clients</h3>
            <p className="mt-1 text-sm text-ink/60">{pageData.totalElements} records · page {page + 1}{pageData.totalPages > 1 ? ` of ${pageData.totalPages}` : ""}</p>
          </div>
          <div className="w-full sm:max-w-xs">
            <Field label="Find a client">
              <Input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name or client ID" />
            </Field>
          </div>
        </div>

        <QueryFeedback {...result} />
        {!result.loading && !result.error && pageData.items.length === 0 && (
          <EmptyState title="No client coverage records yet" description="Client profiles will appear here when the coverage service returns them. No parent or billing status is inferred." icon={<HiOutlineOfficeBuilding className="h-5 w-5" />} />
        )}
        {!result.loading && !result.error && pageData.items.length > 0 && visibleClients.length === 0 && (
          <p role="status" className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-sm text-ink/60">No clients on this page match “{search}”.</p>
        )}
        {visibleClients.length > 0 && (
          <>
          <ul className="space-y-2 lg:hidden">
            {visibleClients.map((client) => {
              const selected = activeClientUid === client.clientProfileUid;
              return <li key={client.clientProfileUid}>
                <article className={`min-w-0 rounded-2xl border p-4 ${selected ? "border-ink/30 bg-field" : "border-border bg-surface"}`}>
                  <div className="flex min-w-0 flex-col gap-3">
                    <button type="button" onClick={() => setSelectedUid(client.clientProfileUid)} aria-pressed={selected} className={`min-w-0 cursor-pointer rounded-lg text-left ${focusRingClassName}`}>
                      <span className="block wrap-anywhere font-bold text-ink">{client.clientName || client.clientProfileUid}</span>
                      <Uid className="mt-0.5 block">{client.clientProfileUid}</Uid>
                    </button>
                    <CoverageSummaryBadges statuses={client.billingCoverageStatuses} pendingConfirmation={client.billingCoveragePendingConfirmation} />
                  </div>
                  <dl className="mt-4 grid min-w-0 grid-cols-1 gap-3 border-t border-border pt-3 text-sm sm:grid-cols-3">
                    <div className="min-w-0"><dt className={labelClassName}>Hierarchy</dt><dd className="mt-1 wrap-anywhere text-ink/75">{hierarchyLabel(client)}</dd></div>
                    <div className="min-w-0"><dt className={labelClassName}>PMS mappings</dt><dd className="mt-1 tabular-nums text-ink/75">{client.pmsMappingCount}</dd></div>
                    <div className="min-w-0"><dt className={labelClassName}>E-billing mappings</dt><dd className="mt-1 tabular-nums text-ink/75">{client.ebillingMappingCount}</dd></div>
                    <div className="min-w-0"><dt className={labelClassName}>Rates</dt><dd className="mt-1 text-ink/75">{RATES_STATUS_LABELS[client.ratesStatus]}</dd></div>
                    <div className="min-w-0"><dt className={labelClassName}>Guidelines</dt><dd className="mt-1 text-ink/75">{guidelineSummary(client)}</dd></div>
                    <div className="min-w-0"><dt className={labelClassName}>Approvals</dt><dd className="mt-1 text-ink/75">{approvalSummaryText(client.approvalRequirementSummary)}</dd></div>
                    <div className="min-w-0"><dt className={labelClassName}>Gaps</dt><dd className="mt-1 tabular-nums text-ink/75"><GapCount gaps={client.coverageGaps} /></dd></div>
                  </dl>
                </article>
              </li>;
            })}
          </ul>
          <TableCard className="hidden lg:block">
            <table className="w-full min-w-[1000px] border-collapse text-left text-sm">
              <thead>
                <tr className={tableHeadRowClassName}><th scope="col" className={thClassName}>Client</th><th scope="col" className={thClassName}>Hierarchy</th><th scope="col" className={thClassName}>Billing coverage</th><th scope="col" className={thClassName}>Rates</th><th scope="col" className={thClassName}>Guidelines</th><th scope="col" className={thClassName}>Approvals</th><th scope="col" className={`${thClassName} text-right`}>PMS / e-billing IDs</th><th scope="col" className={`${thClassName} text-right`}>Gaps</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visibleClients.map((client) => {
                  const selected = activeClientUid === client.clientProfileUid;
                  return (
                    <tr key={client.clientProfileUid} className={`transition-colors ${selected ? "bg-field" : "hover:bg-field/50"}`}>
                      <td className={tdClassName}>
                        <button type="button" onClick={() => setSelectedUid(client.clientProfileUid)} aria-pressed={selected} className={`group max-w-full cursor-pointer rounded-lg text-left ${focusRingClassName}`}>
                          <span className="block truncate font-bold text-ink group-hover:underline">{client.clientName || client.clientProfileUid}</span>
                          <Uid className="mt-0.5 block">{client.clientProfileUid}</Uid>
                        </button>
                      </td>
                      <td className={`${tdClassName} text-ink/70`}>{hierarchyLabel(client)}</td>
                      <td className={tdClassName}><CoverageSummaryBadges statuses={client.billingCoverageStatuses} pendingConfirmation={client.billingCoveragePendingConfirmation} /></td>
                      <td className={`${tdClassName} ${client.ratesStatus === "LIVE" ? "text-ink" : "text-ink/70"}`}>{RATES_STATUS_LABELS[client.ratesStatus]}</td>
                      <td className={`${tdClassName} text-ink/70`}>{guidelineSummary(client)}</td>
                      <td className={`${tdClassName} text-ink/70`}>{approvalSummaryText(client.approvalRequirementSummary)}</td>
                      <td className={`${tdClassName} text-right tabular-nums`}>{client.pmsMappingCount} / {client.ebillingMappingCount}</td>
                      <td className={`${tdClassName} text-right tabular-nums`}><GapCount gaps={client.coverageGaps} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableCard>
          </>
        )}
        <div className="border-t border-border pt-4">
          <Pager
            summary={<>Showing up to {PAGE_SIZE} clients per page.</>}
            previousDisabled={page <= 0 || result.loading}
            nextDisabled={result.loading || !pageData.hasNext}
            onPrevious={() => setPage((value) => Math.max(0, value - 1))}
            onNext={() => setPage((value) => value + 1)}
          />
        </div>
      </section>

      <DuplicateClientsSection onDecided={onChanged} />
      {notice && <div role="status"><Alert variant="success" message={notice} /></div>}
      {activeClientUid && <SelectedClient key={`${activeClientUid}:${asOf}:${refreshKey}`} clientProfileUid={activeClientUid} asOf={asOf} canWrite={canWrite} onChanged={onChanged} />}
    </div>
  );
}

const RATES_STATUS_LABELS: Record<RatesCoverageStatus, string> = {
  LIVE: "Live",
  AGREED_NOT_LIVE: "Agreed · not live",
  PROPOSED: "Draft only",
  NONE: "No agreement",
};

/**
 * The guideline status, and why it is missing. A tracked request (Preflight > Guideline requests) is the source of
 * "requested": a reason recorded as requested with nothing tracked says so, so this view and the tracker agree.
 */
function guidelineSummary(client: ClientCoverageSummary) {
  if (client.guidelineCoverageStatus === "PUBLISHED") return "Published";
  const status = humanLabel(client.guidelineCoverageStatus);
  if (client.guidelineRequestStatus) return `${status} · request tracked (${humanLabel(client.guidelineRequestStatus).toLowerCase()})`;
  if (client.guidelineMissingReason === "REQUESTED_AWAITING_CLIENT") return `${status} · recorded as requested, no request tracked`;
  return client.guidelineMissingReason ? `${status} · ${MISSING_REASON_LABELS[client.guidelineMissingReason]}` : `${status} · no reason recorded`;
}

function GapCount({ gaps }: { gaps: string[] }) {
  if (gaps.length === 0) return <span className="text-ink/50">None</span>;
  const labels = gaps.map(coverageGapLabel);
  return <span title={labels.join(" · ")} className="font-bold text-ink">{gaps.length}<span className="sr-only">: {labels.join(", ")}</span></span>;
}

function SummaryMetric({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return <div className="px-5 py-4 sm:px-6 sm:py-5"><p className="text-[10px] font-bold uppercase leading-tight tracking-[0.11em] text-ink/60">{label}</p><p className="mt-2 text-xl font-semibold tracking-tight text-ink tabular-nums sm:text-2xl">{value}</p>{detail && <p className="mt-1 text-[10px] leading-snug text-ink/60">{detail}</p>}</div>;
}

/** The client's billing record: hierarchy, identifiers, coverage, agreements, guideline, approvals and AI policy. The Clients page embeds this same section, so both routes show one record. */
export function SelectedClient({ clientProfileUid, asOf, canWrite, onChanged, linkToRecord = true }: { clientProfileUid: string; asOf: string; canWrite: boolean; onChanged: (message?: string) => void; linkToRecord?: boolean }) {
  const load = useCallback((signal: AbortSignal) => getClientCoverage(clientProfileUid, asOf, signal), [clientProfileUid, asOf]);
  const detail = useBillingQuery(load);
  const [form, setForm] = useState<CoverageForm>(null);
  const [matterFormOpen, setMatterFormOpen] = useState(false);
  const { reload } = detail;
  // Every save re-reads the record, so the client number and lists show the change on any page that embeds it.
  const changed = useCallback((message?: string) => { reload(); onChanged(message); }, [reload, onChanged]);
  if (!detail.data) return <section className={panelClassName}><h3 className="mb-3 text-lg font-bold tracking-tight text-ink">Client detail</h3><QueryFeedback {...detail} /></section>;

  const record = detail.data;
  return (
    <section id="client-records" aria-label={`Coverage detail for ${record.clientName || clientProfileUid}`} className={`${panelClassName} min-w-0 scroll-mt-6 space-y-5`}>
      <header className="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <p className={eyebrowClassName}>Client record</p>
          <h3 className="mt-1 wrap-anywhere text-xl font-bold tracking-tight text-ink">{record.clientName || clientProfileUid}</h3>
          <p className="mt-1 text-sm text-ink/60">As of {record.asOf || asOf}</p>
          <ClientNumberLine record={record} asOf={record.asOf || asOf} ownUid={clientProfileUid} />
          {linkToRecord && <p className="mt-2"><Link href={`/clients/${clientProfileUid}`} className="text-xs font-bold text-ink underline underline-offset-2">Open the full client record</Link></p>}
          <div className="mt-3"><ClientGapBadges gaps={record.coverageGaps} /></div>
        </div>
        {canWrite && <div className="flex flex-wrap gap-2">
          <Button variant="secondary" aria-haspopup="dialog" aria-expanded={form === "hierarchy"} onClick={() => setForm("hierarchy")}>Add hierarchy</Button>
          <Button variant="secondary" aria-haspopup="dialog" aria-expanded={form === "identifier"} onClick={() => setForm("identifier")}>Add identifier</Button>
          <Button variant="secondary" aria-haspopup="dialog" aria-expanded={form === "billing"} onClick={() => setForm("billing")}>Record coverage</Button>
          <Button variant="secondary" aria-haspopup="dialog" aria-expanded={matterFormOpen} onClick={() => setMatterFormOpen(true)}>Add matter ID mapping</Button>
        </div>}
      </header>

      <p className={helpClassName}><strong className="text-ink">Recorded relationships only.</strong> Parent links do not inherit client rates, coverage, or other data in this view.</p>
      <section aria-label="Recorded coverage gaps" className="space-y-2 border-t border-border pt-4">
        <h4 className="text-base font-bold text-ink">Recorded coverage gaps</h4>
        {record.recordedGaps.length ? <RecordedGapList gaps={record.recordedGaps} /> : <EmptyNote>No open recorded gaps.</EmptyNote>}
        <details>
          <summary className="cursor-pointer text-sm font-semibold">Coverage gap history</summary>
          <ClientGapHistory clientUid={clientProfileUid} />
        </details>
      </section>
      <Modal isOpen={form !== null} onClose={() => setForm(null)} title={form ? COVERAGE_FORM_LABELS[form] : ""} size="2xl">
        {form && <CoverageEditor type={form} clientProfileUid={clientProfileUid} onCancel={() => setForm(null)} onSaved={(message) => { setForm(null); changed(message); }} />}
      </Modal>
      <div className="grid min-w-0 gap-4 xl:grid-cols-3">
        <HierarchySection records={record.hierarchy ?? []} subEntities={record.subEntities ?? []} />
        <IdentifierSection records={record.externalIdentifiers ?? []} ownUid={clientProfileUid} />
        <BillingCoverageSection clientProfileUid={clientProfileUid} records={record.billingCoverage ?? []} asOf={asOf} onChanged={() => changed("Second-user confirmation recorded.")} />
      </div>
      <ClientTermsSection clientProfileUid={clientProfileUid} record={record} asOf={asOf} canWrite={canWrite} onChanged={changed} />
      <ClientAiPolicyCard clientProfileUid={clientProfileUid} />
      <ClientRestrictionCard clientProfileUid={clientProfileUid} />
      <MatterIdentifierManagement clientProfileUid={clientProfileUid} canWrite={canWrite} formOpen={matterFormOpen} onCloseForm={() => setMatterFormOpen(false)} onChanged={changed} />
    </section>
  );
}

function ClientGapHistory({ clientUid }: { clientUid: string }) {
  const load = useCallback((signal: AbortSignal) => listClientCoverageGapHistory(clientUid, signal), [clientUid]);
  const query = useBillingQuery(load);
  return <div className="space-y-2">
    <QueryFeedback {...query} />
    {query.data?.filter(gap => gap.resolvedAt).map(gap => <div key={gap.uid} className="text-sm text-ink">
      <p className="font-semibold">{gap.label} · Resolved</p>
      <p>First seen {gap.firstSeenAt} · {gap.reason}</p>
      <p>Resolved {gap.resolvedAt} by {gap.resolvedBy ?? "Unknown"} · {gap.resolutionSource ?? "No source recorded"}</p>
    </div>)}
    {query.data && !query.data.some(gap => gap.resolvedAt) && <EmptyNote>No resolved gaps recorded.</EmptyNote>}
  </div>;
}

function DataSection({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return <section className="min-w-0 rounded-2xl border border-border bg-field/40 p-4">
    <div className="flex items-center justify-between gap-2"><h4 className="text-sm font-bold text-ink">{title}</h4><span className="text-xs font-bold tabular-nums text-ink/60">{count}</span></div>
    <div className="mt-3 space-y-2">{children}</div>
  </section>;
}

function HierarchySection({ records, subEntities }: { records: ClientCoverageDetail["hierarchy"]; subEntities: ClientCoverageDetail["subEntities"] }) {
  return <DataSection title="Hierarchy" count={records.length + subEntities.length}>
    {records.length === 0 && subEntities.length === 0 && <EmptyNote>No parent or sub-entity recorded.</EmptyNote>}
    {records.map((item, index) => <article key={`${item.parentClientProfileUid}:${item.effectiveFrom}:${index}`} className="rounded-2xl border border-border bg-surface p-3 text-sm">
      <p className="text-xs font-bold uppercase tracking-wide text-ink/55">{item.parentClientProfileUid ? "Parent" : "Top of group"}</p>
      <p className="font-semibold text-ink">{item.parentClientProfileUid ? (item.parentClientName || "A client no longer on record") : "No parent: this client is the top of its group"}</p>
      <p className="mt-1 text-xs text-ink/60">{period(item.effectiveFrom, item.effectiveTo)}</p>
      {item.changeReason && <p className="mt-2 leading-5">{item.changeReason}</p>}
      {item.sourceReference && <p className="mt-1 wrap-anywhere text-xs text-ink/55">Source: {item.sourceReference}</p>}
    </article>)}
    {subEntities.map((item) => <article key={`sub:${item.clientProfileUid}`} className="rounded-2xl border border-border bg-surface p-3 text-sm">
      <p className="text-xs font-bold uppercase tracking-wide text-ink/55">Sub-entity</p>
      <Link href={`/clients/${encodeURIComponent(item.clientProfileUid)}`} className="font-semibold text-ink underline underline-offset-2">{item.clientName}</Link>
      <p className="mt-1 text-xs text-ink/60">{period(item.effectiveFrom, item.effectiveTo)}</p>
    </article>)}
  </DataSection>;
}

function IdentifierSection({ records, ownUid }: { records: ClientCoverageDetail["externalIdentifiers"]; ownUid: string }) {
  return <DataSection title="External identifiers" count={records.length}>
    {records.length === 0 ? <EmptyNote>No external identifiers recorded.</EmptyNote> : records.map((item, index) => <article key={`${item.systemNamespace}:${item.identifierType}:${item.identifierValue}:${item.effectiveFrom}:${index}`} className="rounded-2xl border border-border bg-surface p-3 text-sm">
      <p className="break-all font-mono font-semibold text-ink">{item.identifierValue}</p>
      <p className="mt-1 wrap-anywhere text-xs text-ink/65">{item.systemNamespace} · {item.sourceSystem} · {item.identifierType}</p>
      {item.clientProfileUid && item.clientProfileUid !== ownUid && <p className="mt-1 text-xs font-semibold text-ink/65">Held by a client merged into this one</p>}
      <p className="mt-2 text-xs text-ink/55">{period(item.effectiveFrom, item.effectiveTo)}</p>
      {item.sourceReference && <p className="mt-1 wrap-anywhere text-xs text-ink/55">Source: {item.sourceReference}</p>}
    </article>)}
  </DataSection>;
}

function BillingCoverageSection({ clientProfileUid, records, asOf, onChanged }: {
  clientProfileUid: string;
  records: ClientCoverageDetail["billingCoverage"];
  asOf: string;
  onChanged: () => void;
}) {
  const canConfirm = usePermission(PERMISSIONS.CLIENT_COVERAGE_CONFIRM);
  const { user } = useAuth();
  const action = useBillingAction();
  return <DataSection title="Billing coverage" count={records.length}>
    {records.length === 0 ? <div className="space-y-2"><CoverageBadge status="UNKNOWN" /><p className="text-sm text-ink/60">No verified billing-coverage record applies as of {asOf}.</p></div> : records.map((item: ClientBillingCoverage, index) => {
      const pendingConfirmation = item.status === "NOT_REQUIRED" && !item.confirmedBy;
      const sameUser = !!user?.id && !!item.recordedBy && user.id === item.recordedBy;
      const eligible = item.status === "NOT_REQUIRED" && pendingConfirmation && canConfirm && !sameUser;
      return <article key={`${item.coverageUid}:${index}`} className="space-y-3 rounded-2xl border border-border bg-surface p-3 text-sm">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-bold text-ink">{item.platform || "Platform not specified"}</p><p className="mt-1 text-xs text-ink/55">{period(item.effectiveFrom, item.effectiveTo)}</p></div><CoverageBadge status={item.status} pendingConfirmation={pendingConfirmation} /></div>
        {item.changeReason && <p className="leading-5">{item.changeReason}</p>}
        {item.sourceReference && <p className="wrap-anywhere text-xs text-ink/55">Source: {item.sourceReference}</p>}
        {item.status === "NOT_REQUIRED" && (item.confirmedBy
          ? <p className="text-xs text-ink/65">Confirmed by <PersonName uid={item.confirmedBy} />{item.confirmedAt ? ` · ${formatDateTime(item.confirmedAt)}` : ""}</p>
          : <div className="space-y-2">
            <p className={helpClassName}>A second authorised user must confirm this status.{sameUser ? " The person who recorded it cannot confirm it." : ""}{!canConfirm ? " Your account does not have confirmation permission." : ""}</p>
            {canConfirm && <Button variant="secondary" disabled={!eligible || action.busy} loading={action.busy} onClick={() => void action.run(async () => { await confirmClientBillingCoverage(clientProfileUid, item.coverageUid); onChanged(); })}>Confirm not required</Button>}
          </div>)}
      </article>;
    })}
    <ActionError message={action.error} />
  </DataSection>;
}

/** The one client number: the PMS client ID effective on the date, chosen the same way the Ratebook backend reads it. */
function ClientNumberLine({ record, asOf, ownUid }: { record: ClientCoverageDetail; asOf: string; ownUid: string }) {
  const live = (record.externalIdentifiers ?? []).filter((item) => !item.supersededAt && item.effectiveFrom <= asOf && (!item.effectiveTo || item.effectiveTo >= asOf));
  const pms = live.filter((item) => item.systemNamespace === "PMS" && item.identifierType === "CLIENT")
    .sort((a, b) => Number(a.clientProfileUid !== undefined && a.clientProfileUid !== ownUid) - Number(b.clientProfileUid !== undefined && b.clientProfileUid !== ownUid) || b.effectiveFrom.localeCompare(a.effectiveFrom) || (b.recordedAt ?? "").localeCompare(a.recordedAt ?? ""))[0];
  const others = live.filter((item) => item !== pms && item.identifierType === "CLIENT");
  return (
    <p className="mt-2 text-xs text-ink/70">
      <span className="font-bold uppercase tracking-wider text-ink/60">PMS client number</span>{" "}
      {pms ? <>{pms.identifierValue} ({pms.sourceSystem}). Agreements and rate imports read this number; it is not entered anywhere else.</> : "Not recorded. Add a PMS identifier of type client; agreements need it before they can be agreed."}
      {others.length > 0 && <span className="mt-1 block"><span className="font-bold uppercase tracking-wider text-ink/60">Other client IDs</span>{" "}{others.map((item) => `${item.identifierValue} (${item.systemNamespace}, ${item.sourceSystem})`).join(" · ")}{others.some((item) => item.systemNamespace === "PMS") && pms ? ". More than one PMS client ID is live; agreements read the one above (the latest start date)." : ""}</span>}
    </p>
  );
}
