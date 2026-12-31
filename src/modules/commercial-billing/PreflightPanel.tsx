"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { HiOutlineDocumentSearch } from "react-icons/hi";
import { Badge } from "@/components/ui/Badge";
import { Drawer } from "@/components/ui/Drawer";
import { EmptyState } from "@/components/ui/EmptyState";
import { useAuth } from "@/hooks/useAuth";
import { usePermission } from "@/hooks/usePermission";
import { getCheck, getCheckSummary, getPhaseBudgetSummary, getRequestLifecycle, listChecks, listPreflightReviewers, listRequestsNeedingReissue, listReviewsAssignedToMe } from "@/lib/api/modules/preflight.api";
import { PERMISSIONS } from "@/lib/utils/permissions";
import { ActionListSection } from "./ActionListSection";
import { CheckExportButtons } from "./ExportButtons";
import { BatchBoard, RecentBatches } from "./BatchBoard";
import { BatchUploadDrawer } from "./BatchUploadDrawer";
import { CheckCataloguePanel, CheckPacksApplied, CheckRatesFreshnessNote } from "./CheckCataloguePanel";
import { ClientPackDrafts } from "./ClientPackDrafts";
import { IdentityBadge, IdentityEvidence, InvoiceLines, RouteCoverageEvidence } from "./CheckEvidence";
import { IntakeBadge, IntakeEvidence } from "./IntakeEvidence";
import { DataHealthPanel } from "./DataHealthPanel";
import { FindingRow } from "./FindingRow";
import { groupFindings } from "./groupFindings";
import { RepeatedFindingRow } from "./RepeatedFindingRow";
import { GuidelinesPanel } from "./GuidelinesPanel";
import { InvoiceUpload } from "./InvoiceUploadForm";
import { PrebillApprovalQueue, PrebillApprovalsSection } from "./PrebillApprovals";
import { RequestQueue } from "./RequestQueue";
import { PreflightSummary } from "./PreflightSummary";
import { StandingExceptionsPanel } from "./StandingExceptionsPanel";
import { RevisionDiffSection } from "./RevisionDiffSection";
import {
  BILLING_ROUTE_LABELS, Button, CollapsibleSection, CoverageGapNote, Detail, EmptyNote, IncompleteCoverageChip, Pager, PanelHeader, QueryFeedback, StatusBadge, TableCard, Uid,
  checkboxClassName, eyebrowClassName, focusRingClassName, helpClassName, humanLabel, labelClassName, linkClassName, money,
  panelClassName, tableHeadRowClassName, tdClassName, thClassName, useBillingClients, useBillingQuery, useLazyBillingQuery,
} from "./billing-ui";
import type { BatchDetail, InvoiceCheckDetail, PreflightReviewer } from "./preflight.types";
import { PersonName } from "./PersonName";
import { PairedPdfPanel } from "./PairedPdfPanel";
import { InvoiceLedger } from "./preflight/InvoiceLedger";
import { OutcomeImportPanel } from "./preflight/OutcomeImportPanel";
import { formatDateTime } from "@/lib/utils/format";
import { formatDate as fmtDate } from "@/lib/utils/format";
import { PreflightNarrativeModelLog } from "./PreflightNarrativeModelLog";

const PAGE_SIZE = 25;

export function PreflightPanel({ agreementUid, initialCheckUid, initialRunUid }: {
  agreementUid?: string;
  /** Opens this check (linked from Billing controls). */
  initialCheckUid?: string;
  /** Opens this guideline reading (linked from Billing controls). */
  initialRunUid?: string;
}) {
  const { user } = useAuth();
  const clients = useBillingClients();
  const canWrite = usePermission(PERMISSIONS.PREFLIGHT_WRITE);
  const canReview = usePermission(PERMISSIONS.PREFLIGHT_REVIEW);
  const loadReviewers = useCallback((signal: AbortSignal) => canWrite ? listPreflightReviewers(signal) : Promise.resolve([]), [canWrite]);
  const reviewerOptions = useBillingQuery(loadReviewers);
  const [latestOnly, setLatestOnly] = useState(true);
  const [offset, setOffset] = useState(0);
  const [selectedUid, setSelectedUid] = useState<string | undefined>(initialCheckUid);
  const [showUpload, setShowUpload] = useState(false);
  const [showBatchUpload, setShowBatchUpload] = useState(false);
  const [openBatch, setOpenBatch] = useState<{ uid: string; initial?: BatchDetail }>();
  /** Bumped whenever checks change, so the batch board, recent batches and data health refetch if they are showing. */
  const [dataRefresh, setDataRefresh] = useState(0);
  const load = useCallback((signal: AbortSignal) => listChecks({ latestOnly, limit: PAGE_SIZE, offset, agreementUid }, signal), [latestOnly, offset, agreementUid]);
  const checks = useBillingQuery(load);
  const summary = useBillingQuery(getCheckSummary);
  const loadAssigned = useCallback((signal: AbortSignal) => canReview ? listReviewsAssignedToMe(signal) : Promise.resolve([]), [canReview]);
  const assigned = useBillingQuery(loadAssigned);
  const loadNeedsReissue = useCallback((signal: AbortSignal) => canWrite ? listRequestsNeedingReissue(signal) : Promise.resolve([]), [canWrite]);
  const needsReissue = useBillingQuery(loadNeedsReissue);
  function onChecked({ check }: InvoiceCheckDetail) {
    setShowUpload(false);
    setSelectedUid(check.uid);
    setOffset(0);
    checks.reload();
    summary.reload();
    // A corrected revision carries or invalidates open requests (R35).
    assigned.reload();
    needsReissue.reload();
    setDataRefresh((value) => value + 1);
  }

  function onBatchChecked(batch: BatchDetail) {
    setShowBatchUpload(false);
    setOpenBatch({ uid: batch.batch.uid, initial: batch });
    setOffset(0);
    checks.reload();
    summary.reload();
    assigned.reload();
    setDataRefresh((value) => value + 1);
  }

  function openCheck(uid: string) {
    setSelectedUid(uid);
  }

  return (
    <div className="space-y-6">
      <section aria-label="Preflight overview" className={`${panelClassName} space-y-4`}>
        <PanelHeader title="Preflight overview" description="All-time firm totals. Current verdicts use the latest check per invoice." />
        <QueryFeedback {...summary} />
        {!summary.loading && summary.data && <PreflightSummary summary={summary.data} />}
      </section>

      <StandingExceptionsPanel
        clients={clients}
        canReview={canReview}
        onChanged={() => { checks.reload(); summary.reload(); assigned.reload(); }}
      />

      <OutcomeImportPanel canWrite={canWrite} />

      <DataHealthPanel clients={clients} refreshKey={dataRefresh} />

      <RequestQueue
        assigned={assigned.error ? [] : assigned.data ?? []}
        needsReissue={needsReissue.error ? [] : needsReissue.data ?? []}
        clients={clients}
        canReview={canReview}
        canWrite={canWrite}
        onOpenCheck={openCheck}
        onReissued={() => { assigned.reload(); needsReissue.reload(); checks.reload(); summary.reload(); }}
      />

      <PrebillApprovalQueue clients={clients} refreshKey={dataRefresh} onOpenCheck={openCheck} />

      <Drawer isOpen={!!openBatch} onClose={() => setOpenBatch(undefined)} title="Batch results" size="3xl">
        {openBatch && <BatchBoard key={openBatch.uid} uid={openBatch.uid} initial={openBatch.initial} refreshKey={dataRefresh} clients={clients} onOpenCheck={openCheck} />}
      </Drawer>

      <section className={`${panelClassName} space-y-4`}>
        <PanelHeader
          title="Invoice checks"
          description={agreementUid ? <>Showing checks that selected this agreement. <Link href="/commercial-billing?view=preflight" className={linkClassName}>Show all checks</Link></> : undefined}
          actions={<>
            <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap text-xs font-bold text-ink/70">
              <input type="checkbox" className={checkboxClassName} checked={!latestOnly} onChange={(event) => { setLatestOnly(!event.target.checked); setOffset(0); }} />
              Include earlier revisions
            </label>
            {canWrite && <Button variant="secondary" onClick={() => setShowBatchUpload(true)}>Check a batch</Button>}
            {canWrite && <Button onClick={() => setShowUpload(true)}>Check draft invoice</Button>}
          </>}
        />
        <QueryFeedback {...checks} />
        {!checks.loading && checks.data?.items.length === 0 && <EmptyState
          title={agreementUid ? "No invoice checks found for this agreement." : "No invoice checks found."}
          description={canWrite ? "Check a draft invoice to see its verdict and findings here." : undefined}
          icon={<HiOutlineDocumentSearch className="h-5 w-5" />}
        />}
        {!!checks.data?.items.length && (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border sm:hidden" aria-label="Invoice checks">
            {checks.data.items.map((check) => {
              const clientName = clients.find((client) => client.uid === check.clientProfileUid)?.name;
              const effectiveVerdict = checks.data?.effectiveVerdicts?.[check.uid] ?? check.verdict;
              return (
                <li key={check.uid} className={selectedUid === check.uid ? "bg-field" : undefined}>
                  <button type="button" className="block w-full cursor-pointer space-y-2 px-5 py-4 text-left" onClick={() => setSelectedUid(check.uid)} aria-pressed={selectedUid === check.uid}>
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate font-semibold text-ink" title={check.invoiceReference}>{check.invoiceReference}</span>
                      <span className="shrink-0 font-semibold tabular-nums text-ink">{money(check.exposure.total, check.exposure.currency)}</span>
                    </span>
                    <span className="block truncate text-xs text-ink/70">{clientName ?? check.clientProfileUid} · revision {check.revision}</span>
                    <span className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={effectiveVerdict} />
                      {checks.data?.awaitingReview?.includes(check.uid) && <Badge>Awaiting partner</Badge>}
                      {checks.data?.awaitingApproval?.includes(check.uid) && <Badge>Awaiting approval</Badge>}
                      {check.fullyChecked === false && <IncompleteCoverageChip gaps={check.coverageGaps} />}
                    </span>
                    {check.outcomeTypes.length > 0 && <span className="block text-xs text-ink/70">Outcomes: {check.outcomeTypes.map(humanLabel).join(", ")}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {!!checks.data?.items.length && (
          <TableCard className="hidden sm:block">
            <table className="w-full min-w-[960px] border-collapse text-left text-sm">
              <thead>
                <tr className={tableHeadRowClassName}><th scope="col" className={thClassName}>Invoice</th><th scope="col" className={thClassName}>Client</th><th scope="col" className={thClassName}>Billing route</th><th scope="col" className={thClassName}>Verdict</th><th scope="col" className={`${thClassName} text-right`}>Potential exposure</th><th scope="col" className={thClassName}>Recorded outcomes</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {checks.data.items.map((check) => {
                  const clientName = clients.find((client) => client.uid === check.clientProfileUid)?.name;
                  const effectiveVerdict = checks.data?.effectiveVerdicts?.[check.uid] ?? check.verdict;
                  return (
                    <tr key={check.uid} className={`transition-colors ${selectedUid === check.uid ? "bg-field" : "hover:bg-field/50"}`}>
                      <td className={tdClassName}>
                        {/* One line per identifier: the reference truncates (full text in the tooltip) and the revision sits underneath, so a long ref never breaks across lines. */}
                        <button type="button" title={`${check.invoiceReference} · revision ${check.revision}`} className={`${linkClassName} block max-w-[14rem] cursor-pointer truncate whitespace-nowrap text-left`} onClick={() => setSelectedUid(check.uid)} aria-pressed={selectedUid === check.uid}>{check.invoiceReference}</button>
                        <span className="mt-0.5 block whitespace-nowrap text-xs tabular-nums text-ink/50">Revision {check.revision}</span>
                      </td>
                      <td className={`${tdClassName} min-w-[11rem] max-w-[16rem] text-ink/80`}>{clientName ? <span className="line-clamp-2 break-words" title={clientName}>{clientName}</span> : <Uid>{check.clientProfileUid}</Uid>}</td>
                      <td className={`${tdClassName} whitespace-nowrap text-ink/80`}>{check.billingRoute ? BILLING_ROUTE_LABELS[check.billingRoute] : "Not recorded"}{check.billingRoute === "EBILLING" && check.billingPlatform && <span className="mt-0.5 block text-xs text-ink/60">{check.billingPlatform}</span>}</td>
                      <td className={`${tdClassName} min-w-[13rem]`}>
                        {/* Badges stack vertically (each a single-line pill) instead of wrapping into lozenges. */}
                        <div className="flex flex-col items-start gap-1.5">
                          <StatusBadge status={effectiveVerdict} />
                          {checks.data?.awaitingReview?.includes(check.uid) && <Badge>Awaiting partner</Badge>}
                          {checks.data?.awaitingApproval?.includes(check.uid) && <Badge>Awaiting approval</Badge>}
                          {check.fullyChecked === false && <IncompleteCoverageChip gaps={check.coverageGaps} />}
                        </div>
                        {check.fullyChecked === false && !!check.coverageGaps?.length && <CoverageGapNote gaps={check.coverageGaps} />}
                        {effectiveVerdict !== check.verdict && <span className="mt-1 block text-xs text-ink/50">Automated: {humanLabel(check.verdict)}</span>}
                      </td>
                      <td className={`${tdClassName} whitespace-nowrap text-right font-semibold tabular-nums`}>{money(check.exposure.total, check.exposure.currency)}</td>
                      <td className={`${tdClassName} min-w-[9rem] text-ink/70`}>{check.outcomeTypes.length ? check.outcomeTypes.map(humanLabel).join(", ") : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableCard>
        )}
        {checks.data && (offset > 0 || offset + PAGE_SIZE < checks.data.total) && (
          <Pager
            summary={<>Showing {offset + 1}–{Math.min(offset + PAGE_SIZE, checks.data.total)} of {checks.data.total}</>}
            previousLabel="Previous page"
            nextLabel="Next page"
            previousDisabled={checks.loading || offset === 0}
            nextDisabled={checks.loading || offset + PAGE_SIZE >= checks.data.total}
            onPrevious={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
            onNext={() => setOffset(offset + PAGE_SIZE)}
          />
        )}
        <RecentBatches refreshKey={dataRefresh} activeUid={openBatch?.uid} onOpen={(uid) => setOpenBatch({ uid })} />
      </section>

      <BatchUploadDrawer isOpen={canWrite && showBatchUpload} clients={clients} onClose={() => setShowBatchUpload(false)} onCreated={onBatchChecked} />

      <Drawer isOpen={canWrite && showUpload} onClose={() => setShowUpload(false)} title="Check a draft invoice" size="lg">
        <InvoiceUpload clients={clients} onChecked={onChecked} />
      </Drawer>

      <Drawer isOpen={!!selectedUid} onClose={() => setSelectedUid(undefined)} title="Invoice check" size="3xl">{selectedUid && <CheckDetails key={selectedUid} uid={selectedUid} canWrite={canWrite} canReview={canReview} currentUserUid={user?.id ?? ""} reviewers={reviewerOptions.data ?? []} clients={clients} onChecked={onChecked} onSelect={setSelectedUid} onOutcome={() => { checks.reload(); summary.reload(); }} onReviewChanged={() => { assigned.reload(); needsReissue.reload(); checks.reload(); summary.reload(); setDataRefresh((value) => value + 1); }} />}</Drawer>
      <GuidelinesPanel clients={clients} initialRunUid={initialRunUid} />
      <CheckCataloguePanel />
      <section className={`${panelClassName} space-y-4`}><ClientPackDrafts clients={clients} /></section>
    </div>
  );
}

function CheckDetails({ uid, canWrite, canReview, currentUserUid, reviewers, clients, onSelect, onChecked, onOutcome, onReviewChanged }: {
  uid: string;
  canWrite: boolean;
  canReview: boolean;
  currentUserUid: string;
  reviewers: PreflightReviewer[];
  clients: ReturnType<typeof useBillingClients>;
  onSelect: (uid: string) => void;
  onChecked: (result: InvoiceCheckDetail) => void;
  onOutcome: () => void;
  onReviewChanged: () => void;
}) {
  const load = useCallback((signal: AbortSignal) => getCheck(uid, signal), [uid]);
  const detail = useBillingQuery(load);
  const loadLifecycle = useCallback((signal: AbortSignal) => getRequestLifecycle(uid, signal), [uid]);
  const requestLifecycle = useBillingQuery(loadLifecycle);
  const canReadRatebook = usePermission(PERMISSIONS.RATEBOOK_READ);
  const canReadFullRates = usePermission(PERMISSIONS.RATEBOOK_FULL_VIEW);
  const loadPhaseBudget = useCallback((signal: AbortSignal) => getPhaseBudgetSummary(uid, signal), [uid]);
  const phaseBudget = useLazyBillingQuery(canReadFullRates, loadPhaseBudget, 0);
  const [showRevision, setShowRevision] = useState(false);
  const [outcomesOpen, setOutcomesOpen] = useState(false);
  const [reviewRefresh, setReviewRefresh] = useState(0);

  const check = detail.data?.check;
  if (!check || !detail.data) return <section className={panelClassName}><QueryFeedback {...detail} /></section>;
  const previousCheckUid = check.previousCheckUid;
  const coverageSnapshots = detail.data.coverageSnapshots ?? check.coverageSnapshots ?? [];
  const coverageFindings = detail.data.coverageFindings ?? [];
  const identity = detail.data.identity;
  const effectiveVerdict = detail.data.effectiveVerdict ?? check.verdict;
  const effectiveFindingCount = detail.data.findings.length;
  const clientName = clients.find((client) => client.uid === check.clientProfileUid)?.name;
  const exposureIssues = Object.entries(check.exposure.byIssue);
  const hasUnquantifiedIncrement = detail.data.findings.some((finding) =>
    finding.code === "BILLING_INCREMENT_VIOLATION" && finding.exposureAmount == null);
  const findingGroups = groupFindings(detail.data.findings);
  const outcomes = detail.data.outcomes;
  const acceptedExposure = detail.data.acceptedExposure ?? 0;

  return (
    <section aria-label="Invoice check detail" className="rounded-[2rem] border border-border/60 bg-surface shadow-sm">
      <div className="space-y-5 p-5 sm:p-6">
        <QueryFeedback {...detail} />
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <p className={eyebrowClassName}>Invoice check</p>
            <h2 className="mt-1 wrap-anywhere text-xl font-bold tracking-tight text-ink">{check.invoiceReference} · revision {check.revision}</h2>
            <p className="mt-1 text-sm text-ink/60">{check.lineCount} {check.lineCount === 1 ? "line" : "lines"} · {money(check.invoiceAmount, check.currency)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {previousCheckUid && <Button variant="secondary" onClick={() => onSelect(previousCheckUid)}>Open previous revision</Button>}
            {canWrite && check.latest && <Button variant="secondary" onClick={() => setShowRevision(true)}>Upload corrected revision</Button>}
          </div>
        </div>

        <div role="region" aria-label="Effective invoice status" className="flex flex-col gap-3 rounded-2xl border border-border bg-field/40 px-4 py-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5">
          <div className="flex shrink-0 items-center gap-3">
            <span className={labelClassName}>Effective invoice status</span>
            <StatusBadge status={effectiveVerdict} size="md" />
          </div>
          <p className={helpClassName}>{effectiveVerdict !== check.verdict
            ? <>Original automated result: {humanLabel(check.verdict)} · Effective status includes evidence and decisions recorded for this revision.</>
            : <>Automated result: {humanLabel(check.verdict)} · Verified partner decisions resolve only their matching manual finding.</>}</p>
          {detail.data.approvalRejected && <p className={helpClassName}>On hold: a pre-bill approval was rejected</p>}
          {!detail.data.approvalRejected && detail.data.awaitingApproval && <p className={helpClassName}>Awaiting pre-bill approval</p>}
          {(detail.data.valueAtRisk ?? []).length > 0 && <p className={helpClassName}>Value at risk{" "}
            {(detail.data.valueAtRisk ?? []).map((risk, index) => <span key={risk.currency} className="font-semibold tabular-nums text-ink/80">{index > 0 ? " · " : ""}{money(risk.amount, risk.currency)}</span>)}
            {" "}· largest risk per line plus invoice-level, never added across currencies</p>}
          {acceptedExposure > 0 && <p className={helpClassName}>Expected write-down <span className="font-semibold tabular-nums text-ink/80">{money(acceptedExposure, check.currency)}</span> · accepted by partner exception</p>}
        </div>

        <dl className="grid gap-4 sm:grid-cols-2">
          <Detail label="Client">{clientName}<Uid className="block">{check.clientProfileUid}</Uid></Detail>
          <Detail label="Submitted matter reference">{check.matterReference || <span className="font-normal text-ink/50">Not provided</span>}</Detail>
        </dl>
      </div>

      {canReadFullRates && <CollapsibleSection title="Phase spending" ariaLabel="Reviewed phase spending for this invoice">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className={helpClassName}>Totals are tied to this checked invoice revision.</p>
          <Button variant="secondary" onClick={phaseBudget.reload}>Refresh phase totals</Button>
        </div>
        {phaseBudget.loading ? <p role="status" className={helpClassName}>Loading the reviewed phase totals…</p> :
          phaseBudget.error ? <p role="status" className={helpClassName}>Phase totals could not be loaded. {phaseBudget.error}</p> :
            !phaseBudget.data ? <p role="status" className={helpClassName}>Phase totals are not available for this invoice.</p> :
              phaseBudget.data.status !== "AVAILABLE" ? <p role="status" className={helpClassName}>{phaseBudget.data.message}</p> :
                <div className="space-y-3">
                  <p className={helpClassName}>{phaseBudget.data.message}</p>
                  <div className="grid gap-3 md:grid-cols-2">
                    {phaseBudget.data.expenseAllowance && <article aria-label="Matter expense allowance" className="rounded-xl border border-border bg-field/40 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-bold text-ink">Matter expense allowance</h4>
                        <span className="text-xs font-bold">{phaseBudget.data.expenseAllowance.status === "REVIEW" ? "Support needs review" : phaseBudget.data.expenseAllowance.status === "OVER_CAP" ? "Over cap" : "Within cap"}</span>
                      </div>
                      <p className="mt-2 text-sm text-ink/70">{phaseBudget.data.expenseAllowance.periodStart} to {phaseBudget.data.expenseAllowance.periodEnd}</p>
                      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                        <Detail label="Prior-expense ledger as of">{phaseBudget.data.expenseAllowance.ledgerAsOf}</Detail>
                        <Detail label="Earlier supported expenses">{money(phaseBudget.data.expenseAllowance.priorExpenses, phaseBudget.data.expenseAllowance.currency)}</Detail>
                        <Detail label="This bill billed expenses">{money(phaseBudget.data.expenseAllowance.currentExpenses, phaseBudget.data.expenseAllowance.currency)}</Detail>
                        <Detail label="This bill supported expenses">{phaseBudget.data.expenseAllowance.supportedCurrentExpenses == null ? "Not established" : money(phaseBudget.data.expenseAllowance.supportedCurrentExpenses, phaseBudget.data.expenseAllowance.currency)}</Detail>
                        <Detail label="Projected expenses used">{money(phaseBudget.data.expenseAllowance.used, phaseBudget.data.expenseAllowance.currency)}</Detail>
                        <Detail label="Expense allowance">{money(phaseBudget.data.expenseAllowance.cap, phaseBudget.data.expenseAllowance.currency)}</Detail>
                      </dl>
                      <p className="mt-3 text-sm font-semibold text-ink">{phaseBudget.data.expenseAllowance.status === "REVIEW"
                        ? "The billed projection includes charges whose support is not established. Review the expense findings before relying on the balance."
                        : phaseBudget.data.expenseAllowance.status === "OVER_CAP"
                        ? `${money(phaseBudget.data.expenseAllowance.overCap, phaseBudget.data.expenseAllowance.currency)} over the expense allowance`
                        : `${money(phaseBudget.data.expenseAllowance.remaining, phaseBudget.data.expenseAllowance.currency)} remains in the expense allowance`}</p>
                    </article>}
                    {phaseBudget.data.phases.map((phase) => <article key={phase.phaseCode} aria-label={`Phase ${phase.phaseCode} spending`} className="rounded-xl border border-border bg-field/40 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-bold text-ink">Phase {phase.phaseCode}</h4>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${phase.status === "OVER_CAP" ? "bg-danger/10 text-danger" : "bg-success/10 text-success"}`}>
                          {phase.status === "OVER_CAP" ? "Over cap" : "Within cap"}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-ink/70">{phase.periodStart} to {phase.periodEnd}</p>
                      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                        <Detail label="Earlier fees">{money(phase.priorFees, phase.currency)}</Detail>
                        <Detail label="This bill">{money(phase.currentFees, phase.currency)}</Detail>
                        <Detail label="Fees used">{money(phase.used, phase.currency)}</Detail>
                        <Detail label="Phase cap">{money(phase.cap, phase.currency)}</Detail>
                      </dl>
                      <p className="mt-3 text-sm font-semibold text-ink">
                        {phase.status === "OVER_CAP"
                          ? `${money(phase.overCap, phase.currency)} over the phase cap`
                          : `${money(phase.remaining, phase.currency)} remains in the phase cap`}
                      </p>
                    </article>)}
                  </div>
                </div>}
      </CollapsibleSection>}

      <CollapsibleSection title={`Findings (${effectiveFindingCount})`} defaultOpen>
        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-field/40 px-4 py-3 text-sm">
            <h4 className="font-bold text-ink">Potential exposure · {money(check.exposure.total, check.exposure.currency)}</h4>
            {hasUnquantifiedIncrement && <p className="mt-1 text-xs text-ink/70">This total excludes a billing-increment finding because the source does not specify whether partial increments round up or down.</p>}
            {exposureIssues.length > 0 && <ul className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink/70">
              {exposureIssues.map(([issue, amount]) => <li key={issue} className="tabular-nums">{humanLabel(issue)} · {money(amount, check.exposure.currency)}</li>)}
            </ul>}
          </div>
          <CheckPacksApplied checkUid={check.uid} />
          <CheckRatesFreshnessNote checkUid={check.uid} />
          <p className={helpClassName}>Narrative excerpts of up to 80 characters are kept only in narrative findings (block billing, vague narrative, internal activity and several attendees). No other finding stores narrative text.</p>
          {detail.data.findings.length === 0 && <EmptyNote>No findings were recorded for this revision.</EmptyNote>}
          {findingGroups.length < detail.data.findings.length && <p className={helpClassName}>A note that repeats on several lines is shown once, with the lines it covers. Holds are listed first.</p>}
          <ul className="space-y-3">
            {findingGroups.map((group) => group.kind === "repeated" ? <RepeatedFindingRow key={group.key} findings={group.findings} canReadRatebook={canReadRatebook} /> : (({ finding, index }) => <FindingRow key={`${index}-${finding.lineNumber}-${finding.code}-${finding.ruleUid ?? finding.message}`} finding={finding} currency={check.currency} clientProfileUid={check.clientProfileUid} canReadRatebook={canReadRatebook} canWrite={canWrite} canReview={canReview} checkIsLatest={check.latest} currentUserUid={currentUserUid} reviewers={reviewers} checkUid={check.uid} reviewHistory={detail.data?.manualReviewEvents?.filter((event) => event.ruleUid === finding.ruleUid) ?? []} exception={finding.findingKey ? detail.data?.findingExceptions?.find((entry) => entry.findingKey === finding.findingKey) : undefined} exceptionEvents={finding.findingKey ? detail.data?.exceptionEvents?.filter((event) => event.findingKey === finding.findingKey) : undefined} requestLifecycle={requestLifecycle.data?.requests} onDispositionSaved={() => { detail.reload(); requestLifecycle.reload(); setReviewRefresh((value) => value + 1); onReviewChanged(); }} />)(group))}
          </ul>
        </div>
      </CollapsibleSection>

      <PrebillApprovalsSection
        key={`${check.uid}-${detail.data.prebillApprovals?.length ?? 0}`}
        check={check}
        approvals={detail.data.prebillApprovals ?? []}
        findings={detail.data.findings}
        awaitingApproval={detail.data.awaitingApproval ?? false}
        approvalRejected={detail.data.approvalRejected ?? false}
        satisfiedByApproval={detail.data.satisfiedByApproval ?? []}
        canWrite={canWrite}
        canReview={canReview}
        currentUserUid={currentUserUid}
        reviewers={reviewers}
        onSaved={() => { detail.reload(); setReviewRefresh((value) => value + 1); onReviewChanged(); }}
      />

      <PairedPdfPanel key={`pdf-${check.uid}`} checkUid={check.uid} canWrite={canWrite} isLatest={check.latest} onChanged={() => { detail.reload(); onReviewChanged(); }} />

      <CheckExportButtons checkUid={check.uid} invoiceReference={check.invoiceReference} revision={check.revision} />
      <PreflightNarrativeModelLog clientUid={check.clientProfileUid} />
      <ActionListSection checkUid={check.uid} invoiceReference={check.invoiceReference} revision={check.revision} refreshKey={reviewRefresh} />
      {previousCheckUid && <RevisionDiffSection checkUid={check.uid} previousRevision={check.revision - 1} refreshKey={reviewRefresh} />}

      <CollapsibleSection title="Invoice identity verification" ariaLabel="Invoice identity evidence" badge={<IdentityBadge identity={identity} />}>
        <IdentityEvidence identity={identity} clients={clients} />
      </CollapsibleSection>

      <CollapsibleSection title="Billing route & coverage evidence" ariaLabel="Billing route and coverage evidence" badge={<span className="text-xs text-ink/60">{check.billingRoute ? BILLING_ROUTE_LABELS[check.billingRoute] : "Route not recorded"}</span>}>
        <RouteCoverageEvidence route={check.billingRoute} platform={check.billingPlatform} snapshots={coverageSnapshots} findings={coverageFindings} clients={clients} />
      </CollapsibleSection>

      <CollapsibleSection title="Imported file & reconciliation" ariaLabel="Imported file and reconciliation evidence" badge={<IntakeBadge source={check.source} intake={detail.data.intake} />}>
        <IntakeEvidence source={check.source} intake={detail.data.intake} currency={check.currency} />
      </CollapsibleSection>

      {detail.data.clioSource && canReadRatebook && (
        <CollapsibleSection title="Clio activity and agreement rates">
          <div className="space-y-3 text-sm">
            <p>Clio bill {detail.data.clioSource.billExternalId} · Connection {detail.data.clioSource.connectorUid}</p>
            <p>Currency {detail.data.clioSource.currency} · {detail.data.clioSource.currencyBasis}
              {detail.data.clioSource.currencyEvidence && ` · ${detail.data.clioSource.currencyEvidence}`}</p>
            {detail.data.clioSource.lines.map((line) => (
              <p key={line.sourceLineId}>
                Line {line.sourceLineId} · Activity {line.activityExternalId ?? "none"} ·
                {" "}Activity rate {line.activityRate ?? "unknown"} · Agreement rate {line.agreedRate ?? "unknown"} ·
                {" "}Bill rate {line.billRate ?? "unknown"} · Hours {line.activityHours ?? "unknown"}
              </p>
            ))}
          </div>
        </CollapsibleSection>
      )}

      <CollapsibleSection title={`Invoice lines (${detail.data.lines.length})`}>
        <InvoiceLines lines={detail.data.lines} currency={check.currency} canReadRatebook={canReadRatebook} />
      </CollapsibleSection>

      <CollapsibleSection
        title={`Recorded invoice outcomes (${outcomes.length})`}
        open={outcomesOpen}
        onOpenChange={setOutcomesOpen}
      >
        <div className="space-y-4">
          {outcomes.length === 0 && <EmptyNote>No outcomes recorded yet. Record one with Record outcome in the ledger below.</EmptyNote>}
          {outcomes.some((outcome) => outcome.type === "PAYMENT_RECEIVED") && <p className="text-xs text-ink/60">Paid and balance figures, net of reversals and refunds, are in the invoice ledger below.</p>}
          {outcomes.length > 0 && <ul className="divide-y divide-border rounded-2xl border border-border text-sm">
            {outcomes.map((outcome) => (
              <li key={outcome.uid} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={outcome.type} />
                    <span className="font-semibold tabular-nums">{fmtDate(outcome.occurredOn)}{outcome.reductionAmount != null ? ` · ${money(outcome.reductionAmount, outcome.currency)}` : outcome.paymentAmount != null ? ` · ${money(outcome.paymentAmount, outcome.currency)}` : ""}</span>
                  </div>
                  <p className="mt-1 text-xs text-ink/60">Recorded by <PersonName uid={outcome.recordedBy} /> · {formatDateTime(outcome.recordedAt)}</p>
                </div>
                {outcome.checkUid !== check.uid && <button type="button" className={`${linkClassName} ${focusRingClassName} cursor-pointer text-xs`} onClick={() => onSelect(outcome.checkUid)}>Open related revision</button>}
              </li>
            ))}
          </ul>}
        </div>
      </CollapsibleSection>

      <InvoiceLedger invoiceUid={check.invoiceUid} canWrite={canWrite} onChanged={() => { detail.reload(); onOutcome(); }} />

      <Drawer isOpen={canWrite && check.latest && showRevision} onClose={() => setShowRevision(false)} title="Upload corrected revision" size="lg">
        <InvoiceUpload clients={clients} previous={check} previousIdentity={identity} onChecked={onChecked} />
      </Drawer>
    </section>
  );
}
