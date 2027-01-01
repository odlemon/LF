/** R23 billed-rate variance. Mirrors lysp-backend .lysp-docs/features/ratebook-billed-rate-variance.md. */

export type VarianceKind = "MATCH" | "OVER" | "UNDER" | "NO_AGREED_RATE" | "AMBIGUOUS" | "CURRENCY_MISMATCH";
export type DiscrepancyKind = Exclude<VarianceKind, "MATCH">;
export type ItemStatus = "OPEN" | "ASSIGNED" | "RESOLVED";
export type ItemEventType = "ASSIGNED" | "RESOLVED" | "REOPENED";
export type ResolutionKind = "CORRECTED_IN_PMS" | "AGREEMENT_AMENDED" | "ACCEPTED_AS_BILLED" | "WRITE_OFF";
export type SubjectType = "TIMEKEEPER" | "GRADE";

export interface ExtractLine {
  uid: string;
  runUid: string;
  lineNumber: number;
  sourceRowId: string;
  clientProfileUid: string;
  matterReference: string;
  timekeeperId: string | null;
  grade: string | null;
  serviceDate: string;
  hours: number;
  billedRate: number;
  currency: string;
  invoiceReference: string;
  resolutionStatus: string;
  kind: VarianceKind;
  agreedRate: number | null;
  billedAmount: number;
  agreedAmount: number | null;
  varianceAmount: number | null;
  agreementUid: string | null;
  agreementVersion: number | null;
  appliedLayer: string | null;
  explanation: string | null;
  itemUid: string | null;
  uploadedBy: string;
  uploadedAt: string;
  current: boolean;
}

export interface ExtractRun {
  uid: string;
  clientProfileUid: string;
  fileName: string | null;
  fileDigest: string;
  parserVersion: string;
  lineCount: number;
  uploadedBy: string;
  uploadedAt: string;
  kindCounts: Record<VarianceKind, number>;
  discrepancyCount: number;
  currencies: string[];
}

export interface ExtractRunDetail {
  run: ExtractRun;
  lines: ExtractLine[];
}

export interface DiscrepancyItem {
  uid: string;
  clientProfileUid: string;
  matterReference: string;
  subjectType: SubjectType;
  subject: string;
  kind: DiscrepancyKind;
  currency: string;
  status: ItemStatus;
  assigneeUid: string | null;
  resolution: ResolutionKind | null;
  resolvedBy: string | null;
  lineCount: number;
  restatedLineCount: number;
  hours: number;
  billedAmount: number;
  varianceAmount: number | null;
  invoiceCount: number;
  periodCount: number;
  recurring: boolean;
  firstServiceDate: string | null;
  lastServiceDate: string | null;
  uploadedBy: string[];
  createdAt: string;
  lastEventAt: string | null;
}

export interface ItemEvent {
  uid: string;
  type: ItemEventType;
  assigneeUid: string | null;
  resolution: ResolutionKind | null;
  agreementUid: string | null;
  reason: string | null;
  runUid: string | null;
  recordedBy: string;
  recordedAt: string;
}

export interface Recurrence {
  invoiceCount: number;
  periodCount: number;
  recurring: boolean;
  invoiceReferences: string[];
  periods: string[];
}

export interface DiscrepancyDetail {
  item: DiscrepancyItem;
  recurrence: Recurrence;
  lines: ExtractLine[];
  events: ItemEvent[];
}

export interface Assignee {
  uid: string;
  name: string;
}

export interface ResolveInput {
  resolution: ResolutionKind;
  agreementUid?: string | null;
  reason?: string | null;
}

export interface QueueQuery {
  clientProfileUid?: string;
  status?: ItemStatus | "";
  kind?: DiscrepancyKind | "";
  recurring?: "true" | "false" | "";
}

export type ExclusionReason = "UNVERIFIED" | "NO_LEDGER_RECORD" | "MISSING_EXTRACT" | "CURRENCY_MISMATCH" | "MIXED_CURRENCY" | "AMBIGUOUS_RATES";

export interface ExcludedInvoice {
  invoiceReference: string;
  scope: "REALIZATION" | "VARIANCE";
  reason: ExclusionReason;
  detail: string;
}

export interface Confidence {
  level: "HIGH" | "MEDIUM" | "LOW" | "NONE" | "UNAVAILABLE";
  ledgerInvoices: number;
  ledgerReconciled: number;
  confidenceExplanation: string;
  invoicesInScope: number;
  invoicesIncluded: number;
  invoicesExcluded: number;
  linesTotal: number;
  linesWithAgreedRate: number;
  exclusionCounts: Partial<Record<ExclusionReason, number>>;
  excluded: ExcludedInvoice[];
}

export interface CurrencyMeasures {
  currency: string;
  billed: number;
  billedWithAgreedRate: number;
  agreedEquivalent: number;
  variance: number;
  overBilled: number;
  underBilled: number;
  ledgerBilled: number;
  reductionsByKind: Record<string, number>;
  reductions: number;
  writeOffs: number;
  paidNet: number | null;
  realization: number | null;
  realizationBasis: string;
  confidence: Confidence;
}

export interface VolumeTierProgress {
  programUid: string;
  currency: string;
  periodStart: string | null;
  periodEnd: string | null;
  cumulativeSpend: number;
  currentTierName: string | null;
  currentDiscountPct: number;
  nextTierName: string | null;
  nextThreshold: number | null;
  remainingToNext: number | null;
  progressToNextPercent: number | null;
  withheldNote?: string | null;
}

export interface MeasuresResponse {
  clientProfileUid: string;
  matterReference: string | null;
  from: string | null;
  to: string | null;
  currencies: CurrencyMeasures[];
  volumeTiers: VolumeTierProgress[];
  volumeTierNote: string;
  calculatedAt: string;
}

export interface MeasuresQuery {
  clientProfileUid: string;
  matterReference?: string;
  from?: string;
  to?: string;
}
