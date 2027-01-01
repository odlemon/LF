"use client";

import type { ApiError } from "@/lib/apiError";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { volumeDiscountApi } from "@/lib/api/modules/volumeDiscount.api";
import { listClients } from "@/lib/api/modules/firm.api";
import type {
  VolumeDiscountProgram,
  ClientSpendRecord,
  VolumeDiscountDashboard,
  AddSpendRecordCommand,
} from "@/modules/volume-discount/types";
import { AddSpendModal } from "@/modules/volume-discount/components/AddSpendModal";
import { PanelAgreementFormModal } from "@/modules/volume-discount/components/PanelAgreementFormModal";
import { SecondmentUsageModal } from "@/modules/volume-discount/components/SecondmentUsageModal";
import type { PanelAgreement, CreatePanelAgreementCommand } from "@/modules/volume-discount/types";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Pagination } from "@/components/ui/Pagination";
import toast from "react-hot-toast";
import { HiOutlinePlus, HiOutlineCheckCircle, HiOutlineShieldCheck, HiOutlineClock } from "react-icons/hi";
import { Skeleton, SkeletonCard, SkeletonKpiTile, SkeletonTable, LoadError } from "@/components/ui/Skeleton";
import { formatDate as sharedFormatDate } from "@/lib/utils/format";
import { TIER_SPEND_DEFINITION, TIER_SPEND_LABEL } from "@/modules/volume-discount/tier-copy";

const ROWS_PAGE_SIZE = 10;

/** What a spend row counts as, in words a firm reads; the stored source and basis are internal values. */
function spendBasisLabel(basis: string | undefined, source: string): string {
  switch (basis) {
    case "BILLED":
      return "Billed spend";
    case "CASH":
      return "Cash received (not counted)";
    case "DEMO":
      return "Sample data (not counted)";
    case "MANUAL":
      return "Entered by hand";
    default:
      return source === "MANUAL" ? "Entered by hand" : "Recorded by the system";
  }
}

export default function VolumeDiscountDetailPage() {
  const params = useParams();
  const uid = params.uid as string;

  const [program, setProgram] = useState<VolumeDiscountProgram | null>(null);
  const [dashboard, setDashboard] = useState<VolumeDiscountDashboard | null>(null);
  const [spendRecords, setSpendRecords] = useState<ClientSpendRecord[]>([]);
  const [clientName, setClientName] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadKey, setLoadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isActivating, setIsActivating] = useState(false);
  const [isAddSpendOpen, setIsAddSpendOpen] = useState(false);
  const [panel, setPanel] = useState<PanelAgreement | null>(null);
  const [isPanelFormOpen, setIsPanelFormOpen] = useState(false);
  const [isSecondmentOpen, setIsSecondmentOpen] = useState(false);
  const [crossingsPage, setCrossingsPage] = useState(0);
  const [spendPage, setSpendPage] = useState(0);

  useEffect(() => {
    let isActive = true;

    async function doLoad() {
      if (!uid) return;
      try {
        const [prog, dash, records] = await Promise.all([
          volumeDiscountApi.getProgram(uid),
          volumeDiscountApi.getDashboard(uid),
          volumeDiscountApi.listSpendRecords(uid).catch(() => [] as ClientSpendRecord[]),
        ]);
        if (!isActive) return;
        setProgram(prog);
        setDashboard(dash);
        setSpendRecords(records);
        volumeDiscountApi.getPanelAgreement(uid).then(setPanel).catch(() => setPanel(null));
        try {
          const clients = await listClients();
          if (isActive) {
            setClientName(clients.find((c) => c.uid === prog.clientProfileUid)?.name || null);
          }
        } catch {
          // client name is best-effort for display
        }
      } catch (caught) {
        const err = caught as ApiError;
        if (isActive) {
          setError(err.response?.status === 403
            ? "Billed spend and cash received are not available for your role."
            : err.response?.data?.message || err.message || "Failed to load program");
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void doLoad();
    return () => {
      isActive = false;
    };
  }, [uid, loadKey]);

  const reload = async () => {
    try {
      const [prog, dash, records] = await Promise.all([
        volumeDiscountApi.getProgram(uid),
        volumeDiscountApi.getDashboard(uid),
        volumeDiscountApi.listSpendRecords(uid).catch(() => [] as ClientSpendRecord[]),
      ]);
      setProgram(prog);
      setDashboard(dash);
      setSpendRecords(records);
    } catch (caught) {
      const err = caught as ApiError;
      toast.error(err.response?.data?.message || err.message || "Failed to reload program");
    }
  };

  const handleActivate = async () => {
    setIsActivating(true);
    try {
      await volumeDiscountApi.activateProgram(uid);
      toast.success("Program activated.");
      await reload();
    } catch (caught) {
      const err = caught as ApiError;
      toast.error(err.response?.data?.message || err.message || "Failed to activate");
    } finally {
      setIsActivating(false);
    }
  };

  const handleAddSpend = async (command: AddSpendRecordCommand) => {
    await volumeDiscountApi.addSpendRecord(uid, command);
    toast.success("Spend record added.");
    await reload();
  };

  const handleCreatePanelAgreement = async (command: CreatePanelAgreementCommand) => {
    const created = await volumeDiscountApi.createPanelAgreement(uid, command);
    setPanel(created);
    toast.success("Panel agreement added.");
  };

  const handleRecordSecondmentUsage = async (hours: number, matterUid?: string) => {
    const updated = await volumeDiscountApi.recordSecondmentUsage(uid, hours, matterUid);
    setPanel(updated);
    toast.success("Secondment usage recorded.");
  };

  // Newest upgrade first, and the total the firm still has to pay out.
  const crossings = [...(dashboard?.tierCrossings ?? [])].sort((a, b) =>
    b.occurredAt.localeCompare(a.occurredAt),
  );
  const insufficient = dashboard?.insufficientInvoices === true;
  const restricted = dashboard?.restrictedView === true;
  const withheldTier = restricted;
  const NOT_SHOWN = "Not shown: part of this programme is restricted";
  const scope = dashboard?.scope ?? program?.scope ?? null;
  const scopeClients = scope?.includesSubsidiaries ? scope.clients : [];
  const clientLabel = clientName
    || (scope?.clients ?? []).find((c) => c.clientProfileUid === program?.clientProfileUid)?.name
    || program?.clientProfileUid;
  const minimumInvoices = dashboard?.minimumInvoices ?? 3;
  const creditsOwed = insufficient ? 0 : dashboard?.pendingCreditAmount ?? 0;
  const crossingsTotalPages = Math.max(1, Math.ceil(crossings.length / ROWS_PAGE_SIZE));
  const pageCrossings = crossings.slice(
    crossingsPage * ROWS_PAGE_SIZE,
    crossingsPage * ROWS_PAGE_SIZE + ROWS_PAGE_SIZE
  );
  const hasClientColumn = scopeClients.length > 0 || spendRecords.some((r) => r.sourceClientName);
  const spendTotalPages = Math.max(1, Math.ceil(spendRecords.length / ROWS_PAGE_SIZE));
  const pageSpendRecords = spendRecords.slice(
    spendPage * ROWS_PAGE_SIZE,
    spendPage * ROWS_PAGE_SIZE + ROWS_PAGE_SIZE
  );

  const formatMoney = (value: number, currency: string) => {
    try {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
      }).format(value);
    } catch {
      return `${currency} ${value.toFixed(2)}`;
    }
  };

  // Spend dates arrive as a plain date and need a time before they parse consistently;
  // a tier crossing arrives as a full timestamp and must not have one appended.
  const formatDate = (date: string) => {
    if (!date) return "—";
    const parsed = new Date(date.includes("T") ? date : date + "T00:00:00");
    if (Number.isNaN(parsed.getTime())) return "—";
    return sharedFormatDate(parsed);
  };

  if (isLoading) {
    return (
      <div role="status" aria-busy="true" className="p-8 max-w-5xl w-full mx-auto flex flex-col gap-8">
        <span className="sr-only">Loading programme</span>
        <div className="flex flex-col gap-2.5">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-8 w-64" />
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <SkeletonKpiTile key={i} />)}
        </div>
        <SkeletonCard lines={3} className="h-40" />
        <SkeletonTable label="Loading spend records" rows={4} />
      </div>
    );
  }

  if (error || !program || !dashboard) {
    return <LoadError title="Programme unavailable" message={error || "Program not found"} onRetry={() => { setError(null); setIsLoading(true); setLoadKey((k) => k + 1); }} />;
  }

  return (
    <div className="p-8 max-w-5xl w-full mx-auto flex flex-col gap-8">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-ink tracking-tight">Volume Discount Program</h1>
            <Badge variant={program.status === "ACTIVE" ? "success" : program.status === "DRAFT" ? "warning" : "neutral"}>
              {program.status}
            </Badge>
          </div>
          <p className="text-sm text-ink/60 mt-1">
            Client: {clientLabel} • {program.currency}
          </p>
          {scopeClients.length > 0 && (
            <p className="text-sm text-ink/60 mt-1">
              Includes subsidiaries:{" "}
              {scopeClients
                .map((c) => `${c.name} (${c.decidedInvoices} decided${c.billedSpend != null && !insufficient ? `, ${formatMoney(c.billedSpend, program.currency)}` : ""})`)
                .join(", ")}
              {scope?.note ? `. ${scope.note}.` : ""}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {program.status === "DRAFT" && (
            <Button
              variant="primary"
              onClick={handleActivate}
              disabled={isActivating}
              className="self-start sm:self-center"
            >
              <HiOutlineCheckCircle className="w-4 h-4" />
              {isActivating ? "Activating..." : "Activate Program"}
            </Button>
          )}
          <Button
            variant="secondary"
            onClick={() => setIsAddSpendOpen(true)}
            className="self-start sm:self-center"
          >
            <HiOutlinePlus className="w-4 h-4" />
            Add Spend
          </Button>
        </div>
      </div>

      {dashboard.restrictedView && (
        <p role="status" className="rounded-2xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-ink">
          {dashboard.restrictedViewNote || "Some entities of this group are restricted for you, so only the entities you can see are counted."}
        </p>
      )}
      {insufficient && (
        <p role="status" className="rounded-2xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-ink">
          {dashboard.insufficientInvoicesMessage || `Not enough invoices yet (${dashboard.decidedInvoiceCount ?? 0} of ${minimumInvoices}): tier is not calculated.`}
        </p>
      )}
      {dashboard.manualSpendNote && (
        <p role="note" className="text-xs text-ink/70" data-testid="manual-spend-note">{dashboard.manualSpendNote}</p>
      )}
      {!dashboard.manualSpendNote && (dashboard.manualSpendNotCounted ?? 0) > 0 && (
        <p role="note" className="text-xs text-ink/70">Manual, unverified spend of {formatMoney(dashboard.manualSpendNotCounted ?? 0, program.currency)} is listed but not counted yet.</p>
      )}
      {!dashboard.manualSpendNote && (dashboard.manualSpendIncluded ?? 0) > 0 && (
        <p role="note" className="text-xs text-ink/70">Includes manual, unverified spend of {formatMoney(dashboard.manualSpendIncluded ?? 0, program.currency)}.</p>
      )}
      {dashboard.excludedOutcomesNote && (
        <p role="note" className="text-xs text-ink/70" data-testid="excluded-outcomes-note">{dashboard.excludedOutcomesNote}</p>
      )}
      {(dashboard.skippedForCurrency?.count ?? 0) > 0 && (
        <p role="note" className="text-xs text-ink/70">
          {dashboard.skippedForCurrency?.note || `${dashboard.skippedForCurrency?.count} invoices in other currencies are not counted in this ${program.currency} programme.`}
          {" "}({dashboard.skippedForCurrency?.byCurrency.map((c) => `${c.invoiceCount} in ${c.currency}`).join(", ")})
        </p>
      )}
      {dashboard.sampleData && (
        <p role="note" className="text-xs text-ink/70"><Badge variant="warning">SAMPLE DATA</Badge> This programme carries seeded sample spend. It is not counted in the totals.</p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="min-w-0 rounded-[2rem] border border-border/70 bg-surface p-4">
          <p className="text-[10px] font-bold uppercase leading-tight tracking-[0.11em] text-ink/60">{TIER_SPEND_LABEL}</p>
          <p className="mt-2 text-xl font-semibold tracking-tight text-ink tabular-nums sm:text-2xl">
            {insufficient
              ? "Not shown until " + minimumInvoices + " invoices"
              : dashboard.cumulativeSpend == null
                ? "—"
                : dashboard.billedSpendRecords === 0
                  ? "No tier spend recorded"
                  : formatMoney(dashboard.cumulativeSpend, program.currency)}
          </p>
          {insufficient && (
            <p className="text-xs text-ink/60 mt-1">{dashboard.recordedInvoiceCount ?? dashboard.decidedInvoiceCount ?? 0} of {minimumInvoices} invoices recorded</p>
          )}
          {!insufficient && dashboard.cumulativeSpend == null && (
            <p className="text-xs text-ink/60 mt-1">{dashboard.insufficientInvoicesMessage || dashboard.restrictedViewNote || "Not shown: counts are limited to the clients you can see."}</p>
          )}
          {!insufficient && dashboard.cashReceived != null && (
            <p className="text-xs text-ink/60 mt-1">Cash received: {formatMoney(dashboard.cashReceived, program.currency)} (not counted towards tiers)</p>
          )}
          <p className="mt-2 text-xs text-ink/60">{TIER_SPEND_DEFINITION}</p>
        </div>
        <div className="min-w-0 rounded-[2rem] border border-border/70 bg-surface p-4">
          <p className="text-[10px] font-bold uppercase leading-tight tracking-[0.11em] text-ink/60">Current Tier</p>
          <p className="mt-2 text-xl font-semibold tracking-tight text-ink tabular-nums sm:text-2xl">
            {insufficient ? "Not calculated" : withheldTier ? NOT_SHOWN : dashboard.currentTierName || "—"}
          </p>
          <p className="text-xs text-ink/60 mt-1">{withheldTier ? NOT_SHOWN : insufficient ? `Needs ${minimumInvoices} invoices; ${dashboard.decidedInvoiceCount ?? 0} so far` : dashboard.currentDiscountPct == null ? NOT_SHOWN : `${dashboard.currentDiscountPct}% discount`}</p>
        </div>
        <div className="min-w-0 rounded-[2rem] border border-border/70 bg-surface p-4">
          <p className="text-[10px] font-bold uppercase leading-tight tracking-[0.11em] text-ink/60">Next Tier</p>
          <p className="mt-2 text-xl font-semibold tracking-tight text-ink tabular-nums sm:text-2xl">
            {insufficient ? "Not calculated" : withheldTier ? NOT_SHOWN : dashboard.nextTierName || "—"}
          </p>
          <p className="text-xs text-ink/60 mt-1">
            {withheldTier ? NOT_SHOWN : insufficient ? "Not enough invoices yet" : dashboard.nextThreshold
              ? `${formatMoney(dashboard.nextThreshold, program.currency)} at ${dashboard.nextDiscountPct}%`
              : "Max tier reached"}
          </p>
        </div>
        <div className="min-w-0 rounded-[2rem] border border-border/70 bg-surface p-4">
          <p className="text-[10px] font-bold uppercase leading-tight tracking-[0.11em] text-ink/60">Credits Issued</p>
          <p className="mt-2 text-xl font-semibold tracking-tight text-ink tabular-nums sm:text-2xl">
            {formatMoney(dashboard.issuedCreditAmount ?? 0, program.currency)}
          </p>
          <p className="mt-1 text-xs text-ink/55">Posted credits only. Pending tier adjustments are listed below.</p>
        </div>
      </div>

      <div className="bg-surface border border-border/60 rounded-[2rem] p-6">
        <h2 className="text-xs font-bold text-ink/80 uppercase tracking-wider mb-2">Program Details</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-[10px] font-bold uppercase leading-tight tracking-[0.11em] text-ink/60">Period</p>
            <p className="text-ink mt-1">
              {formatDate(program.periodStart)} — {formatDate(program.periodEnd)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase leading-tight tracking-[0.11em] text-ink/60">Client</p>
            <p className="text-ink mt-1">{clientLabel}</p>
          </div>
        </div>
      </div>

      <div className="bg-surface border border-border/60 rounded-[2rem] p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xs font-bold text-ink/80 uppercase tracking-wider">Panel Agreement</h2>
          {!panel && (
            <Button variant="secondary" onClick={() => setIsPanelFormOpen(true)}>
              <HiOutlinePlus className="w-4 h-4" />
              Add Panel Agreement
            </Button>
          )}
        </div>
        {!panel ? (
          <p className="text-sm text-ink/60">
            No panel agreement on this programme yet. Add one to track renewal dates, MFN
            terms, and secondment credits.
          </p>
        ) : (
          <div className="flex flex-col gap-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase leading-tight tracking-[0.11em] text-ink/60">Agreement Period</p>
                <p className="text-sm text-ink mt-1">
                  {formatDate(panel.agreementPeriodStart)} — {formatDate(panel.agreementPeriodEnd)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase leading-tight tracking-[0.11em] text-ink/60">Renewal Date</p>
                <p className="text-sm text-ink mt-1">
                  {panel.renewalDate ? formatDate(panel.renewalDate) : "—"}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase leading-tight tracking-[0.11em] text-ink/60">MFN Status</p>
                <Badge variant={panel.mfnEnabled ? "success" : "neutral"} className="mt-1 gap-1">
                  <HiOutlineShieldCheck className="w-3.5 h-3.5" />
                  {panel.mfnEnabled ? "Enabled" : "Not enabled"}
                </Badge>
              </div>
            </div>

            <div className="bg-field/40 rounded-[2rem] border border-border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <HiOutlineClock className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase leading-tight tracking-[0.11em] text-ink/60">
                    Secondment Credit
                  </p>
                  <p className="text-sm font-semibold text-ink mt-0.5">
                    {panel.secondmentCreditHoursUsed}h used of {panel.secondmentCreditHours}h
                    <span className="text-ink/60 font-normal">
                      {" "}
                      ({(panel.secondmentCreditHours - panel.secondmentCreditHoursUsed).toFixed(1)}h remaining)
                    </span>
                  </p>
                  <div className="mt-2 h-1.5 w-48 rounded-full bg-canvas overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{
                        width: `${Math.min(
                          100,
                          (panel.secondmentCreditHoursUsed / Math.max(1, panel.secondmentCreditHours)) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
              <Button variant="secondary" onClick={() => setIsSecondmentOpen(true)}>
                Record Usage
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="bg-surface border border-border/60 rounded-[2rem] p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
          <h2 className="text-xs font-bold text-ink/80 uppercase tracking-wider">Tier Credits</h2>
          {creditsOwed > 0 && (
            <p className="text-xs text-ink/60">
              <span className="font-semibold text-ink tabular-nums">
                {formatMoney(creditsOwed, program.currency)}
              </span>{" "}
              still to be issued
            </p>
          )}
        </div>
        <p className="text-xs text-ink/60 mb-4 max-w-2xl">
          Each upgrade credits the client the difference between their new rate and their old one,
          across everything they had already spent. Work billed after an upgrade carries the new
          rate on the invoice, so it is not credited here.
        </p>
        {crossings.length === 0 || insufficient ? (
          <p className="text-sm text-ink/60">
            {insufficient ? "Not enough invoices yet, so no tier or credit is calculated." : "No tier has been crossed yet, so no credit is owed."}
          </p>
        ) : (
          <div className="flex flex-col">
            <div className="overflow-x-auto rates-scrollable">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="bg-field/50 text-xs font-bold text-ink/60 border-b border-border">
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Upgrade</th>
                    <th className="px-4 py-3">Spend at Upgrade</th>
                    <th className="px-4 py-3">Credit</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100/60">
                  {pageCrossings.map((crossing) => (
                    <tr key={crossing.eventUid} className="text-ink">
                      <td className="px-4 py-3">{formatDate(crossing.occurredAt)}</td>
                      <td className="px-4 py-3">
                        {crossing.fromTierName ? `${crossing.fromTierName} → ` : ""}
                        <span className="font-semibold">{crossing.toTierName}</span>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-ink/70">
                        {formatMoney(crossing.cumulativeSpendAtChange, program.currency)}
                      </td>
                      <td className="px-4 py-3 tabular-nums font-semibold">
                        {formatMoney(crossing.retroactiveAdjustmentAmount, program.currency)}
                      </td>
                      <td className="px-4 py-3">
                        {crossing.sample ? <Badge variant="warning">SAMPLE DATA (NOT COUNTED)</Badge> : <Badge>{crossing.adjustmentStatus || "—"}</Badge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {crossings.length > ROWS_PAGE_SIZE && (
              <div className="pt-2">
                <Pagination currentPage={crossingsPage} totalPages={crossingsTotalPages} onPageChange={setCrossingsPage} />
              </div>
            )}
          </div>
        )}
      </div>

      <div className="bg-surface border border-border/60 rounded-[2rem] p-6">
        <h2 className="text-xs font-bold text-ink/80 uppercase tracking-wider mb-4">Recent Spend</h2>
        {spendRecords.length === 0 ? (
          <p className="text-sm text-ink/60">No spend records yet.</p>
        ) : (
          <div className="flex flex-col">
            <div className="overflow-x-auto rates-scrollable">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="bg-field/50 text-xs font-bold text-ink/60 border-b border-border">
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Invoice</th>
                    {hasClientColumn && <th className="px-4 py-3">Client</th>}
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Counts as</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100/60">
                  {pageSpendRecords.map((record) => (
                    <tr key={record.uid} className="text-ink">
                      <td className="px-4 py-3">{formatDate(record.spendDate)}</td>
                      <td className="px-4 py-3">{record.invoiceReference || "—"}</td>
                      {hasClientColumn && <td className="px-4 py-3">{record.sourceClientName || "—"}</td>}
                      <td className="px-4 py-3 tabular-nums">{record.amount == null ? <span title={dashboard.restrictedViewNote || dashboard.insufficientInvoicesMessage || "Not shown: counts are limited to the clients you can see."}>—</span> : formatMoney(record.amount, record.currency)}</td>
                      <td className="px-4 py-3">
                        <Badge>{spendBasisLabel(record.basis, record.source)}</Badge>{record.manual && !record.verified && <Badge variant="warning">Manual, unverified</Badge>}{record.label && <span className="ml-2 text-xs text-ink/60">{record.label}</span>}{record.sample && record.basis !== "DEMO" && <Badge variant="warning">Sample</Badge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {spendRecords.length > ROWS_PAGE_SIZE && (
              <div className="pt-2">
                <Pagination currentPage={spendPage} totalPages={spendTotalPages} onPageChange={setSpendPage} />
              </div>
            )}
          </div>
        )}
      </div>

      <AddSpendModal
        isOpen={isAddSpendOpen}
        onClose={() => setIsAddSpendOpen(false)}
        onSave={handleAddSpend}
        defaultCurrency={program.currency}
      />

      <PanelAgreementFormModal
        isOpen={isPanelFormOpen}
        onClose={() => setIsPanelFormOpen(false)}
        onSave={handleCreatePanelAgreement}
      />

      <SecondmentUsageModal
        isOpen={isSecondmentOpen}
        onClose={() => setIsSecondmentOpen(false)}
        onSave={handleRecordSecondmentUsage}
        remainingHours={panel ? panel.secondmentCreditHours - panel.secondmentCreditHoursUsed : 0}
      />
    </div>
  );
}
