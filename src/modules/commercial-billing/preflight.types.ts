export const RULE_KINDS = ["REQUIRED_MATTER_REFERENCE", "BLOCKED_TASK_CODE", "HOURLY_RATE_CAP", "RATE_ADJUSTMENT_BASIS", "APPROVED_TIMEKEEPER_REQUIRED", "MANUAL_REVIEW_REQUIRED"] as const;
export const OUTCOME_TYPES = ["SUBMITTED", "FIRST_RESPONSE", "REJECTED", "ACCEPTED", "REDUCED", "PAYMENT_RECEIVED"] as const;

export type RuleKind = (typeof RULE_KINDS)[number];
/** Types the legacy outcome form records; RESUBMITTED, PAYMENT_REVERSED and REFUND_ISSUED come only from the invoice ledger (R21/R22). */
export type RecordableOutcomeType = (typeof OUTCOME_TYPES)[number];
export type OutcomeType = RecordableOutcomeType | "RESUBMITTED" | "PAYMENT_REVERSED" | "REFUND_ISSUED";
export type CitationKind = "PDF_QUOTE" | "STRUCTURED_TERM" | "AGREEMENT_RATE";
export type CitationStatus = "QUOTE_FOUND_IN_PDF_TEXT" | "REFERENCE_ONLY";
export type GuidelineRequestStatus = "REQUESTED" | "SENT" | "RESPONSE_RECEIVED" | "DOCUMENT_RECEIVED" | "CLOSED" | "CANCELLED";
export type BillingRoute = "UNKNOWN" | "MANUAL" | "EBILLING";
export type IdentityNamespace = "PMS" | "EBILLING";
export type IdentityStatus = "MISSING" | "AMBIGUOUS" | "MISMATCH" | "ENTITY_MISSING" | "ENTITY_AMBIGUOUS" | "ENTITY_MISMATCH" | "CONFIRMATION_REQUIRED" | "CONFIRMED";
export type IdentityDateStatus = "MATCHED" | "MISSING" | "AMBIGUOUS" | "MISMATCH" | "NOT_PROVIDED";

export interface InvoiceIdentityDateEvidence {
  serviceDate: string;
  clientStatus: IdentityDateStatus;
  entityStatus: IdentityDateStatus;
  resolvedClientProfileUid: string | null;
  resolvedEntityProfileUid: string | null;
  matterStatus: MatterIdentityStatus;
  matterMappingUid: string | null;
  matterClientProfileUid: string | null;
  resolvedMatterReference: string | null;
}

export interface InvoiceIdentity {
  status: IdentityStatus;
  confirmedBy: string | null;
  confirmedAt: string | null;
  namespace: IdentityNamespace;
  sourceSystem: string;
  clientIdentifier: string;
  entityIdentifier: string | null;
  resolvedClientProfileUid: string | null;
  resolvedEntityProfileUid: string | null;
  dates: InvoiceIdentityDateEvidence[];
}

export interface IdentityCandidate {
  clientProfileUid: string;
  clientName: string;
}

export interface IdentityDateCandidate {
  serviceDate: string;
  clientStatus: "NOT_PROVIDED" | "NOT_MAPPED" | "AMBIGUOUS" | "MATCHED";
  clientCandidates: IdentityCandidate[];
  entityStatus: "NOT_PROVIDED" | "NOT_MAPPED" | "AMBIGUOUS" | "MATCHED" | "MISMATCH" | "CLIENT_UNRESOLVED";
  entityCandidates: IdentityCandidate[];
  matterStatus: MatterIdentityStatus;
  matterCandidates: MatterIdentityCandidate[];
}

export type MatterIdentityStatus = "NOT_PROVIDED" | "NOT_MAPPED" | "AMBIGUOUS" | "CLIENT_UNRESOLVED" | "CLIENT_MISMATCH" | "MATCHED";

export interface MatterIdentityCandidate {
  mappingUid: string;
  clientProfileUid: string;
  clientName: string;
  matterReference: string;
  effectiveFrom: string;
  effectiveTo: string | null;
}

export interface InvoiceIdentityPreview {
  documentDigest: string;
  lineCount: number;
  extracted: {
    invoiceReference: string | null;
    matterReference: string | null;
    matterIdentifier: string | null;
    currency: string | null;
    clientIdentifier: string | null;
    entityIdentifier: string | null;
  };
  dates: IdentityDateCandidate[];
  /** R14: detected from the file content. */
  format?: InvoiceFormat;
  /** Intake evidence, including the optional date stated by a CSV file. */
  intake?: InvoiceIntake | null;
}

export interface CoverageSnapshot {
  serviceDate: string;
  clientProfileUid: string;
  parentClientProfileUid: string | null;
  billingRoute: BillingRoute;
  billingPlatform: string | null;
  coverageStatus: string;
  identifierStatus: string;
  platformPackStatus: string;
  guidelineStatus: string;
}

export interface GuidelineRule {
  kind: RuleKind;
  sourceDocumentReference?: string | null;
  sourceClause: string;
  sourceDocumentUid?: string | null;
  sourcePageNumber?: number | null;
  sourceExcerpt?: string | null;
  citationStatus?: CitationStatus | null;
  taskCode?: string | null;
  rateCap?: number | null;
  currency?: string | null;
  /** Set when an hourly cap applies to one timekeeper level only, e.g. "partner". */
  timekeeperClass?: string | null;
}

/** Timekeeper levels a guideline can cap separately; the backend maps invoice grades onto them. */
export const TIMEKEEPER_LEVELS = [
  "partner", "of counsel", "counsel", "senior associate", "associate", "junior associate", "paralegal", "trainee",
  "legal assistant", "law clerk",
] as const;

export function levelLabel(level: string) {
  return level.charAt(0).toUpperCase() + level.slice(1);
}

export interface CreateGuideline {
  clientProfileUid: string;
  effectiveFrom: string;
  effectiveTo?: string;
  rules: GuidelineRule[];
}

export interface Guideline extends Omit<CreateGuideline, "effectiveTo" | "rules"> {
  uid: string;
  version: number;
  effectiveTo: string | null;
  rules: (GuidelineRule & { uid: string })[];
  status: "DRAFT" | "PUBLISHED";
  createdBy: string;
  publishedBy: string | null;
  publishedAt: string | null;
}

export interface GuidelineSourceDocument {
  uid: string;
  clientProfileUid: string;
  originalFileName: string;
  contentType: "application/pdf";
  sizeBytes: number;
  sha256: string;
  pageCount: number;
  uploadedBy: string;
  uploadedAt: string;
}

export interface GuidelineRequest {
  uid: string;
  clientProfileUid: string;
  entityProfileUid: string | null;
  matterReference: string | null;
  ownerUid: string;
  dueOn: string | null;
  status: GuidelineRequestStatus;
  clientResponse: string | null;
  clientResponseAt: string | null;
  sourceDocumentUid: string | null;
  coverageFrom: string | null;
  coverageTo: string | null;
  coverageDatesUnavailableReason: string | null;
  linkedGuidelineUid: string | null;
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
}

export interface CreateGuidelineRequest {
  clientProfileUid: string;
  entityProfileUid?: string;
  matterReference?: string;
  ownerUid?: string;
  dueOn?: string;
}

export interface UpdateGuidelineRequest {
  status: GuidelineRequestStatus;
  ownerUid?: string;
  dueOn?: string;
  clientResponse?: string;
  sourceDocumentUid?: string;
  coverageFrom?: string;
  coverageTo?: string;
  coverageDatesUnavailableReason?: string;
  note?: string;
}

export interface GuidelineRequestEvent {
  uid: string;
  requestUid: string;
  fromStatus: GuidelineRequestStatus | null;
  toStatus: GuidelineRequestStatus;
  ownerUid: string;
  dueOn: string | null;
  clientResponse: string | null;
  clientResponseAt: string | null;
  sourceDocumentUid: string | null;
  coverageFrom: string | null;
  coverageTo: string | null;
  coverageDatesUnavailableReason: string | null;
  linkedGuidelineUid: string | null;
  note: string | null;
  changedBy: string;
  changedAt: string;
}

/** An open guideline request that is overdue or due within three days, in the firm's timezone (D-78). */
export interface GuidelineRequestReminder {
  requestUid: string;
  clientProfileUid: string;
  ownerUid: string;
  status: GuidelineRequestStatus;
  dueOn: string;
  overdue: boolean;
  /** Days past the due date; negative while the request is not yet due. */
  daysOverdue: number;
}

export interface GuidelineCoverageGap {
  clientProfileUid: string;
  clientName: string;
  coverageStatus: "MISSING" | "EXPIRED";
  lastCoverageTo: string | null;
  activeRequestUid: string | null;
  activeRequestStatus: GuidelineRequestStatus | null;
  activeRequestDueOn: string | null;
}

interface VersionedReference {
  uid: string;
  version: number;
}

export type AgreementCitation = { agreementUid: string; agreementVersion: number | null; matterReference: string | null; label: string };
export type GuidelineClauseCitation = {
  guidelineVersion: string | null; number: string | null; title: string | null; text: string | null;
  documentReference: string | null; pageNumber: number | null; label: string;
};

export interface Finding {
  code: string;
  severity: "HOLD" | "REVIEW";
  lineNumber: number;
  lineReference: string;
  ruleUid: string | null;
  owner: "BILLING" | "RATEBOOK" | "GUIDELINES" | "CLIENT_COVERAGE" | "PARTNER";
  message: string;
  suggestedAction: string;
  agreement: VersionedReference | null;
  guideline: VersionedReference | null;
  sourceDocumentReference: string | null;
  sourceClause: string | null;
  sourceDocumentUid: string | null;
  sourcePageNumber: number | null;
  sourceExcerpt: string | null;
  citationStatus: CitationStatus | null;
  expectedRate: number | null;
  actualRate: number | null;
  exposureAmount: number | null;
  /** Stable key for this finding (code + rule + line); joins to `findingExceptions` and `exceptionEvents`. */
  findingKey?: string;
  /** True when the finding's code is on the backend allow-list for partner exceptions. */
  exceptionEligible?: boolean;
  /** R15: READY/HOLD/REVIEW verdict of this finding (a finding is never READY). */
  verdict?: "HOLD" | "REVIEW";
  /** R15: where the rule came from: "catalogue v1", "client pack v3", "platform pack brightflag v1" … */
  checkSource?: string | null;
  /** R15: currency of `exposureAmount`; always the check currency, never converted. */
  riskCurrency?: string | null;
  agreementReference?: AgreementCitation | null;
  guidelineClause?: GuidelineClauseCitation | null;
  supportingCitation?: { documentUid: string; documentKind: string; documentReference: string; page: number; quote: string } | null;
  /** Invoice rows that jointly support one grouped rule finding, including its primary line. */
  supportingLines?: { lineNumber: number; lineReference: string | null }[];
  /** What the citation points at: a quoted PDF passage, a structured client-pack term, or an agreement rate line. */
  citationKind?: CitationKind | null;
  /** True only when a PDF quote was found in the PDF text; not meaningful for the other kinds. */
  citationVerified?: boolean | null;
  /** Agreement rate line the finding cites (AGREEMENT_RATE), e.g. "rate line PARTNER". */
  agreementClause?: string | null;
}

export interface InvoiceInput {
  clientProfileUid: string;
  invoiceReference: string;
  matterReference?: string | null;
  currency: string;
  billingRoute?: BillingRoute | null;
  billingPlatform?: string | null;
}

export interface InvoiceIdentityInput {
  /** Explicit per-upload attestation; corrected revisions must never inherit it. */
  identityConfirmed: boolean;
  identityNamespace: IdentityNamespace;
  identitySourceSystem: string;
  clientIdentifier: string;
  entityIdentifier?: string | null;
}

export interface InvoiceUploadInput extends InvoiceInput, InvoiceIdentityInput {
  matterIdentifier?: string | null;
}

export interface InvoiceCheck extends InvoiceInput {
  uid: string;
  invoiceUid: string;
  previousCheckUid: string | null;
  revision: number;
  latest: boolean;
  verdict: "READY" | "HOLD" | "REVIEW";
  receivedAt: string;
  lineCount: number;
  findingCount: number;
  invoiceAmount: number;
  exposure: { currency: string; total: number; byIssue: Record<string, number> };
  outcomeTypes: OutcomeType[];
  billingRoute?: BillingRoute | null;
  billingPlatform?: string | null;
  coverageSnapshots?: CoverageSnapshot[] | null;
  /** Finding codes that mean part of the invoice could not be checked. */
  coverageGaps?: FindingCode[];
  /** False when any coverage gap is on the check. A check that is not fully checked is never a pass. */
  fullyChecked?: boolean;
  /** R14: detected file format of the uploaded invoice (CSV, LEDES_1998B, LEDES_1998BI). */
  source?: string;
}

export interface CheckLine {
  lineNumber: number;
  lineReference: string;
  serviceDate: string;
  timekeeperId: string;
  grade: string | null;
  hours: number;
  unitRate: number;
  taskCode: string | null;
  amount: number;
  agreement: VersionedReference | null;
  guideline: VersionedReference | null;
  agreedRate: number | null;
  rateSource: "TIMEKEEPER" | "GRADE" | "MATTER_OVERRIDE" | "DISCOUNTED_STANDARD" | null;
  timekeeperApproved: boolean | null;
  /** R02: why this rate applied (layer, rate, dates, source), or why no rate could be chosen. */
  rateBasis?: string | null;
  /** R02: the matter override or discount term that applied, when one did. */
  rateTermUid?: string | null;
}

export interface InvoiceCheckDetail {
  check: InvoiceCheck;
  identity?: InvoiceIdentity | null;
  lines: CheckLine[];
  findings: Finding[];
  outcomes: Outcome[];
  coverageSnapshots?: CoverageSnapshot[] | null;
  coverageFindings?: Finding[];
  manualReviewEvents?: ManualReviewEvent[];
  effectiveVerdict?: "READY" | "HOLD" | "REVIEW";
  /** REQ-068: invoice value at risk per currency (largest per line plus invoice-level, capped at the total). Never summed across currencies. */
  valueAtRisk?: CurrencyRisk[];
  /** Sum of exposure over findings with a standing accepted exception, in the check currency. */
  acceptedExposure?: number;
  exceptionEvents?: ExceptionEvent[];
  /** One entry per finding key whose exception state is not NONE. */
  findingExceptions?: FindingException[];
  coverageGaps?: FindingCode[];
  fullyChecked?: boolean;
  /** Pre-bill approval requests of the invoice as of this revision, newest first. */
  prebillApprovals?: PrebillApproval[];
  /** An approval request is still open: the invoice stays at least REVIEW. */
  awaitingApproval?: boolean;
  /** The governing decision of some approval type is REJECTED: the invoice is on HOLD. */
  approvalRejected?: boolean;
  /** Finding codes satisfied by an approved request; they no longer block and are not coverage gaps. */
  satisfiedByApproval?: FindingCode[];
  /** Intake evidence; older CSV uploads may have no stored intake. */
  intake?: InvoiceIntake | null;
  clioSource?: ClioSourceSnapshot | null;
}

export interface PhaseBudgetBalance {
  phaseCode: string;
  currency: string;
  periodStart: string;
  periodEnd: string;
  priorFees: number;
  currentFees: number;
  used: number;
  cap: number;
  remaining: number;
  overCap: number;
  status: "WITHIN_CAP" | "OVER_CAP";
}

export interface PhaseBudgetSummary {
  status: "AVAILABLE" | "MISSING" | "STALE" | "AMBIGUOUS";
  message: string;
  phases: PhaseBudgetBalance[];
  expenseAllowance?: {
    currency: string;
    periodStart: string;
    periodEnd: string;
    ledgerAsOf: string;
    priorExpenses: number;
    currentExpenses: number;
    supportedCurrentExpenses: number | null;
    used: number;
    cap: number;
    remaining: number;
    overCap: number;
    status: "WITHIN_CAP" | "OVER_CAP" | "REVIEW";
  } | null;
}

export interface ClioSourceSnapshot {
  connectorUid: string;
  billExternalId: string;
  billVersionHash: string;
  currency: string;
  currencyBasis: string;
  currencyEvidence: string | null;
  lines: {
    sourceLineId: string;
    activityExternalId: string | null;
    userExternalId: string | null;
    billRate: number | null;
    activityRate: number | null;
    activityHours: number | null;
    agreedRate: number | null;
  }[];
}

/* ---------- Invoice file intake (R14) ---------- */

/** Detected from file content, never from the extension. Also returned as `InvoiceCheck.source`. */
export type InvoiceFormat = "CSV" | "LEDES_1998B" | "LEDES_1998BI" | "DOCX";
export type IntakeLineType = "FEE" | "EXPENSE" | "FEE_ADJUSTMENT" | "EXPENSE_ADJUSTMENT";

export interface ReconciliationIssue {
  code: FindingCode;
  /** 0 means invoice level. */
  lineNumber: number;
  lineReference: string | null;
  message: string;
  expected: number;
  stated: number;
}

/** An expense or invoice-level adjustment: carried and shown, never rate-checked. */
export interface CarriedLine {
  lineNumber: number;
  lineReference: string;
  type: IntakeLineType;
  date: string | null;
  timekeeperId: string | null;
  expenseCode: string | null;
  units: number | null;
  unitCost: number | null;
  adjustment: number | null;
  total: number;
}

export interface InvoiceIntake {
  format: InvoiceFormat;
  parserVersion: string;
  invoiceNumber: string;
  invoiceDate: string | null;
  billingStartDate: string | null;
  billingEndDate: string | null;
  /** Stated by LEDES 1998BI; null for 1998B (the form currency applies). */
  currency: string | null;
  lawFirmId: string | null;
  clientTaxId: string | null;
  lawFirmTaxId: string | null;
  taxCurrency: string | null;
  totalLineCount: number;
  feeLineCount: number;
  expenseLineCount: number;
  adjustmentLineCount: number;
  feeTotal: number | null;
  expenseTotal: number | null;
  adjustmentTotal: number | null;
  lineAdjustmentTotal: number | null;
  lineItemTotal: number | null;
  lineTaxTotal: number | null;
  statedNetTotal: number | null;
  statedTaxTotal: number | null;
  statedInvoiceTotal: number | null;
  reconciliation: "RECONCILED" | "MISMATCH" | null;
  issues: ReconciliationIssue[];
  notRateChecked: CarriedLine[];
}

/* ---------- Pre-bill approvals (R18) ---------- */

export type PrebillApprovalType = "PO" | "CLIENT_APPROVAL" | "UNBILLED_TIME";
export type PrebillApprovalStatus = "OPEN" | "APPROVED" | "REJECTED" | "WITHDRAWN";
export type PrebillApprovalEventType = "REQUESTED" | "APPROVED" | "REJECTED" | "WITHDRAWN";
export type PrebillApprovalScope = "OPEN" | "ASSIGNED_TO_ME" | "REQUESTED_BY_ME" | "OVERDUE";

export interface PrebillApprovalEvent {
  uid: string;
  requestUid: string;
  checkUid: string;
  checkRevision: number;
  eventType: PrebillApprovalEventType;
  approvalType: PrebillApprovalType;
  approverUid: string | null;
  approverName: string | null;
  approverContact: string | null;
  dueOn: string | null;
  amount: number | null;
  currency: string | null;
  note: string | null;
  reference: string | null;
  evidenceNote: string | null;
  reason: string | null;
  recordedBy: string;
  recordedByName: string | null;
  recordedAt: string;
}

export interface PrebillApproval {
  requestUid: string;
  type: PrebillApprovalType;
  status: PrebillApprovalStatus;
  requestedOnCheckUid: string;
  requestedOnRevision: number;
  requestedBy: string;
  requestedByName: string | null;
  requestedAt: string;
  approverUid: string | null;
  approverName: string | null;
  approverContact: string | null;
  external: boolean;
  dueOn: string;
  overdue: boolean;
  amount: number | null;
  currency: string | null;
  note: string | null;
  reference: string | null;
  evidenceNote: string | null;
  approvedAmount: number | null;
  reason: string | null;
  decidedBy: string | null;
  decidedByName: string | null;
  decidedAt: string | null;
  /** This request's decision is the latest decision of its type, so it holds or satisfies the requirement. */
  governing: boolean;
  /** Approved PO / client approval: whether the approved amount covers this revision's invoice amount. */
  coversInvoice: boolean | null;
  events: PrebillApprovalEvent[];
}

export interface PrebillApprovalQueueItem {
  requestUid: string;
  type: PrebillApprovalType;
  checkUid: string;
  invoiceReference: string;
  revision: number;
  clientProfileUid: string;
  requestedBy: string;
  requestedByName: string | null;
  requestedAt: string;
  approverUid: string | null;
  approverName: string | null;
  approverContact: string | null;
  external: boolean;
  dueOn: string;
  overdue: boolean;
  amount: number | null;
  currency: string | null;
  note: string | null;
  assignedToMe: boolean;
  canDecide: boolean;
}

export interface CreatePrebillApproval {
  type: PrebillApprovalType;
  approverUid?: string;
  approverContact?: string;
  dueOn: string;
  note?: string;
  amount?: number;
}

export interface ApprovePrebillApproval {
  reference?: string;
  evidenceNote: string;
  approvedAmount?: number;
}

/* ---------- Revision diff and action list (read-only views over stored checks) ---------- */

type Verdict = InvoiceCheck["verdict"];

export interface FindingChange {
  code: string;
  severity: Finding["severity"];
  owner: Finding["owner"];
  message: string;
  suggestedAction: string;
  lineNumber: number;
  lineReference: string | null;
  ruleUid: string | null;
  exposure: number;
  explanation: string;
  findingKey?: string;
  /** Cleared entries carry the state on the previous revision. */
  exceptionState?: ExceptionState | null;
  carriedFromCheckUid?: string | null;
}

/** `before` / `after` are display strings; null means the value was absent. */
export interface ValueChange {
  field: string;
  before: string | null;
  after: string | null;
}

export type LineChangeType = "ADDED" | "REMOVED" | "MODIFIED" | "REFERENCE_CHANGED";

export interface LineChange {
  lineReference: string | null;
  lineNumberBefore: number | null;
  lineNumberAfter: number | null;
  changeType: LineChangeType;
  fieldChanges: ValueChange[];
  referenceChanges: ValueChange[];
}

export interface RevisionDiff {
  checkUid: string;
  revision: number;
  firstRevision: boolean;
  previousCheckUid: string | null;
  previousRevision: number | null;
  verdictBefore: Verdict | null;
  verdictAfter: Verdict;
  effectiveVerdictBefore: Verdict | null;
  effectiveVerdictAfter: Verdict;
  exposureBefore: number | null;
  exposureAfter: number;
  acceptedExposureBefore?: number | null;
  acceptedExposureAfter?: number | null;
  currency: string;
  cleared: FindingChange[];
  introduced: FindingChange[];
  unchanged: FindingChange[];
  invoiceChanges: ValueChange[];
  lineChanges: LineChange[];
  summary: { clearedCount: number; introducedCount: number; unchangedCount: number };
}

export type ManualReviewState = "NONE" | "PENDING" | "NOT_COMPLIANT" | "VERIFIED_COMPLIANT";

export interface ActionItem {
  owner: Finding["owner"];
  severity: Finding["severity"];
  effectiveSeverity: Finding["severity"];
  code: string;
  message: string;
  suggestedAction: string;
  lineNumber: number;
  lineReference: string | null;
  ruleUid: string | null;
  agreement: VersionedReference | null;
  guideline: VersionedReference | null;
  sourceDocumentReference: string | null;
  sourceClause: string | null;
  sourceDocumentUid: string | null;
  sourcePageNumber: number | null;
  sourceExcerpt: string | null;
  citationStatus: CitationStatus | null;
  expectedRate: number | null;
  actualRate: number | null;
  exposure: number;
  manualReviewState: ManualReviewState;
  reviewPending: boolean;
  reviewerName: string | null;
  nextAction: string | null;
  findingKey?: string;
  exceptionState?: ExceptionState | null;
  exceptionPending?: boolean;
  exceptionReviewerName?: string | null;
  exceptionReason?: string | null;
  exceptionConditions?: string | null;
  exceptionExpiresOn?: string | null;
  carriedFromCheckUid?: string | null;
}

export interface ActionGroup {
  owner: Finding["owner"];
  count: number;
  exposure: number;
  items: ActionItem[];
}

export interface ActionList {
  checkUid: string;
  invoiceReference: string;
  revision: number;
  latest: boolean;
  verdict: Verdict;
  effectiveVerdict: Verdict;
  currency: string;
  openCount: number;
  exposure: number;
  groups: ActionGroup[];
  resolved: ActionItem[];
  /** Sum of the accepted items' exposure; not part of `exposure` or `openCount`. */
  acceptedExposure?: number;
  acceptedExceptions?: ActionItem[];
}

/** CARRIED_FORWARD and INVALIDATED_BY_REVISION are system events on a superseded revision (R35). */
export type ManualReviewEventType = "REQUESTED" | "VERIFIED_COMPLIANT" | "NOT_COMPLIANT" | "WITHDRAWN" | "CARRIED_FORWARD" | "INVALIDATED_BY_REVISION";

/** A pending review request assigned to the signed-in reviewer, on the invoice's latest revision. */
export interface AssignedReview {
  requestUid: string;
  checkUid: string;
  invoiceReference: string;
  revision: number;
  clientProfileUid: string;
  kind?: "MANUAL_REVIEW" | "EXCEPTION";
  /** Null for EXCEPTION rows. */
  ruleUid: string | null;
  /** Set for EXCEPTION rows. */
  findingKey?: string | null;
  reason: string;
  requestedBy: string;
  requestedByName: string;
  requestedAt: string;
  /** R35: set when this request was carried from (or reissued from) an earlier revision. */
  carriedFromRevision?: number | null;
  reissuedFromRevision?: number | null;
}

export interface ManualReviewEvent {
  uid: string;
  ruleUid: string;
  type: ManualReviewEventType;
  requestUid: string;
  reviewerUid: string;
  reviewerName: string;
  reason: string;
  nextAction?: string | null;
  recordedBy: string;
  recordedByName: string;
  recordedAt: string;
  evidenceFileUid?: string | null;
  evidenceSha256?: string | null;
}

export interface ManualReviewEvidence {
  uid: string;
  checkUid: string;
  findingKey: string;
  fileUid: string;
  sha256: string;
  fileName: string;
  contentType: string;
  size: number;
  uploadedBy: string;
  uploadedAt: string;
}

/* ---------- Partner exceptions (the firm's internal decision to bill despite a finding) ---------- */

export type ExceptionState = "NONE" | "PENDING" | "ACCEPTED" | "DECLINED" | "EXPIRED";
export type ExceptionEventType = "EXCEPTION_REQUESTED" | "EXCEPTION_ACCEPTED" | "EXCEPTION_DECLINED" | "EXCEPTION_WITHDRAWN" | "EXCEPTION_CARRIED_FORWARD" | "EXCEPTION_INVALIDATED";

export interface ExceptionEvent {
  uid: string;
  findingKey: string;
  type: ExceptionEventType;
  requestUid: string;
  reviewerUid: string;
  reviewerName: string;
  reason: string;
  nextAction: string | null;
  conditions: string | null;
  expiresOn: string | null;
  recordedBy: string;
  recordedByName: string;
  recordedAt: string;
}

export interface FindingException {
  findingKey: string;
  code: string;
  state: Exclude<ExceptionState, "NONE">;
  requestPending: boolean;
  requestUid: string | null;
  reviewerUid: string | null;
  reviewerName: string | null;
  reason: string | null;
  nextAction: string | null;
  conditions: string | null;
  expiresOn: string | null;
  decidedAt: string | null;
  /** Exposure of this finding on this check. */
  exposure: number;
  /** What the reviewer accepted (the carry-forward ceiling). */
  acceptedExposure: number | null;
  /** The revision where the acceptance was recorded, when it applies here by carry-forward. */
  carriedFromCheckUid: string | null;
  /** Set when a standing partner exception auto-accepted this finding (REQ-095). */
  standingExceptionUid?: string | null;
}

/* ---------- Standing partner exceptions (REQ-095) ---------- */

export type StandingExceptionStatus = "ACTIVE" | "REVOKED";

export interface StandingExceptionUse {
  uid: string;
  standingExceptionUid: string;
  checkUid: string;
  invoiceReference: string;
  findingCode: string;
  findingKey: string;
  exposureAmount: number;
  currency: string;
  usedAt: string;
}

export interface StandingException {
  uid: string;
  clientProfileUid: string;
  findingCode: string;
  effectiveFrom: string;
  effectiveTo: string;
  capAmount: number | null;
  capCurrency: string | null;
  reason: string;
  status: StandingExceptionStatus;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  revokedBy: string | null;
  revokedByName: string | null;
  revokedAt: string | null;
  revokeReason: string | null;
  usedAmount: number;
  uses: StandingExceptionUse[];
}

export interface CreateStandingException {
  clientProfileUid: string;
  findingCode: string;
  effectiveFrom: string;
  effectiveTo: string;
  capAmount?: number;
  capCurrency?: string;
  reason: string;
  clientApprovalNotImplied: true;
}

export interface CreateExceptionRequest {
  findingKey: string;
  reviewerUid: string;
  reason: string;
}

export type CreateExceptionDecision =
  | { decision: "EXCEPTION_ACCEPTED"; reason: string; conditions?: string; expiresOn?: string; clientApprovalNotImplied: true }
  | { decision: "EXCEPTION_DECLINED"; reason: string; nextAction: string; clientApprovalNotImplied?: false };

export interface PreflightReviewer {
  uid: string;
  displayName: string;
}

export interface CreateManualReviewRequest {
  ruleUid: string;
  reviewerUid: string;
  reason: string;
  findingKey: string;
}

export interface CreateManualReviewDecision {
  decision: "VERIFIED_COMPLIANT" | "NOT_COMPLIANT";
  reason: string;
  nextAction?: string | null;
  evidenceUid?: string | null;
}

export interface CheckSummary {
  invoicesChecked: number;
  checksRun: number;
  currentHolds: number;
  currentReviews: number;
  currentReady: number;
  invoicesAccepted: number;
  invoicesRejected: number;
  invoicesWithPayments: number;
}

export interface CheckPage {
  items: InvoiceCheck[];
  limit: number;
  offset: number;
  total: number;
  /** Verdict per check uid after partner decisions; falls back to the automated verdict when absent. */
  effectiveVerdicts?: Record<string, InvoiceCheck["verdict"]>;
  /** Check uids with a partner review request still pending. */
  awaitingReview?: string[];
  /** Check uids whose invoice has a pre-bill approval request still open. */
  awaitingApproval?: string[];
}

type NonFinancialOutcomeType = Exclude<RecordableOutcomeType, "REDUCED" | "PAYMENT_RECEIVED">;

export type CreateOutcome =
  | { type: NonFinancialOutcomeType; occurredOn: string }
  | { type: "REDUCED"; occurredOn: string; reductionAmount: number }
  | { type: "PAYMENT_RECEIVED"; occurredOn: string; paymentAmount: number; idempotencyKey: string };

export interface Outcome {
  type: OutcomeType;
  uid: string;
  checkUid: string;
  occurredOn: string;
  reductionAmount: number | null;
  paymentAmount: number | null;
  currency: string;
  source: "MANUAL";
  recordedBy: string;
  recordedAt: string;
}

/* ---------- Batch checking and data health ---------- */

/** A finding code as stored by the server; the set grows with server versions. */
export interface CurrencyRisk {
  currency: string;
  amount: number;
  findingCount: number;
}

export type FindingCode = string;

export type BatchItemStatus = "CHECKED" | "UNCHANGED" | "NOT_CHECKED";

export type NotCheckedReason =
  | "EMPTY_FILE" | "UNREADABLE_FILE" | "VALIDATION_FAILED" | "DUPLICATE_IN_BATCH" | "INVOICE_REFERENCE_MISSING"
  | "CURRENCY_MISSING" | "CLIENT_IDENTIFIER_MISSING" | "CLIENT_NOT_MAPPED" | "CLIENT_AMBIGUOUS" | "CLIENT_NOT_FOUND"
  | "REVISION_CONFLICT" | "PROCESSING_ERROR" | "UNSUPPORTED_FORMAT" | "MULTIPLE_INVOICES";

export type GapOwner = "CLIENT_COVERAGE" | "BILLING" | "RATEBOOK" | "GUIDELINES";

export interface Batch {
  uid: string;
  label: string | null;
  createdBy: string;
  createdByName: string | null;
  createdAt: string;
  fileCount: number;
  billingRoute: BillingRoute;
  billingPlatform: string | null;
  identityNamespace: IdentityNamespace | null;
  identitySourceSystem: string | null;
  clientProfileUid: string | null;
  /** REQ-086: month-end submission deadline recorded when the batch was uploaded. */
  deadline?: string | null;
  /** Elapsed processing time from the completed batch, in milliseconds. */
  durationMs?: number | null;
}

export interface BatchItem {
  uid: string;
  position: number;
  fileName: string;
  digest: string;
  sizeBytes: number;
  status: BatchItemStatus;
  reasonCode: NotCheckedReason | null;
  reasonMessage: string | null;
  checkUid: string | null;
  invoiceReference: string | null;
  clientProfileUid: string | null;
  clientName: string | null;
  currency: string | null;
  revision: number | null;
  latest: boolean | null;
  latestCheckUid: string | null;
  automatedVerdict: InvoiceCheck["verdict"] | null;
  /** Never READY unless fullyChecked is true (batch guard). */
  effectiveVerdict: InvoiceCheck["verdict"] | null;
  findingCount: number | null;
  exposure: number | null;
  acceptedExposure: number | null;
  awaitingReview: boolean;
  coverageGaps: FindingCode[];
  fullyChecked: boolean;
  /** REQ-086: persisted route/platform, uploader/biller and deadline dimensions. */
  billingRoute?: BillingRoute | null;
  billingPlatform?: string | null;
  billerUid?: string | null;
  billerName?: string | null;
}

export interface ReasonCount {
  reasonCode: NotCheckedReason;
  label: string;
  files: number;
}

export interface CurrencyExposure {
  currency: string;
  invoices: number;
  exposure: number;
  acceptedExposure: number;
}

export interface BatchTotals {
  files: number;
  checked: number;
  unchanged: number;
  notChecked: number;
  hold: number;
  review: number;
  ready: number;
  awaitingReview: number;
  superseded: number;
  incompleteCoverageCount: number;
  notCheckedByReason: ReasonCount[];
  exposureByCurrency: CurrencyExposure[];
}

export interface BatchDetail {
  batch: Batch;
  items: BatchItem[];
  totals: BatchTotals;
}

export interface BatchListItem {
  batch: Batch;
  checked: number;
  unchanged: number;
  notChecked: number;
}

export interface BatchPage {
  items: BatchListItem[];
  limit: number;
  offset: number;
  total: number;
}

export interface GapCount {
  code: FindingCode;
  label: string;
  owner: GapOwner;
  invoices: number;
}

export interface ClientHealth {
  clientProfileUid: string;
  clientName: string | null;
  invoices: number;
  incomplete: number;
  topGaps: FindingCode[];
}

export interface DataHealth {
  invoices: number;
  fullyChecked: number;
  incomplete: number;
  gaps: GapCount[];
  clients: ClientHealth[];
  notCheckedFiles: ReasonCount[];
  notCheckedWindowDays: number;
}

/* ---------- Requests across corrected revisions (R35) ---------- */

export type RequestStatus = "OPEN" | "DECIDED" | "WITHDRAWN" | "CARRIED" | "STALE" | "SUPERSEDED";
export type InvalidationReason = "FINDING_REMOVED" | "EXPOSURE_INCREASED" | "EVIDENCE_CHANGED";
export type RequestLifecycleEventType = "REQUESTED" | "CARRIED_FROM" | "REISSUED_FROM" | "CARRIED_TO" | "INVALIDATED" | "REISSUED_AS";

export interface RevisionLink {
  requestUid: string | null;
  checkUid: string;
  revision: number;
}

export interface RequestLifecycleEvent {
  type: RequestLifecycleEventType;
  fromRevision: number;
  toRevision: number | null;
  /** Who caused the step; for CARRIED_* and INVALIDATED, the user who uploaded the corrected revision. */
  actorUid: string | null;
  actorName: string | null;
  at: string;
  reasonCode: InvalidationReason | null;
  message: string | null;
}

export interface RequestLifecycle {
  requestUid: string;
  checkUid: string;
  revision: number;
  kind: "MANUAL_REVIEW" | "EXCEPTION";
  ruleUid: string | null;
  findingKey: string | null;
  reviewerUid: string;
  reviewerName: string;
  reason: string;
  requestedBy: string;
  requestedByName: string;
  requestedAt: string;
  status: RequestStatus;
  carriedFrom: RevisionLink | null;
  reissuedFrom: RevisionLink | null;
  carriedTo: RevisionLink | null;
  reissuedAs: RevisionLink | null;
  invalidationReason: InvalidationReason | null;
  invalidationMessage: string | null;
  invalidatedInRevision: number | null;
  invalidatedBy: string | null;
  invalidatedByName: string | null;
  invalidatedAt: string | null;
  /** Stale, not yet reissued, finding still on the latest revision, not replaced by a newer request. */
  reissueAvailable: boolean;
  /** reissueAvailable and the signed-in user made the request. */
  reissuable: boolean;
  timeline: RequestLifecycleEvent[];
}

export interface InvoiceRequestLifecycle {
  invoiceUid: string;
  latestCheckUid: string | null;
  latestRevision: number;
  requests: RequestLifecycle[];
}

export interface NeedsReissue {
  invoiceUid: string;
  invoiceReference: string;
  clientProfileUid: string;
  latestCheckUid: string;
  latestRevision: number;
  request: RequestLifecycle;
}

/* ---------- Invoices list: checked in Lysp and imported from Clio billing history ---------- */

export type InvoiceListSource = "ALL" | "PREFLIGHT" | "CLIO";

/** One invoice in the cross-source list. Amounts are decimal strings and may be null. */
export interface InvoiceListItem {
  /** "chk:<check uid>" for a check in Lysp, "clio:<row uid>" for an imported Clio invoice. */
  id: string;
  source: "PREFLIGHT" | "CLIO";
  invoiceReference: string;
  clientName: string | null;
  matterReference: string | null;
  currency: string | null;
  totalAmount: string | null;
  paidAmount: string | null;
  outstandingAmount: string | null;
  /** Money received above the total; outstanding is then zero. Null when there is none. */
  creditAmount?: string | null;
  /** PREFLIGHT: HOLD, REVIEW or READY. CLIO: PAID, PART_PAID, PARTIAL or OUTSTANDING. */
  status: string | null;
  /** YYYY-MM-DD */
  invoiceDate: string | null;
  /** YYYY-MM-DD */
  dueDate: string | null;
  revision: number | null;
  /** The check uid for a PREFLIGHT row; null for a CLIO row. */
  checkUid: string | null;
  /** PREFLIGHT only. */
  lineCount: number | null;
  sourceLabel: string;
}

export interface InvoiceListPage {
  items: InvoiceListItem[];
  total: number;
  limit: number;
  offset: number;
}
