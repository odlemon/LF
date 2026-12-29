export interface AgreementInput {
  clientProfileUid: string;
  externalClientNumber: string | null;
  matterReference: string | null;
  currency: string;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  timekeeperRates: Record<string, number>;
  gradeRates: Record<string, number>;
  approvedTimekeeperIds: string[];
  /** RB ADR 0004 rate type; optional while drafting, required to agree. */
  rateType?: RatebookRateType | null;
}

export type RatebookRateType = "STANDARD" | "DISCOUNTED" | "AGREED_CARD" | "BLENDED" | "CAPPED" | "PANEL";

export const RATE_TYPE_LABELS: Record<RatebookRateType, string> = {
  STANDARD: "Standard",
  DISCOUNTED: "Discounted",
  AGREED_CARD: "Agreed card",
  BLENDED: "Blended",
  CAPPED: "Capped",
  PANEL: "Panel",
};

/** An acknowledged engagement pack that has not been imported into the Ratebook yet. */
export interface EngagementAwaitingImport {
  negotiationUid: string;
  engagementPackUid: string;
  clientProfileUid: string;
  matterTitle: string | null;
  currency: string;
  acknowledgedAt: string;
  acknowledgedBy: string | null;
  /** Why the pack is still queued (assumed names: message, reason, attempts, maxAttempts, nextAttemptAt). */
  message?: string | null;
  reason?: string | null;
  attempts?: number | null;
  maxAttempts?: number | null;
  nextAttemptAt?: string | null;
}

export interface RatebookAgreement extends AgreementInput {
  agreementUid: string;
  /** The matter's name from the engagement pack; null for agreements drafted by hand. */
  matterTitle?: string | null;
  version: number;
  /** PROPOSED -> AGREED -> ACTIVE (live) -> EXPIRED; PROPOSED and AGREED can be WITHDRAWN. */
  status: "PROPOSED" | "AGREED" | "ACTIVE" | "SUPERSEDED" | "EXPIRED" | "WITHDRAWN";
  source: "MANUAL" | "ENGAGEMENT_PACK" | "RATE_IMPORT";
  negotiationUid: string | null;
  engagementPackUid: string | null;
  gradeRateCandidates: Record<string, number[]>;
  previousAgreementUid: string | null;
  supersededFrom: string | null;
  /** Drafter of this agreement version; the backend refuses rate-load confirmation by this user. */
  createdBy?: string | null;
  /** When this version was drafted or imported. */
  createdAt?: string | null;
  agreedBy: string | null;
  agreedAt: string | null;
  activatedBy: string | null;
  activatedAt: string | null;
  activationReason: string | null;
  publishedGuidelineAtActivation: boolean | null;
  /** Number of dated approved-timekeeper records; 0 means the flat `approvedTimekeeperIds` list applies. */
  approvedTimekeeperCount: number;
  /** Whether a firm user agreed the terms or the client acknowledged the engagement pack (D-06). */
  agreedVia?: "FIRM_USER" | "CLIENT_ACKNOWLEDGEMENT" | null;
  withdrawnBy?: string | null;
  withdrawnAt?: string | null;
  withdrawalReason?: string | null;
  expiredAt?: string | null;
  /** The draft's own fields still missing before it can be agreed. */
  missingForAgreement?: string[];
  /** Grade levels that have no rate yet (flag name assumed: missingRateLevels). */
  missingRateLevels?: string[];
  /** When the rates were confirmed loaded (activation). */
  ratesLoadedAt?: string | null;
  /** Live rates confirmed loaded more than 45 days ago. */
  ratesStale?: boolean;
  /** True on the summary view (REQ-047): the agreement has rates this viewer may not see. */
  ratesHidden?: boolean;
  /** True when this agreement belongs to a client routed to Pricing for this viewer. */
  ratesRouted?: boolean;
  /** Client-specific prefilled pricing request route, present when ratesRouted is true. */
  pricingRequestUrl?: string | null;
}

export type EndReason = "LEFT_FIRM" | "ROLE_CHANGED" | "REPLACED" | "OTHER";

/** One dated approval window for a timekeeper ID. `effectiveTo` is inclusive. */
export interface ApprovedTimekeeper {
  uid: string;
  agreementUid: string;
  timekeeperId: string;
  displayName: string | null;
  grade: string | null;
  agreedRate: number | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  endReason: EndReason | null;
  endNote: string | null;
  endSourceReference: string | null;
  supersedesTimekeeperId: string | null;
  sourceReference: string | null;
  createdBy: string | null;
  createdAt: string | null;
  endedBy: string | null;
  endedAt: string | null;
  standardRate?: number | null;
  discountFromStandardPercent?: number | null;
}

export interface AddApprovedTimekeeperInput {
  timekeeperId: string;
  displayName: string | null;
  grade: string | null;
  agreedRate: number | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  sourceReference: string | null;
}

export interface EndApprovedTimekeeperInput {
  effectiveTo: string;
  reason: Exclude<EndReason, "REPLACED">;
  note: string | null;
  sourceReference: string | null;
}

export interface ReplaceTimekeeperIdInput {
  newTimekeeperId: string;
  effectiveFrom: string;
  note: string | null;
  sourceReference: string | null;
}

export interface ReplaceTimekeeperIdResponse {
  ended: ApprovedTimekeeper;
  replacement: ApprovedTimekeeper;
}

export interface RatebookHistoryEvent {
  eventUid: string;
  agreementUid: string;
  agreementVersion: number;
  action: "CREATED" | "IMPORTED_FROM_ENGAGEMENT" | "IMPORTED_FROM_RATE_FILE" | "TERMS_UPDATED" | "AGREED" | "RETURNED_TO_DRAFT" | "ACTIVATED" | "AMENDMENT_CREATED" | "SUPERSEDED" | "RATE_TERM_ADDED" | "RATE_TERM_REMOVED" | "WITHDRAWN" | "EXPIRED";
  previousStatus: RatebookAgreement["status"] | null;
  newStatus: RatebookAgreement["status"];
  actorUid: string;
  occurredAt: string;
  sourceReference: string | null;
  decisionNote: string | null;
  termsSnapshot: {
    currency: string;
    effectiveFrom: string | null;
    effectiveTo: string | null;
    externalClientNumber: string | null;
    matterReference: string | null;
    timekeeperRates: Record<string, number>;
    gradeRates: Record<string, number>;
    approvedTimekeeperIds: string[];
    /** R02 matter overrides and discounts frozen with the decision (absent before R02). */
    rateTerms?: RateTerm[];
  } | null;
}

/* ---------- R02 rate layers ---------- */

export type RateTermType = "OVERRIDE" | "DISCOUNT";
export type RateSubjectType = "TIMEKEEPER" | "GRADE" | "ALL";
export type RateSourceType = "MANUAL" | "RATE_IMPORT" | "NEGOTIATION" | "STANDARD_CARD";
export type RateLayer = "MATTER_OVERRIDE" | "NAMED_TIMEKEEPER" | "GRADE" | "DISCOUNTED_STANDARD" | "STANDARD_REFERENCE" | "PROPOSED";
export type ResolutionStatus = "RESOLVED" | "NO_AGREED_RATE" | "NO_AGREEMENT" | "AMBIGUOUS" | "CURRENCY_MISMATCH";

/** A dated matter override (rate) or agreed discount (percent off the firm standard rate) on one agreement version. */
export interface RateTerm {
  uid: string;
  agreementUid: string;
  termType: RateTermType;
  subjectType: RateSubjectType;
  /** Timekeeper ID or grade; null when subjectType is ALL. */
  subject: string | null;
  rate: number | null;
  discountPercent: number | null;
  currency: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  sourceType: RateSourceType;
  sourceReference: string | null;
  note: string | null;
  /** Set when the term was carried into an amendment from the previous version. */
  carriedFromUid: string | null;
  recordedBy: string;
  recordedAt: string;
}

export interface RateTermInput {
  termType: RateTermType;
  subjectType: RateSubjectType;
  subject: string | null;
  rate: number | null;
  discountPercent: number | null;
  currency: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  sourceType: RateSourceType;
  sourceReference: string | null;
  note: string | null;
}

export interface RateCandidate {
  layer: RateLayer;
  agreementUid: string | null;
  agreementVersion: number | null;
  agreementStatus: string | null;
  termUid: string | null;
  subjectType: RateSubjectType | null;
  subject: string | null;
  rate: number | null;
  discountPercent: number | null;
  standardRate: number | null;
  currency: string | null;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  sourceType: RateSourceType | null;
  sourceReference: string | null;
  recordedBy: string | null;
  recordedAt: string | null;
  /** The single rate Preflight uses for the line. */
  applied: boolean;
  /** False for the standard reference and every proposed rate. */
  usedForCompliance: boolean;
  description: string;
}

export interface RateResolution {
  status: ResolutionStatus;
  appliedLayer: RateLayer | null;
  expectedRate: number | null;
  currency: string;
  explanation: string;
  applied: RateCandidate | null;
  candidates: RateCandidate[];
  proposed: RateCandidate[];
  ambiguities: string[];
}

export interface RateResolutionQuery {
  clientProfileUid: string;
  matterReference: string;
  timekeeperId: string | null;
  grade: string | null;
  serviceDate: string;
  currency: string;
}

export interface RateResolutionPreview {
  request: RateResolutionQuery;
  resolution: RateResolution;
  agreements: {
    agreementUid: string;
    version: number;
    status: string;
    currency: string;
    effectiveFrom: string | null;
    effectiveTo: string | null;
    supersededFrom: string | null;
    inForce: boolean;
    reason: string;
  }[];
  precedence: string[];
}

/** Canonical rate-file columns; a mapping names the file's own header for each. */
export type RateImportColumn = "timekeeper_id" | "grade" | "agreed_rate" | "standard_rate" | "timekeeper_name";
export type RateImportColumnMapping = Partial<Record<RateImportColumn, string>>;

/** Form fields sent (with the CSV or XLSX file) to both rate-import endpoints. */
export interface RateImportInput {
  clientProfileUid: string;
  currency: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  matterReference: string | null;
  externalClientNumber: string | null;
  columnMapping?: RateImportColumnMapping | null;
}

/** The headers of an uploaded rate file and the mapping Lysp suggests. Nothing is stored. */
export interface RateImportColumns {
  fileName: string;
  format: "CSV" | "XLSX";
  fileDigest: string;
  sourceHeaders: string[];
  suggestedMapping: RateImportColumnMapping;
  canonicalColumns: RateImportColumn[];
  requiredColumns: RateImportColumn[];
  unmappedRequired: RateImportColumn[];
}

export interface RateImportPreview {
  fileName: string;
  /** Identifies this import (file plus mapping); send it back on commit. */
  digest: string;
  fileDigest: string;
  format: "CSV" | "XLSX";
  sourceHeaders: string[];
  columnMapping: RateImportColumnMapping;
  totalRows: number;
  validRows: number;
  importable: boolean;
  ignoredColumns: string[];
  rowErrors: { rowNumber: number; column: string | null; code: "REQUIRED" | "INVALID_RATE" | "INVALID_TEXT" | "TOO_MANY_VALUES"; message: string }[];
  duplicates: { type: "DUPLICATE_TIMEKEEPER" | "CONFLICTING_GRADE_RATE"; value: string; rowNumbers: number[]; message: string }[];
  existingAgreementConflicts: {
    agreementUid: string;
    version: number;
    status: RatebookAgreement["status"];
    matterReference: string | null;
    currency: string;
    effectiveFrom: string | null;
    effectiveTo: string | null;
    blocksActivation: boolean;
    rateDifferences: { rowNumber: number; column: string; reference: string; existingRate: number; importedRate: number }[];
  }[];
  rows: {
    rowNumber: number;
    timekeeperId: string | null;
    timekeeperName: string | null;
    grade: string | null;
    agreedRate: number | null;
    standardRate: number | null;
    valid: boolean;
  }[];
}

export interface RateImportResult {
  created: boolean;
  fileName: string;
  digest: string;
  importedRows: number;
  agreement: RatebookAgreement;
}
