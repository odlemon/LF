"use client";

import { hasAnyPermission } from "@/lib/utils/permissions";
import { PermissionGate } from "@/components/shared/PermissionGate";
import { opensReviewView, reviewTarget } from "@/modules/pricing/reviewAccess";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { HiArrowLeft, HiCheck } from "react-icons/hi";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/hooks/useAuth";
import { intakeApi } from "@/lib/api/modules/intake.api";
import { ChatModeBadge } from "@/modules/intake/components/IntakeStatusBadge";
import type { PricingRequest } from "@/modules/intake/types";
import { DecisionModal } from "@/modules/pricing/components/DecisionModal";
import { GenerateEmptyState } from "@/modules/pricing/components/GenerateEmptyState";
import { GenerateProgress } from "@/modules/pricing/components/GenerateProgress";
import { PartnerReviewView } from "@/modules/pricing/components/PartnerReviewView";
import { PricingWorkspaceSkeleton } from "@/modules/pricing/components/PricingWorkspaceSkeleton";
import { ScenarioCard } from "@/modules/pricing/components/ScenarioCard";
import { ScenarioDetail } from "@/modules/pricing/components/ScenarioDetail";
import {
  ScenarioStageRail,
  scenarioStatusMeta,
} from "@/modules/pricing/components/ScenarioStatusBadge";
import { SubmitPartnerModal } from "@/modules/pricing/components/SubmitPartnerModal";
import { SendToClientModal } from "@/modules/negotiation/components/SendToClientModal";
import * as negotiationApi from "@/modules/negotiation/api";
import type { NegotiationListItem } from "@/modules/negotiation/types";
import { usePricingWorkspace } from "@/modules/pricing/hooks/usePricingWorkspace";
import { useScenarioTermsGate } from "@/modules/pricing/hooks/useScenarioTermsGate";
import { isAwaitingDecision } from "@/modules/pricing/types";
import { formatDateTime } from "@/lib/utils/format";

/**
 * The negotiation existing is not the same as it being active - it may have closed. Read the
 * real status instead of assuming "a negotiation exists" means "still in progress" (that read
 * once showed "negotiation in progress" on a negotiation the client had already withdrawn).
 */
function negotiationStageHint(status: string): string {
  switch (status) {
    case "SENT":
    case "NEGOTIATING":
      return "Rates sent to the client, negotiation in progress";
    case "CLIENT_APPROVED":
      return "Client accepted the rates";
    case "CLIENT_REJECTED":
      return "Client rejected the rates";
    case "WITHDRAWN":
      return "Negotiation withdrawn";
    default:
      return "See the negotiation for its current status";
  }
}

function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString()}`;
  }
}

export default function PricingWorkspacePage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const uid = params.uid as string;
  const { user } = useAuth();

  const [request, setRequest] = useState<PricingRequest | null>(null);
  const [requestLoading, setRequestLoading] = useState(true);

  // Same reason as the intake screen: the layout would otherwise title every open matter
  // "Pricing".
  useEffect(() => {
    if (request?.matterTitle) {
      document.title = `${request.matterTitle} | Lysp`;
    }
  }, [request?.matterTitle]);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [decision, setDecision] = useState<"approve" | "reject" | "return" | null>(
    null
  );
  const [negotiations, setNegotiations] = useState<NegotiationListItem[]>([]);

  const workspace = usePricingWorkspace(uid);

  // Lets the "send to client" controls below hide themselves for a scenario that already has
  // one, instead of letting the click through to the backend's "a negotiation already exists
  // for this scenario" error.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await negotiationApi.listNegotiations();
        if (!cancelled) setNegotiations(list);
      } catch {
        /* best-effort — a failed fetch just leaves the send button enabled as before */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [uid]);

  const negotiationForScenario = (scenarioId: string | undefined | null) =>
    scenarioId ? negotiations.find((n) => n.scenarioUid === scenarioId) : undefined;

  const roles = user?.roles || [];
  const canWriteScenario = hasAnyPermission(user?.permissions, ["SCENARIO_UPDATE", "REQUEST_UPDATE"]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await intakeApi.getRequest(uid);
        if (!cancelled) setRequest(r);
      } catch {
        if (!cancelled) setRequest(null);
      } finally {
        if (!cancelled) setRequestLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [uid]);

  // Partner review: open the preferred / requested scenario
  const {
    isLoading: workspaceLoading,
    scenarios,
    selectedUid,
    selectScenario,
  } = workspace;
  // Partners review; so does anyone holding the permission of the stage the scenario waits at (Finance at the
  // Finance stage). Gating on the PARTNER role alone left Finance with an editing workspace and no decision.
  const reviewUidParam = searchParams.get("review");
  const isReviewer = opensReviewView(
    roles,
    user?.permissions || [],
    reviewTarget(scenarios, reviewUidParam),
  );
  useEffect(() => {
    if (!isReviewer || workspaceLoading) return;
    const target = reviewTarget(scenarios, reviewUidParam)?.id;
    if (target && target !== selectedUid) {
      selectScenario(target);
    }
  }, [isReviewer, reviewUidParam, workspaceLoading, scenarios, selectedUid, selectScenario]);

  // What the server would refuse on the preferred scenario, so no button offers it (UAT 1 round 3, D5, D6).
  const gate = useScenarioTermsGate(
    uid,
    workspace.preferredScenario?.id,
    `${workspace.preferredScenario?.status}|${workspace.preferredScenario?.grossFees}`,
  );
  if (requestLoading || workspace.isLoading) {
    return <PricingWorkspaceSkeleton />;
  }

  const clientName = request?.clientName || "Client";
  const matterTitle = request?.matterTitle || "Pricing";

  if (isReviewer) {
    const review =
      workspace.detail ||
      workspace.preferredScenario ||
      workspace.scenarios.find((s) => isAwaitingDecision(s.status)) ||
      null;

    if (!review) {
      return (
        <div className="h-[calc(100vh-64px)] flex flex-col items-center justify-center gap-3 px-6 text-center">
          <p className="text-sm font-semibold text-ink/70">Nothing to review here</p>
          <Button variant="secondary" onClick={() => router.push("/approvals")}>
            Back to approvals
          </Button>
        </div>
      );
    }

    return (
      <>
        <PartnerReviewView
          stageName={review.currentStageName || "Partner"}
          matterTitle={matterTitle}
          clientName={clientName}
          scenario={review}
          deciding={workspace.isDeciding}
          onBack={() => router.push("/approvals")}
          onDecide={async (action, comment) => {
            await workspace.applyDecision(action, review.id, comment);
            // Stay on review when approved so partner can send to client
            if (action !== "approve") {
              router.push("/approvals");
            }
          }}
          onSendToClient={
            review.status === "APPROVED" && !negotiationForScenario(review.id)
              ? () => setSendOpen(true)
              : undefined
          }
          existingNegotiationId={negotiationForScenario(review.id)?.id}
        />
        <SendToClientModal
          open={sendOpen}
          requestUid={uid}
          scenarioUid={review.id}
          scenarioCurrency={review.currency}
          defaultClientProfileUid={request?.clientProfileUid}
          matterTitle={matterTitle}
          clientName={clientName}
          onClose={() => setSendOpen(false)}
          onSent={(n) => {
            setSendOpen(false);
            router.push(`/negotiations/${n.id}`);
          }}
        />
      </>
    );
  }

  const currency = workspace.scenarios[0]?.currency || "USD";
  const lowestFee =
    workspace.scenarios.length > 0
      ? Math.min(...workspace.scenarios.map((s) => Number(s.grossFees) || 0))
      : null;

  const preferred = workspace.preferredScenario;
  // Any configured stage, not just the first one.
  const pendingReview = isAwaitingDecision(preferred?.status);
  const returnedForCorrection =
    preferred?.status === "RETURNED_FOR_CORRECTION";
  const isElevated =
    roles.includes("SUPER_ADMIN") ||
    roles.includes("ADMIN") ||
    (user?.permissions || []).includes("SCENARIO_APPROVE");
  const isAssignee =
    !!preferred?.assignedPartnerEmail &&
    !!user?.email &&
    preferred.assignedPartnerEmail.toLowerCase() === user.email.toLowerCase();
  const canDecide = !!pendingReview && (isElevated || isAssignee);
  const canEditDraft =
    !preferred ||
    preferred.status === "DRAFT" ||
    preferred.status === "RETURNED_FOR_CORRECTION" ||
    preferred.status === "GENERATION_FAILED";
  const canSubmit =
    workspace.preferredExists &&
    !!preferred &&
    (preferred.status === "DRAFT" ||
      preferred.status === "RETURNED_FOR_CORRECTION" ||
      isAwaitingDecision(preferred.status));
  const existingNegotiation = negotiationForScenario(preferred?.id);
  const approvedUid = preferred?.status === "APPROVED" && !existingNegotiation ? preferred.id : null;
  const blockers = gate?.blockers ?? 0;
  const unacknowledged = gate?.unacknowledged ?? 0;
  const approvedBlockers = approvedUid ? blockers : 0;
  // UAT 1 round 7: a blocker fixed on the request (its start date) is not fixed by returning or editing the scenario.
  const startDateOnly = gate?.startDateOnly ?? false;
  const approvedUnacknowledged = approvedUid ? unacknowledged : 0;
  const canSendToClient = !!approvedUid && gate !== null && blockers === 0 && unacknowledged === 0;

  // Names the stage it is actually at. Saying "partner review" while a scenario sits at
  // finance is how the second stage came to look like a dead end in the first place.
  const stageLabel =
    preferred?.status === "PENDING_FINANCE" ? "Pending finance" : "Pending partner review";
  const footerHint = pendingReview
    ? canDecide
      ? `${stageLabel}${
          preferred?.assignedPartnerName
            ? ` · assigned to ${preferred.assignedPartnerName}`
            : ""
        }`
      : `${stageLabel}${
          preferred?.assignedPartnerName
            ? ` by ${preferred.assignedPartnerName}`
            : ""
        }`
    : returnedForCorrection
      ? `Returned for correction${
          preferred?.assignedPartnerName
            ? ` · will go back to ${preferred.assignedPartnerName}`
            : ""
        }`
      : existingNegotiation
        ? negotiationStageHint(existingNegotiation.status)
        : canSendToClient
          ? `${preferred?.currentStageName || "Partner"} approved: send the rate card to the client to start negotiation`
    : preferred
      ? scenarioStatusMeta(preferred.status).hint ||
        scenarioStatusMeta(preferred.status).label
      : workspace.preferredExists
        ? "Preferred draft is set — submit when you’re ready for partner review"
        : "Choose a scenario, set it as preferred, then submit to a partner";

  const stageScenario = preferred || workspace.detail;

  const handleSubmitClick = () => {
    if (returnedForCorrection && preferred?.assignedPartnerUserUid) {
      void workspace.submitPartner();
      return;
    }
    if (returnedForCorrection && preferred?.assignedPartnerEmail) {
      void workspace.submitPartner();
      return;
    }
    setSubmitOpen(true);
  };

  return (
    <div className="h-[calc(100vh-64px)] flex flex-col bg-canvas relative">
      <div
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{
          background:
            "radial-gradient(ellipse 80% 40% at 20% 0%, rgba(10,10,10,0.04), transparent 50%)",
        }}
      />

      <div className="relative flex items-center justify-between px-6 py-3.5 border-b border-border bg-surface shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => router.push(`/pricing-requests/${uid}`)}
            className="p-2 text-ink/60 hover:text-ink hover:bg-hover rounded-lg shrink-0 transition-colors"
            aria-label="Back to intake"
          >
            <HiArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-base font-semibold text-ink truncate tracking-tight">
              {matterTitle}
            </h1>
            <p className="text-xs text-ink/60 truncate mt-0.5">{clientName}</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0 flex-wrap justify-end">
          {request?.chatMode === "SCOPE_CONFIRMED" ? (
            <span className="inline-flex items-center gap-1.5 pr-1 text-xs font-semibold text-ink/70">
              <HiCheck className="h-3.5 w-3.5 text-ink" aria-hidden />
              Scope confirmed
            </span>
          ) : (
            request?.chatMode && <ChatModeBadge chatMode={request.chatMode} />
          )}
          {/* R07: request-to-Ratebook tracker with guideline terms and policy flags. */}
          <Link
            href={`/pricing-requests/${uid}/front-door`}
            className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-border bg-field px-4 text-sm font-semibold leading-none text-ink transition-colors hover:border-ink/20 hover:bg-hover"
          >
            Front door
          </Link>
          {!workspace.isEmpty && !workspace.isGenerating && (
            <PermissionGate permission={["SCENARIO_CREATE", "REQUEST_UPDATE"]}>
              <Button
                variant="secondary"
                onClick={() => void workspace.generate()}
              >
                Regenerate
              </Button>
            </PermissionGate>
          )}
        </div>
      </div>

      {stageScenario && !workspace.isGenerating && !workspace.isEmpty && (
        <div className="relative shrink-0 border-b border-border/70 bg-surface/90">
          <div className="px-6 py-3 space-y-2">
            <ScenarioStageRail status={stageScenario.status} skippedStageNames={stageScenario.skippedStageNames} />
            {isAwaitingDecision(stageScenario.status) &&
              stageScenario.assignedPartnerName && (
                <p className="text-[11px] text-ink/60">
                  With {stageScenario.assignedPartnerName}
                  {stageScenario.submittedAt
                    ? ` · submitted ${formatDateTime(stageScenario.submittedAt)}`
                    : ""}
                </p>
              )}
            {stageScenario.status === "RETURNED_FOR_CORRECTION" &&
              stageScenario.assignedPartnerName && (
                <p className="text-[11px] text-amber-900/70 dark:text-amber-200/70">
                  Address the partner comments below, then resubmit to{" "}
                  {stageScenario.assignedPartnerName} — no need to re-select them.
                </p>
              )}
            {(stageScenario.status === "APPROVED" ||
              stageScenario.status === "REJECTED") &&
              stageScenario.decidedByEmail && (
                <p className="text-[11px] text-ink/60">
                  Decided by {stageScenario.decidedByEmail}
                  {stageScenario.decidedAt
                    ? ` · ${formatDateTime(stageScenario.decidedAt)}`
                    : ""}
                  {stageScenario.decisionComment
                    ? ` — “${stageScenario.decisionComment}”`
                    : ""}
                </p>
              )}
          </div>
          {(approvedBlockers > 0 || approvedUnacknowledged > 0) && preferred && !existingNegotiation && (
            <div className="border-t border-border/60 px-6 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">Next step</p>
                <p className="mt-0.5 text-sm font-semibold text-ink tracking-tight">
                  {approvedBlockers > 0 && startDateOnly
                    ? "The client's terms change later and this matter has no start date. Set the start date on the request before sending."
                    : approvedBlockers > 0
                    ? `This approved scenario now breaks the client's terms (${approvedBlockers === 1 ? "1 flag" : `${approvedBlockers} flags`}). Return it for correction, fix the scenario, and resubmit it for approval.`
                    : `Acknowledge ${approvedUnacknowledged === 1 ? "the flag" : `the ${approvedUnacknowledged} flags`} on this scenario, with a reason, before sending it to ${clientName}.`}
                </p>
              </div>
              {approvedBlockers > 0 && !startDateOnly && (
                <Button
                  variant="secondary"
                  className="shrink-0"
                  loading={workspace.isDeciding}
                  onClick={() => setDecision("return")}
                >
                  Return for correction
                </Button>
              )}
            </div>
          )}
          {(canSendToClient || existingNegotiation) && preferred && (
            <div className="border-t border-border/60 bg-gradient-to-r from-field/40 via-surface to-surface px-6 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">
                  Next step
                </p>
                <p className="mt-0.5 text-sm font-semibold text-ink tracking-tight">
                  {existingNegotiation
                    ? `Rates already sent to ${clientName}`
                    : `Send approved rates to ${clientName}`}
                </p>
              </div>
              {existingNegotiation ? (
                <Link href={`/negotiations/${existingNegotiation.id}`}>
                  <Button variant="cta" className="shrink-0">
                    View negotiation
                  </Button>
                </Link>
              ) : (
                <Button
                  variant="cta"
                  className="shrink-0"
                  onClick={() => setSendOpen(true)}
                >
                  Send to client
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {workspace.isGenerating ? (
        <GenerateProgress
          activeStep={workspace.progressStep}
          statusLabel={workspace.progressLabel}
          toolSteps={workspace.toolSteps}
        />
      ) : workspace.isEmpty ? (
        <GenerateEmptyState
          generating={false}
          onGenerate={() => void workspace.generate()}
          matterTitle={matterTitle}
        />
      ) : (
        <>
          <div className="relative flex-1 flex min-h-0 overflow-hidden">
            <div className="w-full lg:w-[46%] xl:w-[44%] overflow-y-auto rates-scrollable border-r border-border/60 p-5 sm:p-6">
              <div className="mb-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">
                  Compare
                </p>
                <div className="mt-1 flex items-end justify-between gap-3">
                  <h2 className="text-lg font-semibold text-ink tracking-tight">
                    {workspace.scenarios.length} scenarios
                  </h2>
                  {lowestFee != null && (
                    <p className="text-xs text-ink/60 tabular-nums shrink-0 pb-0.5">
                      From {formatMoney(lowestFee, currency)}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-2.5">
                {workspace.scenarios.map((s, i) => (
                  <ScenarioCard
                    key={s.id}
                    scenario={s}
                    index={i}
                    maxFee={Math.max(...workspace.scenarios.map((x) => Number(x.grossFees) || 0))}
                    lowest={workspace.scenarios.length > 1 && lowestFee != null && Number(s.grossFees) === lowestFee}
                    selected={workspace.selectedUid === s.id}
                    onSelect={() => workspace.selectScenario(s.id)}
                  />
                ))}
              </div>
            </div>

            <div className="hidden lg:flex flex-1 min-w-0 bg-surface">
              <div className="w-full min-h-0">
                <ScenarioDetail
                  scenario={workspace.detail}
                  savingWhatIf={workspace.isSavingWhatIf}
                  onWhatIf={workspace.applyWhatIf}
                />
              </div>
            </div>
          </div>

          <div className="relative shrink-0 border-t border-border bg-surface/95 backdrop-blur-sm px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-ink/60 max-w-md">
              {blockers > 0 && startDateOnly && preferred && !existingNegotiation
                ? "The client's terms change later and this matter has no start date. Set the start date on the request to submit, approve or send this scenario."
                : blockers > 0 && preferred && preferred.status !== "APPROVED"
                ? `This scenario breaks the client's terms (${blockers} ${blockers === 1 ? "flag" : "flags"} that must be fixed), so it cannot be submitted or approved until the scenario is corrected.`
                : preferred?.status === "APPROVED" && !existingNegotiation && (approvedBlockers > 0 || approvedUnacknowledged > 0)
                  ? approvedBlockers > 0
                    ? "Approved, but it now breaks the client's terms, so it cannot be sent. Return it for correction."
                    : "Approved. Acknowledge the client-terms flags before sending."
                  : footerHint}
            </p>
            <div className="flex items-center gap-2 flex-wrap justify-end">
              {canDecide && preferred ? (
                <>
                  <Button
                    variant="secondary"
                    loading={workspace.isDeciding}
                    onClick={() => setDecision("return")}
                  >
                    Return
                  </Button>
                  <Button
                    variant="secondary"
                    loading={workspace.isDeciding}
                    onClick={() => setDecision("reject")}
                  >
                    Reject
                  </Button>
                  <Button
                    variant="cta"
                    loading={workspace.isDeciding}
                    disabled={blockers > 0}
                    title={blockers > 0 ? "This scenario breaks the client's terms, so it cannot be approved. Return it for correction." : undefined}
                    onClick={() => setDecision("approve")}
                  >
                    Approve
                  </Button>
                </>
              ) : (
                <>
                  {canEditDraft && (
                    <Button
                      variant="secondary"
                      loading={workspace.isPreferring}
                      disabled={!workspace.selectedUid}
                      onClick={() => void workspace.prefer()}
                    >
                      Set as preferred
                    </Button>
                  )}
                  {canSubmit && canWriteScenario && (
                    <Button
                      variant="cta"
                      loading={workspace.isSubmitting}
                      disabled={!workspace.preferredExists || blockers > 0}
                      title={blockers > 0 ? "Fix the flags that break the client's terms before submitting." : undefined}
                      onClick={handleSubmitClick}
                    >
                      {returnedForCorrection
                        ? preferred?.assignedPartnerName
                          ? `Resubmit to ${preferred.assignedPartnerName}`
                          : "Resubmit to partner"
                        : "Submit to Partner"}
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
        </>
      )}

      <SubmitPartnerModal
        open={submitOpen}
        loading={workspace.isSubmitting}
        onClose={() => setSubmitOpen(false)}
        onSubmit={async (partnerUserUid) => {
          try {
            await workspace.submitPartner(partnerUserUid);
            setSubmitOpen(false);
          } catch {
            /* toast already shown */
          }
        }}
      />

      {preferred && (
        <SendToClientModal
          open={sendOpen}
          requestUid={uid}
          scenarioUid={preferred.id}
          scenarioCurrency={preferred.currency}
          defaultClientProfileUid={request?.clientProfileUid}
          matterTitle={matterTitle}
          clientName={clientName}
          onClose={() => setSendOpen(false)}
          onSent={(n) => {
            setSendOpen(false);
            router.push(`/negotiations/${n.id}`);
          }}
        />
      )}

      <DecisionModal
        open={decision !== null}
        title={
          decision === "approve"
            ? "Approve scenario"
            : decision === "reject"
              ? "Reject scenario"
              : "Return for correction"
        }
        confirmLabel={
          decision === "approve"
            ? "Approve"
            : decision === "reject"
              ? "Reject"
              : "Return"
        }
        loading={workspace.isDeciding}
        requireComment={decision === "reject" || decision === "return"}
        onClose={() => setDecision(null)}
        onConfirm={async (comment) => {
          if (!decision || !preferred) return;
          try {
            await workspace.applyDecision(decision, preferred.id, comment);
            setDecision(null);
          } catch {
            /* toast already shown */
          }
        }}
      />
    </div>
  );
}
