"use client";

import { shortClause } from "@/modules/intake/components/IntakeGuidelineTerms";

import Link from "next/link";
import { useCallback, type ReactNode } from "react";
import { HiCheck, HiLockClosed } from "react-icons/hi";
import { Badge, type BadgeVariant } from "@/components/ui/Badge";
import { ClientAiBadge } from "@/modules/commercial-billing/coverage/RestrictedClients";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  getFrontDoor,
  type FrontDoorFixTarget,
  type FrontDoorGuidelineTerms,
  type FrontDoorNextAction,
  type FrontDoorPolicyFlag,
  type FrontDoorStage,
  type FrontDoorStageStatus,
  type FrontDoorView,
} from "@/lib/api/modules/front-door.api";
import { PersonName } from "@/modules/commercial-billing/PersonName";
import { FrontDoorEngagement } from "./FrontDoorEngagement";
import { NegotiatedRatesCard } from "@/modules/commercial-billing/variance/NegotiatedRatesCard";
import { FLAG_LABELS, SEVERITY_LABELS } from "./policyFlagLabels";
import { FlagAcknowledgementControl, acknowledgementFor } from "./FlagAcknowledgement";
import {
  QueryFeedback,
  eyebrowClassName,
  focusRingClassName,
  helpClassName,
  humanLabel,
  insetClassName,
  labelClassName,
  linkClassName,
  money,
  panelClassName,
  useBillingQuery,
} from "@/modules/commercial-billing/billing-ui";
import { formatDate as fmtDate } from "@/lib/utils/format";

/*
 * R07 pricing front door: one tracker from the request to its Ratebook agreement, with the client's guideline
 * terms and the deterministic out-of-policy flags on its scenarios. All rules live in the backend; this only
 * renders them and links each step and flag to the screen where it is handled.
 */

const STATUS_BADGE: Record<FrontDoorStageStatus, { variant: BadgeVariant; label: string }> = {
  NOT_STARTED: { variant: "neutral", label: "Not started" },
  IN_PROGRESS: { variant: "info", label: "In progress" },
  ACTION_REQUIRED: { variant: "warning", label: "Action needed" },
  COMPLETE: { variant: "success", label: "Done" },
  BLOCKED: { variant: "error", label: "Blocked" },
  RESTRICTED: { variant: "neutral", label: "No access" },
};

const FIX_LABELS: Record<FrontDoorFixTarget, string> = {
  SCENARIO: "Edit scenario",
  REQUEST: "Set start date",
  CLIENT_COVERAGE: "Record PO",
  GUIDELINES: "Review guideline",
  RATEBOOK: "Open Ratebook",
  CLIENT_PACK: "Review budget",
};

function fixLabel(flag: FrontDoorPolicyFlag): string {
  if (flag.code === "APPROVAL_THRESHOLD_EXCEEDED") return "Approval terms";
  return FIX_LABELS[flag.fixTarget];
}

type Href = string | { pathname: string; query: Record<string, string> };

const billing = (query: Record<string, string>): Href => ({ pathname: "/commercial-billing", query });

function actionHref(requestUid: string, action: FrontDoorNextAction): Href | null {
  const target = action.targetUid ?? "";
  switch (action.code) {
    case "CONFIRM_SCOPE":
      return `/pricing-requests/${encodeURIComponent(requestUid)}`;
    case "GENERATE_SCENARIOS":
    case "SUBMIT_FOR_APPROVAL":
    case "AWAIT_APPROVAL":
    case "CORRECT_SCENARIO":
    case "SET_START_DATE":
      return `/pricing-requests/${encodeURIComponent(requestUid)}`;
    case "RESOLVE_POLICY_FLAGS":
    case "START_NEGOTIATION":
      return `/pricing-requests/${encodeURIComponent(requestUid)}/pricing`;
    case "SEND_TO_CLIENT":
    case "CONTINUE_NEGOTIATION":
    case "RECORD_AGREED_RATES":
      return target ? `/negotiations/${encodeURIComponent(target)}` : null;
    case "GENERATE_ENGAGEMENT_PACK":
    case "SEND_ENGAGEMENT_PACK":
    case "AWAIT_ACKNOWLEDGEMENT":
      return target ? `/negotiations/${encodeURIComponent(target)}/engagement-pack` : null;
    case "SEND_TO_RATEBOOK":
      return target ? billing({ view: "ratebook", engagement: target }) : null;
    case "AGREE_RATEBOOK":
    case "ACTIVATE_RATEBOOK":
      return target ? billing({ view: "ratebook", agreement: target }) : null;
    case "START_NEW_REQUEST":
      return "/pricing-requests";
  }
}

function stageHref(requestUid: string, stage: FrontDoorStage): Href | null {
  const { links } = stage;
  switch (stage.code) {
    case "REQUEST":
      return `/pricing-requests/${encodeURIComponent(requestUid)}`;
    case "SCENARIO":
      return links.scenarioUid ? `/pricing-requests/${encodeURIComponent(requestUid)}/pricing` : null;
    case "NEGOTIATION":
    case "AGREED_TEAM_RATES":
      return links.negotiationUid ? `/negotiations/${encodeURIComponent(links.negotiationUid)}` : null;
    case "ENGAGEMENT_PACK":
      return links.engagementPackUid && links.negotiationUid
        ? `/negotiations/${encodeURIComponent(links.negotiationUid)}/engagement-pack`
        : null;
    case "RATEBOOK_AGREEMENT":
      return links.agreementUid ? billing({ view: "ratebook", agreement: links.agreementUid }) : null;
  }
}

function fixHref(requestUid: string, flag: FrontDoorPolicyFlag, clientUid: string): Href {
  switch (flag.fixTarget) {
    case "SCENARIO":
      return `/pricing-requests/${encodeURIComponent(requestUid)}/pricing`;
    case "REQUEST":
      return `/pricing-requests/${encodeURIComponent(requestUid)}`;
    case "CLIENT_COVERAGE":
      return billing({ view: "clients", client: flag.fixTargetUid ?? clientUid });
    case "GUIDELINES":
      return billing({ view: "preflight" });
    case "RATEBOOK":
      return billing({ view: "ratebook" });
    case "CLIENT_PACK":
      return billing({ view: "preflight" });
  }
}

/** Single-line, fixed-height pill control (h-9), matching the shared secondary Button. */
const pillLinkClassName = `inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-border bg-field px-4 text-sm font-semibold leading-none text-ink transition-colors hover:border-ink/20 hover:bg-hover ${focusRingClassName}`;
const primaryPillLinkClassName = `inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-primary px-4 text-sm font-semibold leading-none text-on-primary transition-colors hover:bg-primary-hover ${focusRingClassName}`;

export function PricingFrontDoor({ requestUid }: { requestUid: string }) {
  const load = useCallback((signal: AbortSignal) => getFrontDoor(requestUid, signal), [requestUid]);
  const { data, error, loading, reload } = useBillingQuery(load);

  if (!data) {
    return (
      <section className={panelClassName} aria-busy={loading}>
        <QueryFeedback loading={loading} error={error} reload={reload} />
      </section>
    );
  }

  return (
    <div className="space-y-5">
      {data.clientProfileUid && <div className="flex flex-wrap items-center gap-2"><span className="text-xs font-bold text-ink/60">Client AI use</span><ClientAiBadge clientProfileUid={data.clientProfileUid} /></div>}
      <StageTracker view={data} />
      <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <ClientTermsPanel terms={data.clientTerms ?? []} />
        <PolicyFlags view={data} onChanged={reload} />
        <GuidelineTermsCard terms={data.guidelineTerms} clientUid={data.clientProfileUid} />
      </div>
      {data.clientProfileUid && <NegotiatedRatesCard clientProfileUid={data.clientProfileUid} />}
      {engagementNegotiationUid(data) && (
        <FrontDoorEngagement negotiationUid={engagementNegotiationUid(data)!} onChanged={reload} />
      )}
    </div>
  );
}

/** The negotiation whose engagement pack the letter belongs to, once the viewer may see it and a pack exists. */
function engagementNegotiationUid(view: FrontDoorView): string | null {
  const pack = view.stages.find((stage) => stage.code === "ENGAGEMENT_PACK");
  if (!pack || pack.status === "RESTRICTED") return null;
  return pack.links.engagementPackUid ? pack.links.negotiationUid : null;
}

function StageTracker({ view }: { view: FrontDoorView }) {
  const current = view.stages.find((stage) => stage.code === view.currentStage);
  const nextHref = current?.nextAction ? actionHref(view.pricingRequestUid, current.nextAction) : null;

  return (
    <section className={panelClassName} aria-labelledby="front-door-title">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className={eyebrowClassName}>Front door</p>
          <h2 id="front-door-title" className="mt-1 text-lg font-bold tracking-tight text-ink">
            {view.currentStage ? `Next: ${current?.label}` : "In Ratebook and active"}
          </h2>
          <p className={`${helpClassName} mt-1`}>
            {current ? current.detail : "Every step from request to Ratebook is complete."}
          </p>
        </div>
        {current?.nextAction && nextHref && (
          <Link href={nextHref} className={primaryPillLinkClassName}>
            {current.nextAction.label}
          </Link>
        )}
      </div>

      <ol className="mt-6 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        {view.stages.map((stage, index) => (
          <StageStep
            key={stage.code}
            stage={stage}
            index={index}
            isCurrent={stage.code === view.currentStage}
            requestUid={view.pricingRequestUid}
          />
        ))}
      </ol>

      {view.agreedRates.length > 0 && (
        <div className={`${insetClassName} mt-5`}>
          <p className={labelClassName}>Agreed team and rates</p>
          <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
            {view.agreedRates.map((rate) => (
              <li key={`${rate.grade}-${rate.hourlyRate}`} className="min-w-0 text-sm text-ink">
                <span className="font-semibold">{rate.gradeName || humanLabel(rate.grade)}</span>{" "}
                <span className="tabular-nums text-ink/70">
                  {rate.hourlyRate != null ? (rate.currency ? `${money(rate.hourlyRate, rate.currency)}/h` : `${rate.hourlyRate}/h`) : "No rate"} · {rate.hours}h
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function StageStep({ stage, index, isCurrent, requestUid }: {
  stage: FrontDoorStage;
  index: number;
  isCurrent: boolean;
  requestUid: string;
}) {
  const badge = STATUS_BADGE[stage.status];
  const href = stageHref(requestUid, stage);
  const done = stage.status === "COMPLETE";
  const restricted = stage.status === "RESTRICTED";

  return (
    <li
      aria-current={isCurrent ? "step" : undefined}
      className={`flex min-w-0 flex-col gap-3 rounded-2xl border p-4 ${
        isCurrent ? "border-ink/30 bg-surface shadow-sm" : "border-border bg-field/40"
      }`}
    >
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
            done ? "bg-ink text-on-primary" : isCurrent ? "border-2 border-ink text-ink" : "border border-border text-ink/60"
          }`}
        >
          {done ? <HiCheck className="size-4" /> : restricted ? <HiLockClosed className="size-3.5" /> : index + 1}
        </span>
        <h3 className="min-w-0 text-sm font-semibold leading-5 text-ink">
          {href ? <Link href={href} className={linkClassName}>{stage.label}</Link> : stage.label}
        </h3>
      </div>
      <Badge variant={badge.variant} className="self-start">{badge.label}</Badge>
      <p className="text-xs leading-5 text-ink/70">{stage.detail}</p>
      {stage.personUid && (
        <p className="text-xs text-ink/60">
          <PersonName uid={stage.personUid} />
        </p>
      )}
    </li>
  );
}

export function ClientTermsPanel({ terms }: { terms: NonNullable<FrontDoorView["clientTerms"]> }) {
  if (terms.length === 0) return null;
  return (
    <section className={panelClassName} aria-labelledby="front-door-client-terms">
      <p className={eyebrowClassName}>The client&apos;s guideline</p>
      <h2 id="front-door-client-terms" className="mt-1 text-lg font-bold tracking-tight text-ink">What pricing has to respect</h2>
      <p className={`${helpClassName} mt-1`}>
        Read from the client&apos;s published guideline. Each scenario is checked against these, and the pricing advisor is given the same terms.
      </p>
      <ul className="mt-4 divide-y divide-border border-y border-border">
        {terms.map((term, index) => (
          <li key={`${term.code}-${index}`} className="py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-semibold text-ink">{term.title}</p>
              {term.clause && (
                <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[11px] font-semibold text-ink/70">
                  {shortClause(term.clause)}
                </span>
              )}
            </div>
            <p className="mt-1 text-sm leading-6 text-ink">{term.statement}</p>
            {term.quote && <p className="mt-1 text-xs leading-5 text-ink/60">&ldquo;{term.quote}&rdquo;</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function PolicyFlags({ view, onChanged }: { view: FrontDoorView; onChanged: () => void }) {
  const flags = view.policyFlags;
  const blockers = flags.filter((flag) => flag.severity === "BLOCKER").length;
  const pending = flags.filter(
    (flag) => flag.acknowledgementRequired && !acknowledgementFor(flag, view.flagAcknowledgements),
  ).length;
  const limits = view.clientLimits;

  return (
    <section className={panelClassName} aria-labelledby="front-door-flags">
      <p className={eyebrowClassName}>Before negotiation</p>
      <h2 id="front-door-flags" className="mt-1 text-lg font-bold tracking-tight text-ink">Policy flags</h2>
      <p className={`${helpClassName} mt-1`}>
        Checked against the client&apos;s published guideline, active Ratebook grades, client pack limits and approval terms. No AI is used.
      </p>
      {limits?.recorded && <ClientLimitsRow limits={limits} />}
      {flags.length === 0 ? (
        <div className="mt-4">
          <EmptyState title="No policy flags" description="Scenarios are within the client's recorded terms." />
        </div>
      ) : (
        <>
          <p className="mt-4 text-sm font-semibold text-ink">
            {blockers > 0
              ? `${blockers} ${blockers === 1 ? "breach" : "breaches"} to resolve. Sending these rates to the client is blocked until then.`
              : pending > 0
                ? `Nothing blocking. ${pending} ${pending === 1 ? "flag needs" : "flags need"} acknowledging, with a reason, before the rates are sent.`
                : "Nothing blocking; every flag has been acknowledged"}
          </p>
          <ul className="mt-3 space-y-3">
            {flags.map((flag) => (
              <li key={flag.key} className={insetClassName}>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={flag.severity === "BLOCKER" ? "error" : "warning"} title={SEVERITY_LABELS[flag.severity]}>
                    {FLAG_LABELS[flag.code]}
                  </Badge>
                  <span className="min-w-0 truncate text-xs font-semibold text-ink/60" title={flag.scenarioName}>
                    {flag.scenarioName}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-6 text-ink">{flag.reason}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="min-w-0 text-xs text-ink/60">
                    {flag.sourceReference ? `Source: ${flag.sourceReference}` : ""}
                  </span>
                  <Link href={fixHref(view.pricingRequestUid, flag, view.clientProfileUid)} className={pillLinkClassName}>
                    {fixLabel(flag)}
                  </Link>
                </div>
                <FlagAcknowledgementControl
                  requestUid={view.pricingRequestUid}
                  flag={flag}
                  acknowledgement={acknowledgementFor(flag, view.flagAcknowledgements)}
                  onAcknowledged={onChanged}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

const COVERAGE_BADGE: Record<FrontDoorGuidelineTerms["coverage"], { variant: BadgeVariant; label: string }> = {
  PUBLISHED: { variant: "success", label: "Published" },
  MISSING: { variant: "warning", label: "No guideline" },
  AMBIGUOUS: { variant: "error", label: "Conflicting versions" },
};

function GuidelineTermsCard({ terms, clientUid }: { terms: FrontDoorGuidelineTerms; clientUid: string }) {
  const coverage = COVERAGE_BADGE[terms.coverage];
  const { timekeeperTerms: tk, approvalTerms: approval } = terms;

  return (
    <section className={panelClassName} aria-labelledby="front-door-terms">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={eyebrowClassName}>Applicable terms</p>
          <h2 id="front-door-terms" className="mt-1 text-lg font-bold tracking-tight text-ink">Client guideline</h2>
          <p className={`${helpClassName} mt-1`}>
            {terms.coverage === "PUBLISHED"
              ? `Version ${terms.version}, effective ${fmtDate(terms.effectiveFrom)}${terms.effectiveTo ? ` to ${fmtDate(terms.effectiveTo)}` : ""}.`
              : terms.coverage === "AMBIGUOUS"
                ? `More than one published version applies on ${fmtDate(terms.asOf)}, so caps are not checked.`
                : `No published guideline applies on ${fmtDate(terms.asOf)}, the matter's terms date.`}
            {terms.publishedByUid && (
              <> Published by <PersonName uid={terms.publishedByUid} />.</>
            )}
          </p>
        </div>
        <Badge variant={coverage.variant}>{coverage.label}</Badge>
      </div>

      {terms.missingReason && (
        <p className="mt-3 text-sm text-ink/70">
          Reason: {humanLabel(terms.missingReason.reasonCode)}
          {terms.missingReason.note ? ` (${terms.missingReason.note})` : ""}
        </p>
      )}

      <dl className="mt-5 grid min-w-0 gap-3 sm:grid-cols-2">
        <Term label="Rate caps">
          {terms.rateCaps.length === 0
            ? "None recorded"
            : terms.rateCaps.map((cap) => (
                <span key={cap.ruleUid} className="block">
                  {money(cap.maxHourlyRate, cap.currency)}/h
                  {cap.sourceClause ? <span className="text-ink/60"> · {cap.sourceClause}</span> : null}
                </span>
              ))}
        </Term>
        <Term label="Timekeeper grades">
          {tk.evaluation === "EVALUATED" ? tk.approvedGrades.map(humanLabel).join(", ") : tk.note}
        </Term>
        <Term label="Purchase order">
          {!approval.recorded
            ? "No requirement recorded"
            : !approval.poRequired
              ? "Not required"
              : approval.poNumberOnFile
                ? "Required; on file"
                : "Required; none on file"}
        </Term>
        <Term label="Pre-bill approval">
          {!approval.recorded
            ? "No requirement recorded"
            : !approval.prebillApprovalRequired
              ? "Not required"
              : approval.approvalThresholdAmount != null && approval.approvalThresholdCurrency
                ? `Required from ${money(approval.approvalThresholdAmount, approval.approvalThresholdCurrency)}`
                : "Required on every invoice"}
        </Term>
        {(terms.blockedTaskCodes.length > 0 || terms.matterReferenceRequired || terms.manualReviewRuleCount > 0) && (
          <Term label="Billing rules" wide>
            {[
              terms.blockedTaskCodes.length > 0 ? `Blocked tasks: ${terms.blockedTaskCodes.join(", ")}` : null,
              terms.matterReferenceRequired ? "Matter reference required" : null,
              terms.manualReviewRuleCount > 0
                ? `${terms.manualReviewRuleCount} manual review ${terms.manualReviewRuleCount === 1 ? "rule" : "rules"}`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Term>
        )}
      </dl>

      {terms.coverageGaps.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {terms.coverageGaps.map((gap) => (
            <Badge key={gap.code} variant="warning" title={gap.label}>{gap.label}</Badge>
          ))}
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        <Link href={billing({ view: "clients", client: clientUid })} className={pillLinkClassName}>
          Client coverage
        </Link>
        <Link href={billing({ view: "preflight" })} className={pillLinkClassName}>
          Guidelines
        </Link>
      </div>
    </section>
  );
}

function Term({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`${insetClassName} ${wide ? "sm:col-span-2" : ""}`}>
      <dt className={labelClassName}>{label}</dt>
      <dd className="mt-1.5 text-sm leading-6 text-ink">{children}</dd>
    </div>
  );
}

function ClientLimitsRow({ limits }: { limits: NonNullable<FrontDoorView["clientLimits"]> }) {
  const items: { label: string; value: string }[] = [];
  if (limits.maxTimekeepers != null) items.push({ label: "Staffing", value: `Max ${limits.maxTimekeepers} timekeepers` });
  if (limits.gradesNotAllowed.length > 0) items.push({ label: "Not paid", value: limits.gradesNotAllowed.join(", ") });
  if (limits.budgetAmount != null && limits.budgetCurrency) {
    items.push({ label: "Budget", value: `${limits.budgetCurrency} ${Number(limits.budgetAmount).toLocaleString("en-US")}` });
  }
  if (items.length === 0) return null;
  return (
    <dl className="mt-4 grid grid-cols-1 gap-2 border-y border-border py-3 sm:grid-cols-3">
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">{item.label}</dt>
          <dd className="truncate text-sm font-semibold text-ink" title={item.value}>{item.value}</dd>
        </div>
      ))}
      {limits.sourceReference && <p className="text-xs text-ink/60 sm:col-span-3">Source: {limits.sourceReference}</p>}
    </dl>
  );
}
