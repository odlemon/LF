import { apiClient } from "@/lib/api/client";

/** R07 pricing front door: request -> scenario -> negotiation -> agreed rates -> engagement pack -> Ratebook. */

export type FrontDoorStageCode =
  | "REQUEST"
  | "SCENARIO"
  | "NEGOTIATION"
  | "AGREED_TEAM_RATES"
  | "ENGAGEMENT_PACK"
  | "RATEBOOK_AGREEMENT";

export type FrontDoorStageStatus =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "ACTION_REQUIRED"
  | "COMPLETE"
  | "BLOCKED"
  | "RESTRICTED";

export type FrontDoorActionCode =
  | "CONFIRM_SCOPE"
  | "GENERATE_SCENARIOS"
  | "SUBMIT_FOR_APPROVAL"
  | "AWAIT_APPROVAL"
  | "CORRECT_SCENARIO"
  | "RESOLVE_POLICY_FLAGS"
  | "SET_START_DATE"
  | "START_NEGOTIATION"
  | "SEND_TO_CLIENT"
  | "CONTINUE_NEGOTIATION"
  | "RECORD_AGREED_RATES"
  | "GENERATE_ENGAGEMENT_PACK"
  | "SEND_ENGAGEMENT_PACK"
  | "AWAIT_ACKNOWLEDGEMENT"
  | "SEND_TO_RATEBOOK"
  | "AGREE_RATEBOOK"
  | "ACTIVATE_RATEBOOK"
  | "START_NEW_REQUEST";

export type FrontDoorFlagCode =
  | "RATE_ABOVE_GUIDELINE_CAP"
  | "RATE_CAP_CURRENCY_UNMATCHED"
  | "RATE_CAP_LEVEL_UNMATCHED"
  | "UNAPPROVED_GRADE"
  | "PO_REQUIRED_MISSING"
  | "GRADE_NOT_ALLOWED"
  | "STAFFING_LIMIT_EXCEEDED"
  | "APPROVAL_THRESHOLD_EXCEEDED"
  | "BUDGET_EXCEEDED"
  /** The guideline asks for a written budget above a fee level and this scenario is above it. */
  | "WRITTEN_BUDGET_REQUIRED"
  /** The guideline asks for the client's prior approval above a fee level and this scenario is above it. */
  | "PRIOR_APPROVAL_REQUIRED"
  /** Lysp lowered a rate to the client's cap when it built the scenario. Shown, never silent (A-18). */
  | "RATE_LOWERED_TO_CAP"
  /** Lysp moved work from a grade the client does not allow to an allowed grade. */
  | "GRADE_SUBSTITUTED"
  /** The client limits staffing but the scenario records no team; cleared by entering the team. */
  | "TEAM_NOT_RECORDED"
  /** A budget or approval threshold is in another currency; the fee was not checked against it (never converted). */
  | "LIMIT_CURRENCY_UNMATCHED"
  /** A grade has no rate on the firm's card; Lysp used a same-level card rate or a default. */
  | "RATE_NOT_ON_CARD"
  /** A line has hours at a rate of zero. */
  | "LINE_NOT_CHARGED"
  /** A rate typed above the firm's own card rate for the grade. */
  | "RATE_ABOVE_CARD"
  /** A grade with no rate on the firm's card was given a rate by hand. */
  | "RATE_OFF_CARD"
  /** The firm's rate card expires before the matter's terms date. */
  | "RATE_CARD_EXPIRES"
  /** A later guideline version is published; with no start date the scenario is blocked. */
  | "TERMS_CHANGE_AHEAD";

/** REQUEST: fixed on the request itself (its start date), not by editing the scenario. */
export type FrontDoorFixTarget = "SCENARIO" | "REQUEST" | "CLIENT_COVERAGE" | "GUIDELINES" | "RATEBOOK" | "CLIENT_PACK";

export interface FrontDoorLinks {
  requestUid: string | null;
  scenarioUid: string | null;
  negotiationUid: string | null;
  engagementPackUid: string | null;
  agreementUid: string | null;
  clientProfileUid: string | null;
}

export interface FrontDoorNextAction {
  code: FrontDoorActionCode;
  label: string;
  targetUid: string | null;
}

export interface FrontDoorStage {
  code: FrontDoorStageCode;
  label: string;
  status: FrontDoorStageStatus;
  detail: string;
  links: FrontDoorLinks;
  nextAction: FrontDoorNextAction | null;
  personUid: string | null;
}

export interface FrontDoorRateCap {
  ruleUid: string;
  maxHourlyRate: number;
  currency: string;
  sourceReference: string | null;
  sourceClause: string | null;
}

export interface FrontDoorGuidelineTerms {
  asOf: string;
  coverage: "PUBLISHED" | "MISSING" | "AMBIGUOUS";
  guidelineUid: string | null;
  version: number | null;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  publishedByUid: string | null;
  rateCaps: FrontDoorRateCap[];
  blockedTaskCodes: string[];
  matterReferenceRequired: boolean;
  manualReviewRuleCount: number;
  timekeeperTerms: {
    evaluation: "EVALUATED" | "NOT_APPLICABLE" | "NOT_EVALUATED";
    currency: string | null;
    approvedGrades: string[];
    sourceAgreementUids: string[];
    note: string | null;
  };
  approvalTerms: {
    recorded: boolean;
    poRequired: boolean;
    poNumberOnFile: boolean;
    prebillApprovalRequired: boolean;
    approvalThresholdAmount: number | null;
    approvalThresholdCurrency: string | null;
    effectiveFrom: string | null;
    sourceReference: string | null;
  };
  missingReason: { reasonCode: string; note: string | null } | null;
  coverageGaps: { code: string; label: string }[];
}

export interface FrontDoorPolicyFlag {
  code: FrontDoorFlagCode;
  /** BLOCKER stops the send; WARNING: sendable, but the client must approve before work proceeds. */
  severity: "BLOCKER" | "WARNING" | "REVIEW";
  scenarioUid: string;
  scenarioName: string;
  grade: string | null;
  rate: number | null;
  limit: number | null;
  currency: string | null;
  reason: string;
  sourceReference: string | null;
  fixTarget: FrontDoorFixTarget;
  fixTargetUid: string | null;
  /** Stable identity of the flag and the figures it rests on; acknowledgements are matched on it. */
  key: string;
  /** Non-blocking flags must be acknowledged, with a reason, before the scenario is sent (PTP-1.7, 1.8). */
  acknowledgementRequired: boolean;
}

export interface FrontDoorFlagAcknowledgement {
  uid: string;
  pricingRequestUid: string;
  scenarioUid: string;
  flagKey: string;
  flagCode: FrontDoorFlagCode;
  /** ADJUSTED: recorded by Lysp when the user's own edit to the scenario cleared the flag. */
  /** REVERSED: recorded by Lysp when the user's edit undid one of Lysp's automatic changes. */
  decision: "ACCEPTED_ADJUSTMENT" | "PROCEEDED" | "ADJUSTED" | "REVERSED";
  reason: string;
  acknowledgedBy: string;
  acknowledgedAt: string;
}

export interface FrontDoorAgreedRate {
  grade: string;
  gradeName: string | null;
  hourlyRate: number | null;
  /** The followed scenario's currency; never converted. */
  currency: string | null;
  hours: number;
}

export interface FrontDoorView {
  pricingRequestUid: string;
  title: string;
  clientProfileUid: string;
  clientName: string | null;
  requestStatus: string | null;
  currentStage: FrontDoorStageCode | null;
  stages: FrontDoorStage[];
  guidelineTerms: FrontDoorGuidelineTerms;
  policyFlags: FrontDoorPolicyFlag[];
  agreedRates: FrontDoorAgreedRate[];
  /** Staffing and budget limits from the client's latest client pack. */
  clientLimits?: FrontDoorClientLimits;
  /** Latest acknowledgement per flag key on this request. */
  flagAcknowledgements?: FrontDoorFlagAcknowledgement[];
  /** What the client's published guideline requires of pricing, each with its clause and the sentence it comes from. */
  clientTerms?: FrontDoorClientTerm[];
}

export interface FrontDoorClientTerm {
  code: string;
  title: string;
  statement: string;
  clause: string | null;
  quote: string | null;
}

export interface FrontDoorClientLimits {
  recorded: boolean;
  packVersion: number | null;
  maxTimekeepers: number | null;
  gradesNotAllowed: string[];
  budgetAmount: number | null;
  budgetCurrency: string | null;
  sourceReference: string | null;
}

export async function getClientGuidelineTerms(
  clientProfileUid: string,
  signal?: AbortSignal,
  asOf?: string | null,
): Promise<FrontDoorClientTerm[]> {
  const { data } = await apiClient.get<FrontDoorClientTerm[]>("/api/v1/pricing-requests/client-guideline-terms", {
    params: asOf ? { clientProfileUid, asOf } : { clientProfileUid },
    signal,
  });
  return data;
}

export async function getFrontDoor(pricingRequestUid: string, signal?: AbortSignal): Promise<FrontDoorView> {
  const { data } = await apiClient.get<FrontDoorView>(
    `/api/v1/pricing-requests/${encodeURIComponent(pricingRequestUid)}/front-door`,
    { signal },
  );
  return data;
}

export async function acknowledgeFrontDoorFlag(
  pricingRequestUid: string,
  body: { scenarioUid: string; flagKey: string; reason: string },
): Promise<FrontDoorFlagAcknowledgement> {
  const { data } = await apiClient.post<FrontDoorFlagAcknowledgement>(
    `/api/v1/pricing-requests/${encodeURIComponent(pricingRequestUid)}/front-door/flag-acknowledgements`,
    body,
  );
  return data;
}

/** PTP-1.11: what the client's past bills actually realised, measured from the outcome ledger. */
export interface MeasuredCurrencyRealisation {
  currency: string;
  invoices: number;
  reconciledInvoices: number;
  billed: number;
  reconciledBilled: number;
  paidNet: number | null;
  /** Paid / billed over reconciled invoices, 0..1; null below the minimum sample. */
  realisation: number | null;
  reductions: number;
  firstPassAcceptancePct: number | null;
  medianDaysToCash: number | null;
}

export interface MeasuredRealisation {
  clientProfileUid: string | null;
  from: string;
  to: string;
  byCurrency: MeasuredCurrencyRealisation[];
  basis: string;
}

export async function getMeasuredRealisation(pricingRequestUid: string, signal?: AbortSignal): Promise<MeasuredRealisation> {
  const { data } = await apiClient.get<MeasuredRealisation>(
    `/api/v1/pricing-requests/${encodeURIComponent(pricingRequestUid)}/measured-realisation`,
    { signal },
  );
  return data;
}
