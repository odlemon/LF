"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Textarea } from "@/components/ui/Input";
import { decideManualFindingReview, requestManualFindingReview, uploadManualReviewEvidence, withdrawManualFindingReview } from "@/lib/api/modules/preflight.api";
import { CitedPdfReview } from "./CitedPdfReview";
import { FindingExceptionBlock } from "./FindingExceptionBlock";
import { RequestRevisionBadges, RequestRevisionNotes, lifecycleForFinding } from "./RequestRevisionNotes";
import { saveExpenseEvidencePdf, saveGuidelinePdf, saveManualReviewEvidence } from "./preflight-download";
import {
  ActionError, Button, Field, SelectField, StatusBadge, Timeline, TimelineItem, helpClassName, humanLabel, labelClassName,
  linkClassName, money, useBillingAction,
} from "./billing-ui";
import { groupedFindingLineLabel } from "./findingLineLabel";
import { rateMoney } from "./rateMoney";
import type { ExceptionEvent, Finding, FindingException, ManualReviewEvent, ManualReviewEventType, PreflightReviewer, RequestLifecycle } from "./preflight.types";
import { OWNER_ROLE_LABELS, ownerRoleOf } from "./check-catalogue.types";
import { formatDateTime } from "@/lib/utils/format";

type Decision = Extract<ManualReviewEventType, "VERIFIED_COMPLIANT" | "NOT_COMPLIANT">;

function reviewEventTitle(event: ManualReviewEvent) {
  switch (event.type) {
    case "REQUESTED": return `Review requested from ${event.reviewerName}`;
    case "WITHDRAWN": return `Request withdrawn · ${event.recordedByName}`;
    // System events, recorded when a corrected revision was uploaded, as the user who uploaded it.
    case "CARRIED_FORWARD": return `Carried to a corrected revision · upload by ${event.recordedByName}`;
    case "INVALIDATED_BY_REVISION": return `Invalidated by a corrected revision · upload by ${event.recordedByName}`;
    default: return `${humanLabel(event.type)} · ${event.recordedByName}`;
  }
}

const DECISION_OPTIONS = [
  { value: "VERIFIED_COMPLIANT", label: "Verified compliant" },
  { value: "NOT_COMPLIANT", label: "Not compliant" },
];

export function FindingRow({ finding, currency, clientProfileUid, canReadRatebook, canWrite, canReview, checkIsLatest, currentUserUid, reviewers, checkUid, reviewHistory, exception, exceptionEvents = [], requestLifecycle, onDispositionSaved }: {
  finding: Finding;
  currency: string;
  clientProfileUid: string;
  canReadRatebook: boolean;
  canWrite: boolean;
  canReview: boolean;
  checkIsLatest: boolean;
  currentUserUid: string;
  reviewers: PreflightReviewer[];
  checkUid: string;
  reviewHistory: ManualReviewEvent[];
  /** Standing partner exception for this finding's key, when one exists. */
  exception?: FindingException;
  exceptionEvents?: ExceptionEvent[];
  /** R35: every request of every revision of this invoice; filtered here to this finding. */
  requestLifecycle?: RequestLifecycle[];
  onDispositionSaved: () => void;
}) {
  const sourceAction = useBillingAction();
  const [decision, setDecision] = useState<Decision>("VERIFIED_COMPLIANT");
  const [decisionReason, setDecisionReason] = useState("");
  const [correctiveAction, setCorrectiveAction] = useState("");
  const [reviewEvidenceFile, setReviewEvidenceFile] = useState<File | null>(null);
  const [requestReviewerUid, setRequestReviewerUid] = useState("");
  const [requestReason, setRequestReason] = useState("");
  const [showFollowUpRequest, setShowFollowUpRequest] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [withdrawReason, setWithdrawReason] = useState("");
  const citationKind = finding.citationKind ?? null;
  const quoteFound = finding.citationVerified ?? finding.citationStatus === "QUOTE_FOUND_IN_PDF_TEXT";
  const expenseDocumentKind = finding.checkSource?.startsWith("Published phase budget evidence ") ? "phase-schedule" as const : finding.ruleUid?.startsWith("expense-evidence:")
    ? finding.sourceDocumentReference?.startsWith("Published expense approval evidence ") ? "approvals" as const : "policy" as const
    : undefined;
  const sourceQuoteVerified = Boolean(finding.sourceDocumentUid && finding.sourcePageNumber && finding.sourceExcerpt?.trim() && quoteFound);
  const latestReview = reviewHistory.at(-1);
  const awaitingPartner = latestReview?.type === "REQUESTED";
  const assignedToCurrentUser = awaitingPartner && latestReview.reviewerUid === currentUserUid;
  // A partner ruling stands until another ruling replaces it, even if a later request is pending or was withdrawn.
  const currentRuling = reviewHistory.findLast((event) => event.type === "VERIFIED_COMPLIANT" || event.type === "NOT_COMPLIANT");
  const canRequest = canWrite && checkIsLatest && !awaitingPartner && Boolean(finding.findingKey);
  const requestFormOpen = reviewHistory.length === 0 || latestReview?.type === "WITHDRAWN" || showFollowUpRequest;
  const otherReviewers = reviewers.filter((reviewer) => reviewer.uid !== currentUserUid);
  const reviewLifecycle = lifecycleForFinding(requestLifecycle, "MANUAL_REVIEW", finding.ruleUid,
    finding.findingKey, checkUid, checkIsLatest);
  // A corrected revision closed the request on this revision (carried or stale); the lifecycle badges say which.
  const closedByRevision = latestReview?.type === "CARRIED_FORWARD" || latestReview?.type === "INVALIDATED_BY_REVISION";

  function submitReviewRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ruleUid = finding.ruleUid;
    const findingKey = finding.findingKey;
    if (!ruleUid || !findingKey) return;
    void sourceAction.run(async () => {
      await requestManualFindingReview(checkUid, { ruleUid, findingKey, reviewerUid: requestReviewerUid, reason: requestReason.trim() });
      setRequestReason("");
      setShowFollowUpRequest(false);
      onDispositionSaved();
    });
  }

  function submitWithdrawal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!latestReview || latestReview.type !== "REQUESTED") return;
    void sourceAction.run(async () => {
      await withdrawManualFindingReview(checkUid, latestReview.requestUid, withdrawReason.trim());
      setWithdrawReason("");
      setShowWithdraw(false);
      onDispositionSaved();
    });
  }

  function submitReviewDecision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!latestReview || latestReview.type !== "REQUESTED") return;
    void sourceAction.run(async () => {
      let evidenceUid: string | null = null;
      if (decision === "VERIFIED_COMPLIANT") {
        if (!reviewEvidenceFile || !finding.findingKey) return;
        const evidence = await uploadManualReviewEvidence(checkUid, finding.findingKey, reviewEvidenceFile);
        evidenceUid = evidence.uid;
      }
      await decideManualFindingReview(checkUid, latestReview.requestUid, {
        decision, reason: decisionReason.trim(), nextAction: decision === "NOT_COMPLIANT" ? correctiveAction.trim() : null,
        evidenceUid,
      });
      setDecisionReason("");
      setCorrectiveAction("");
      setReviewEvidenceFile(null);
      onDispositionSaved();
    });
  }

  const isMachineCode = (value: string | null | undefined) => !!value && /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$/.test(value.trim());
  const clause = finding.guidelineClause ?? null;
  const citedAgreement = finding.agreementReference ?? null;
  const clauseNumber = clause?.number || (finding.sourceClause && !isMachineCode(finding.sourceClause) ? finding.sourceClause : null);
  const machineCode = isMachineCode(finding.sourceClause) ? finding.sourceClause : null;
  const agreementBase = citedAgreement?.label ?? (finding.agreement ? `Agreement v${finding.agreement.version}` : null);
  const agreementLabel = agreementBase && citationKind === "AGREEMENT_RATE" && finding.agreementClause ? `${agreementBase}, ${finding.agreementClause}` : agreementBase;
  const structuredTerm = citationKind === "STRUCTURED_TERM";
  const clauseText = clause?.label ?? (clauseNumber ? `Clause ${clauseNumber}` : "Clause not identified");
  const pageNumber = clause?.pageNumber ?? finding.sourcePageNumber;

  const facts = [
    finding.actualRate != null && finding.expectedRate != null && <span key="rate">Actual rate {rateMoney(finding.actualRate, currency)} · Expected rate {rateMoney(finding.expectedRate, currency)}</span>,
    finding.exposureAmount != null && finding.exposureAmount > 0 && <span key="exposure" className="tabular-nums">Risk {money(finding.exposureAmount, finding.riskCurrency || currency)}</span>,
    finding.code === "BILLING_INCREMENT_VIOLATION" && finding.exposureAmount == null && <span key="unquantified">Amount not quantified: the source does not say how to round partial increments.</span>,
  ].filter(Boolean);

  return (
    <li className="min-w-0 space-y-3 rounded-2xl border border-border bg-surface p-4 text-sm transition-colors hover:border-ink/20">
      <ActionError message={sourceAction.error} />
      <div className="flex flex-col items-start gap-2 sm:flex-row sm:gap-3">
        <StatusBadge status={finding.severity} className="shrink-0 sm:mt-0.5" />
        <div className="min-w-0 space-y-1 wrap-anywhere">
          <p><strong className="font-bold text-ink">{finding.message}</strong></p>
          <p className="text-xs text-ink/60">{groupedFindingLineLabel(finding.supportingLines, finding.lineNumber, finding.lineReference)} · Owner {OWNER_ROLE_LABELS[ownerRoleOf(finding.owner)]}{finding.checkSource ? ` · Source ${finding.checkSource}` : ""}</p>
          <p className="text-ink/80"><span className="font-semibold text-ink">Next action:</span> {finding.suggestedAction}</p>
        </div>
      </div>
      {facts.length > 0 && <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-border pt-3 text-xs text-ink/75">{facts}</div>}
      {(finding.agreement || citedAgreement || (citationKind !== "AGREEMENT_RATE" && (finding.guideline || clause))) && <dl className="grid gap-3 border-t border-border pt-3 text-xs text-ink/80 sm:grid-cols-2">
        {(finding.agreement || citedAgreement) && <div className="min-w-0 space-y-0.5">
          <dt className={labelClassName}>Agreement</dt>
          <dd>{canReadRatebook && finding.agreement
            ? <Link href={{ pathname: "/commercial-billing", query: { view: "ratebook", agreement: finding.agreement.uid } }} className={linkClassName}>{agreementLabel}</Link>
            : agreementLabel}</dd>
        </div>}
        {citationKind !== "AGREEMENT_RATE" && (finding.guideline || clause) && <div className="min-w-0 space-y-0.5">
          <dt className={labelClassName}>{structuredTerm ? "Client billing terms" : "Guideline clause"}</dt>
          <dd className="space-y-0.5 wrap-anywhere">
            <span className="block">
              {structuredTerm ? `Client billing terms${clauseNumber ? `, cl. ${clauseNumber}` : ""}` : clauseText}
              {!structuredTerm && pageNumber != null ? <> · page {pageNumber}</> : null}
              
            </span>
            {clause?.text && <span className="block text-ink/70">Rule: {clause.text.replace(/^Rule as applied:\s*/i, "")}</span>}
            {machineCode && <span className="block text-[10px] text-ink/45">Rule code {machineCode}</span>}
          </dd>
        </div>}
      </dl>}

      {finding.code === "GUIDELINE_MANUAL_REVIEW_REQUIRED" && <div className="space-y-4 rounded-2xl border border-border bg-field/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className={labelClassName}>Partner review</h4>
          <div className="flex flex-wrap items-center gap-2">
            {currentRuling && <StatusBadge status={currentRuling.type} />}
            <RequestRevisionBadges entries={reviewLifecycle} checkUid={checkUid} />
            {awaitingPartner ? <Badge variant="warning">Pending</Badge> : !currentRuling && !closedByRevision && <Badge>{latestReview?.type === "WITHDRAWN" ? "Withdrawn" : "Not requested"}</Badge>}
          </div>
        </div>

        {awaitingPartner && <div role="status" className="space-y-1">
          <p className="font-semibold text-ink">Partner review requested · assigned to {latestReview.reviewerName}</p>
          <p className="text-xs text-ink/60">Requested by {latestReview.recordedByName} · {formatDateTime(latestReview.recordedAt)}</p>
          <p className="text-ink/80">{latestReview.reason}</p>
        </div>}
        {currentRuling?.type === "VERIFIED_COMPLIANT" && <p role="status" className="font-semibold text-ink">Verified compliant by {currentRuling.recordedByName} · this manual finding is resolved.</p>}
        {currentRuling?.type === "VERIFIED_COMPLIANT" && currentRuling.evidenceFileUid && <button type="button" className={`${linkClassName} w-fit cursor-pointer text-xs`} onClick={() => void sourceAction.run(() => saveManualReviewEvidence(checkUid, currentRuling.evidenceFileUid!, "manual-review-evidence.pdf"))}>Download attached review evidence PDF</button>}
        {currentRuling?.type === "NOT_COMPLIANT" && <div role="status" className="space-y-1">
          <p className="font-semibold text-ink">Not compliant · corrective action remains required. Decision by {currentRuling.recordedByName}.</p>
          <p className="text-ink/80">Owner {humanLabel(finding.owner)} · Next action: {currentRuling.nextAction ?? finding.suggestedAction}</p>
        </div>}

        {assignedToCurrentUser && canReview && checkIsLatest && <form className="space-y-4 border-t border-border pt-4" onSubmit={submitReviewDecision}>
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField label="Partner review decision" value={decision} onChange={(value) => setDecision(value as Decision)} options={DECISION_OPTIONS} />
          </div>
          {decision === "VERIFIED_COMPLIANT" && !sourceQuoteVerified && <p role="note" className={helpClassName}>To verify compliance, the finding needs a source PDF page and an excerpt confirmed against its text. You can still record “Not compliant.”</p>}
          {decision === "VERIFIED_COMPLIANT" && <Field label="Supporting approval or receipt PDF">
            <input type="file" accept="application/pdf,.pdf" required aria-label="Supporting approval or receipt PDF" onChange={(event) => setReviewEvidenceFile(event.currentTarget.files?.[0] ?? null)} />
            <span className="block pt-1 text-xs text-ink/60">Attach the document that supports this decision. The file is stored against this finding and invoice revision.</span>
          </Field>}
          {decision === "NOT_COMPLIANT" && <Field label="Corrective action / next step">
            <Textarea rows={2} minLength={10} maxLength={2000} required value={correctiveAction} onChange={(event) => setCorrectiveAction(event.target.value)} placeholder="State what the billing team must do before resubmission." />
          </Field>}
          <Field label="Reason for this decision">
            <Textarea rows={3} minLength={10} maxLength={2000} required value={decisionReason} onChange={(event) => setDecisionReason(event.target.value)} placeholder="Record what you reviewed and why you reached this decision." />
          </Field>
          <Button type="submit" disabled={sourceAction.busy || decisionReason.trim().length < 10 || (decision === "VERIFIED_COMPLIANT" && (!sourceQuoteVerified || !reviewEvidenceFile || !finding.findingKey)) || (decision === "NOT_COMPLIANT" && correctiveAction.trim().length < 10)}>
            {sourceAction.busy ? "Saving partner decision…" : "Record partner decision"}
          </Button>
        </form>}
        {awaitingPartner && !assignedToCurrentUser && <p className={helpClassName}>Awaiting the assigned partner. Only that reviewer can decide this request.</p>}
        {awaitingPartner && canWrite && checkIsLatest && (showWithdraw ? <form className="space-y-4 border-t border-border pt-4" onSubmit={submitWithdrawal}>
          <Field label="Reason for withdrawing">
            <Textarea rows={2} minLength={10} maxLength={2000} required value={withdrawReason} onChange={(event) => setWithdrawReason(event.target.value)} placeholder="Explain why this review request is no longer needed." />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="secondary" disabled={sourceAction.busy || withdrawReason.trim().length < 10}>{sourceAction.busy ? "Withdrawing request…" : "Confirm withdrawal"}</Button>
            <Button variant="secondary" disabled={sourceAction.busy} onClick={() => { setShowWithdraw(false); setWithdrawReason(""); }}>Cancel</Button>
          </div>
        </form> : <button type="button" className={`${linkClassName} w-fit cursor-pointer text-xs text-ink/70`} onClick={() => setShowWithdraw(true)}>Withdraw request</button>)}

        {canRequest && requestFormOpen && <form className="space-y-4 border-t border-border pt-4" onSubmit={submitReviewRequest}>
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label="Assign partner reviewer"
              value={requestReviewerUid}
              onChange={setRequestReviewerUid}
              placeholder="Choose an authorized reviewer"
              options={otherReviewers.map((reviewer) => ({ value: reviewer.uid, label: reviewer.displayName }))}
            />
          </div>
          {otherReviewers.length === 0 && <p role="note" className={helpClassName}>No other authorized partner reviewer is available. Ask a firm administrator to assign PREFLIGHT_REVIEW.</p>}
          <Field label="Context for the partner">
            <Textarea rows={3} minLength={10} maxLength={2000} required value={requestReason} onChange={(event) => setRequestReason(event.target.value)} placeholder="Tell the partner what to verify against the guideline and invoice." />
          </Field>
          <Button type="submit" variant="secondary" disabled={sourceAction.busy || !requestReviewerUid || requestReason.trim().length < 10}>
            {sourceAction.busy ? "Sending review request…" : "Send for partner review"}
          </Button>
        </form>}
        {canRequest && !requestFormOpen && <Button variant="secondary" onClick={() => setShowFollowUpRequest(true)}>Request a new review</Button>}
        {!checkIsLatest && <p className={helpClassName}>Manual review is limited to the latest invoice revision.</p>}
        <RequestRevisionNotes entries={reviewLifecycle} checkUid={checkUid} canWrite={canWrite} onSaved={onDispositionSaved} />

        {reviewHistory.length > 0 && <div className="space-y-3 border-t border-border pt-4">
          <h5 className={labelClassName}>Review history</h5>
          <Timeline ariaLabel="Manual review history">
            {reviewHistory.map((event) => <TimelineItem
              key={event.uid}
              title={<>{reviewEventTitle(event)} · {formatDateTime(event.recordedAt)}</>}
            >
              <p>{event.reason}</p>
              {event.nextAction && <p>Next action: {event.nextAction}</p>}
            </TimelineItem>)}
          </Timeline>
        </div>}
      </div>}

      {finding.exceptionEligible && finding.findingKey && finding.code !== "GUIDELINE_MANUAL_REVIEW_REQUIRED" && <FindingExceptionBlock
        findingKey={finding.findingKey}
        exception={exception}
        events={exceptionEvents}
        currency={currency}
        canWrite={canWrite}
        canReview={canReview}
        checkIsLatest={checkIsLatest}
        currentUserUid={currentUserUid}
        reviewers={reviewers}
        checkUid={checkUid}
        requestLifecycle={lifecycleForFinding(requestLifecycle, "EXCEPTION", finding.findingKey,
          finding.findingKey, checkUid, checkIsLatest)}
        onSaved={onDispositionSaved}
      />}

      {finding.sourceDocumentReference && citationKind !== "AGREEMENT_RATE" && (!structuredTerm || finding.sourceDocumentUid) && <div className="space-y-3 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs text-ink/75">Source {finding.sourceDocumentReference}{finding.sourcePageNumber != null ? ` · PDF viewer page ${finding.sourcePageNumber}` : ""}{clauseNumber && !finding.guideline && !clause ? ` · cl. ${clauseNumber}` : ""}{machineCode && !finding.guideline ? <span className="text-[10px] text-ink/45"> · rule code {machineCode}</span> : null}</p>
          {!structuredTerm && finding.citationStatus && (quoteFound || !!finding.sourceExcerpt?.trim()) && <Badge variant={quoteFound ? "success" : "warning"}>{quoteFound ? "Quote found in PDF text" : "Quote not found in PDF text"}</Badge>}
        </div>
        {finding.sourceDocumentUid && <CitedPdfReview
          sourceDocumentUid={finding.sourceDocumentUid}
          clientProfileUid={clientProfileUid}
          fileName={finding.sourceDocumentReference}
          pageNumber={finding.sourcePageNumber}
          excerpt={finding.sourceExcerpt}
          expenseDocumentKind={expenseDocumentKind}
        />}
        {finding.sourceDocumentUid && <Button variant="secondary" disabled={sourceAction.busy} onClick={() => void sourceAction.run(async () => {
          if (expenseDocumentKind) await saveExpenseEvidencePdf(finding.sourceDocumentUid!, expenseDocumentKind);
          else await saveGuidelinePdf(finding.sourceDocumentUid!, clientProfileUid, finding.sourceDocumentReference || "guideline.pdf");
        })}>Download cited PDF</Button>}
      </div>}
      {finding.supportingCitation && <div className="space-y-2 border-t border-border pt-3">
        <p className="text-xs font-semibold text-ink/75">Transaction evidence · {finding.supportingCitation.documentReference} · PDF viewer page {finding.supportingCitation.page}</p>
        <CitedPdfReview sourceDocumentUid={finding.supportingCitation.documentUid} clientProfileUid={clientProfileUid}
          fileName={finding.supportingCitation.documentReference} pageNumber={finding.supportingCitation.page}
          excerpt={finding.supportingCitation.quote} expenseDocumentKind={finding.supportingCitation.documentKind === "approvals" ? "approvals" : undefined} />
      </div>}
    </li>
  );
}
