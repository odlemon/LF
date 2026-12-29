export type NegotiationStatus =
  | "DRAFT"
  | "SENT"
  | "NEGOTIATING"
  | "CLIENT_APPROVED"
  | "CLIENT_REJECTED"
  | "WITHDRAWN";

export type NegotiationParty = "FIRM" | "CLIENT";

export type NegotiationRoundAction =
  | "OPENING_OFFER"
  | "COUNTER"
  | "ACCEPT"
  | "REJECT"
  | "WITHDRAW";

export interface NegotiationRateLine {
  id: string;
  phaseName?: string | null;
  feeEarnerLevelUid?: string | null;
  feeEarnerLevelCode?: string | null;
  feeEarnerLevelName?: string | null;
  description?: string | null;
  hours?: number | null;
  hourlyRate?: number | null;
  amount?: number | null;
  sortOrder?: number;
}

export interface NegotiationRound {
  id: string;
  roundNumber: number;
  party: NegotiationParty | string;
  action: NegotiationRoundAction | string;
  comment?: string | null;
  currency?: string | null;
  grossFees?: number | null;
  /** Null for roles that cannot see cost and margin (and always for the client portal). */
  estimatedCost?: number | null;
  /** Null for roles that cannot see cost and margin (and always for the client portal). */
  marginPct?: number | null;
  discountPct?: number | null;
  createdByEmail?: string | null;
  createdAt?: string | null;
  lines: NegotiationRateLine[];
}

export interface NegotiationListItem {
  id: string;
  scenarioUid?: string | null;
  matterTitle?: string | null;
  clientName?: string | null;
  status: NegotiationStatus | string;
  currency?: string | null;
  latestGrossFees?: number | null;
  clientProfileUid?: string | null;
  ratesRouted?: boolean;
  pricingRequestUrl?: string | null;
  currentRound?: number | null;
  sentAt?: string | null;
  updatedAt?: string | null;
  responseDeadline?: string | null;
}

export interface NegotiationDetail {
  id: string;
  /** Firm view only: the portal negotiation does not carry it. */
  firmUid?: string | null;
  pricingRequestUid?: string | null;
  scenarioUid?: string | null;
  clientProfileUid?: string | null;
  ratesRouted?: boolean;
  pricingRequestUrl?: string | null;
  matterTitle?: string | null;
  clientName?: string | null;
  currency?: string | null;
  coverMessage?: string | null;
  scopeSummary?: string | null;
  responseDeadline?: string | null;
  /** True once the response deadline has passed: the client can only reject until the firm extends it. */
  responseDeadlinePassed?: boolean;
  currentRound?: number | null;
  status: NegotiationStatus | string;
  sentAt?: string | null;
  closedAt?: string | null;
  sentByEmail?: string | null;
  portalUserEmail?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  latestGrossFees?: number | null;
  /** Null for roles that cannot see cost and margin (and always for the client portal). */
  latestMarginPct?: number | null;
  latestDiscountPct?: number | null;
  rounds: NegotiationRound[];
}

export interface NegotiationLineCommand {
  feeEarnerLevelUid?: string | null;
  feeEarnerLevelCode?: string | null;
  feeEarnerLevelName?: string | null;
  phaseName?: string | null;
  description?: string | null;
  hours?: number | null;
  hourlyRate?: number | null;
}

export interface NegotiationActionCommand {
  comment?: string | null;
  discountPct?: number | null;
  lines?: NegotiationLineCommand[];
  /** Firm counter only: ISO date-time that extends the client's response deadline. */
  responseDeadline?: string | null;
}

/** What the client portal receives: the firm's internal identifiers are left out. */
export type PortalNegotiationDetail = Omit<NegotiationDetail, "firmUid">;

export interface SendToClientCommand {
  clientProfileUid?: string | null;
  portalUserEmail?: string | null;
  coverMessage?: string | null;
  responseDeadline?: string | null;
  portalUserPassword?: string | null;
  portalUserName?: string | null;
  quoteCurrencyConfirmed?: boolean;
}

export interface NegotiationAiSuggest {
  brief?: string | null;
  recommendation?: string | null;
  clearsGuardrail?: boolean;
  projectedMarginPct?: number | null;
  projectedGrossFees?: number | null;
  walkAwayGrossFees?: number | null;
  suggestedLines?: NegotiationLineCommand[];
  risks?: string[];
  learningPrompt?: string | null;
}

export interface RateLevelDraft {
  key: string;
  feeEarnerLevelUid?: string | null;
  feeEarnerLevelCode?: string | null;
  feeEarnerLevelName: string;
  hourlyRate: number;
  hours: number;
}

export type EngagementPackStatus = "DRAFT" | "SENT" | "ACKNOWLEDGED";

export interface EngagementPackLine {
  feeEarnerLevelCode?: string | null;
  feeEarnerLevelName?: string | null;
  description?: string | null;
  phaseName?: string | null;
  hours?: number | null;
  /** The rate-card rate quoted on the line. */
  hourlyRate?: number | null;
  /** Hours at the rate-card rate. */
  amount?: number | null;
  /** The rate the client agreed to pay: the card rate less the pack's discount. */
  agreedRate?: number | null;
}

export interface EngagementPackTeamMember {
  feeEarnerLevelCode: string;
  feeEarnerLevelName?: string | null;
  hourlyRate: number;
  timekeeperId?: string | null;
  timekeeperName?: string | null;
}

export interface EngagementPack {
  id: string;
  /** Firm view only; see PortalEngagementPack. */
  firmUid?: string | null;
  negotiationUid: string;
  clientProfileUid?: string | null;
  status: EngagementPackStatus | string;
  matterTitle?: string | null;
  clientName?: string | null;
  firmName?: string | null;
  firmAddress?: string | null;
  governingLaw?: string | null;
  termsReviewedAt?: string | null;
  termsReviewedByEmail?: string | null;
  scopeSummary?: string | null;
  currency?: string | null;
  agreedGrossFees?: number | null;
  /** Percent off the rate card agreed in negotiation; null or 0 when the card was agreed as it is. */
  discountPct?: number | null;
  letterBodyHtml?: string | null;
  coverNote?: string | null;
  rateSchedule?: EngagementPackLine[];
  /** Approved team: agreed grade lines, optionally named by timekeeper ID. */
  approvedTeam?: EngagementPackTeamMember[];
  generatedAt?: string | null;
  generatedByEmail?: string | null;
  sentAt?: string | null;
  sentByEmail?: string | null;
  acknowledgedAt?: string | null;
  acknowledgedByEmail?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

/** What the client portal receives: no firm identifiers and no staff e-mails. */
export type PortalEngagementPack = Omit<
  EngagementPack,
  "firmUid" | "generatedByEmail" | "sentByEmail" | "termsReviewedByEmail"
>;
