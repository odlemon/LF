"use client";

import Link from "next/link";
import { useCallback } from "react";
import type { ReactNode } from "react";
import { getClientCoverage } from "@/lib/api/modules/client-coverage.api";
import { today } from "./ClientCoverageForms";
import { ClientGapBadges, MISSING_REASON_LABELS, approvalRequirementText, guidelineRequestLabel } from "./ClientTermsSection";
import { QueryFeedback, helpClassName, humanLabel, labelClassName, linkClassName, useBillingQuery } from "./billing-ui";
import type { ClientCoverageDetail } from "./client-coverage.types";
import { formatDate as fmtDate } from "@/lib/utils/format";

export function clientCoverageHref(clientProfileUid: string) {
  return { pathname: "/commercial-billing", query: { view: "clients", client: clientProfileUid } };
}

function ebillingText(record: ClientCoverageDetail) {
  if (record.billingCoverage.length === 0) return "Unknown · no verified record";
  return record.billingCoverage.map((item) => {
    const pending = item.status === "NOT_REQUIRED" && !item.confirmedBy;
    return `${item.platform || "Any platform"} · ${pending ? "Not required · awaiting second user" : humanLabel(item.status)}`;
  }).join(" / ");
}

function guidelineText(record: ClientCoverageDetail) {
  if (record.guidelineCoverageStatus === "PUBLISHED") return "Published";
  // "Requested" comes from a tracked request (Preflight > Guideline requests), so this strip and the tracker agree.
  if (record.latestGuidelineRequest?.open) return `${humanLabel(record.guidelineCoverageStatus)} · request tracked`;
  const code = record.missingTermReason?.reasonCode;
  const reason = code === "REQUESTED_AWAITING_CLIENT" ? "recorded as requested, no request tracked"
    : code ? MISSING_REASON_LABELS[code] : "no reason recorded";
  return `${humanLabel(record.guidelineCoverageStatus)} · ${reason}`;
}

/** Read-only R04 summary of the agreement client's coverage today, shown in the Ratebook agreement view. */
export function ClientCoverageStrip({ clientProfileUid }: { clientProfileUid: string }) {
  const asOf = today();
  const load = useCallback((signal: AbortSignal) => getClientCoverage(clientProfileUid, asOf, signal), [clientProfileUid, asOf]);
  const coverage = useBillingQuery(load);
  const href = clientCoverageHref(clientProfileUid);
  const record = coverage.data;

  return <section aria-label="Client coverage" className="min-w-0 rounded-2xl border border-border bg-field/40 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className={labelClassName}>Client coverage · today</h3>
      <Link href={href} className={`text-xs ${linkClassName}`}>Open in Clients &amp; coverage</Link>
    </div>
    {!record ? <div className="mt-3"><QueryFeedback {...coverage} /></div> : <>
      <dl className="mt-3 grid min-w-0 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
        <StripItem label="E-billing">{ebillingText(record)}</StripItem>
        <StripItem label="Guidelines">
          {guidelineText(record)}
          {record.guidelineCoverageStatus !== "PUBLISHED" && record.latestGuidelineRequest && <span className="mt-0.5 block text-xs text-ink/55">Request: {guidelineRequestLabel(record.latestGuidelineRequest.status)}{record.latestGuidelineRequest.dueOn ? ` · due ${fmtDate(record.latestGuidelineRequest.dueOn)}` : ""}</span>}
        </StripItem>
        <StripItem label="Approval requirements">
          {approvalRequirementText(record.approvalRequirement)}
          {record.approvalRequirement?.approverContact && <span className="mt-0.5 block text-xs text-ink/55">Approver: {record.approvalRequirement.approverContact}</span>}
        </StripItem>
      </dl>
      <div className="mt-3 border-t border-border pt-3">
        <ClientGapBadges gaps={record.coverageGaps} href={`/commercial-billing?view=clients&client=${encodeURIComponent(clientProfileUid)}`} />
        {record.coverageGaps.length > 0 && <p className={`mt-2 ${helpClassName}`}>Gaps describe the client record, not a breach. Missing guidelines, unknown e-billing coverage and PO or pre-bill approval requirements also surface as coverage gaps in Preflight.</p>}
      </div>
    </>}
  </section>;
}

function StripItem({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0"><dt className={labelClassName}>{label}</dt><dd className="mt-1 wrap-anywhere font-semibold text-ink">{children}</dd></div>;
}
