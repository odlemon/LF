/** Preflight reports (R20). Mirrors PreflightReportModels on the backend. */

/** RECORDED: stored facts (outcome events, check history, partner rulings). ESTIMATE: derived from findings. */
export type ReportBasis = "RECORDED" | "ESTIMATE";
export type ReportGroupBy = "CLIENT" | "PLATFORM" | "BILLER";

export interface ReportFilter {
  from: string | null;
  to: string | null;
  clientProfileUid: string | null;
  platform: string | null;
  billerUid: string | null;
  groupBy: ReportGroupBy;
}

export interface ReportOption { value: string; label: string }

export interface AmountByCurrency { currency: string; amount: number }

/** count of n; percent is null when n is below minimumSample. */
export interface ReportRate { basis: ReportBasis; n: number; count: number; percent: number | null; sufficient: boolean }

export interface ReportDuration { basis: ReportBasis; n: number; medianDays: number | null; p90Days: number | null; sufficient: boolean }

export interface ReportGroupRow {
  key: string;
  label: string;
  invoicesChecked: number;
  decidedInvoices: number;
  firstPassAcceptance: ReportRate;
  checkToLatestCheck: ReportDuration;
  checkToOutcome: ReportDuration;
  rejectedInvoices: number;
  reducedInvoices: number;
  rejectionRate: ReportRate;
  reductionRate: ReportRate;
  /** RECORDED reduction amounts from REDUCED events. */
  recordedReductions: AmountByCurrency[];
  /** ESTIMATE: potential exposure flagged by findings on the latest revision. */
  estimatedExposure: AmountByCurrency[];
  /** RECORDED firm write-downs and write-offs (kept apart from client reductions). */
  writeDowns: AmountByCurrency[];
  /** RECORDED: first submission to last payment, paid invoices with no reversal or refund. */
  daysToCash: ReportDuration;
  /** D22: the same decided invoices split per currency (nothing converted). */
  firstPassByCurrency?: { currency: string; decided: number; accepted: number; firstPassAcceptance?: ReportRate }[];
  currencyNote?: string | null;
  /** D-103: the one currency the first-pass figure is for, its label ("USD, n=4") and the server's too-few message. */
  firstPassCurrency?: string | null;
  firstPassLabel?: string | null;
  firstPassMessage?: string | null;
}

export interface ReportOutcomeTotals {
  basis: ReportBasis;
  decidedInvoices: number;
  rejectionEvents: number;
  rejectedInvoices: number;
  reductionEvents: number;
  reducedInvoices: number;
  reductionAmounts: AmountByCurrency[];
}

export interface AssociatedFinding {
  code: string;
  label: string;
  ruleUid?: string | null;
  ruleLabel?: string | null;
  rejectedInvoices: number;
  reducedInvoices: number;
}

export interface ReportReasons {
  recorded: ReportOutcomeTotals;
  associationBasis: ReportBasis;
  associatedFindings: AssociatedFinding[];
}

export interface ReportTheme {
  code: string;
  label: string;
  ruleUid: string | null;
  ruleLabel: string | null;
  invoices: number;
  holdInvoices: number;
  reviewInvoices: number;
  firstRevisionInvoices: number;
  openOnLatestInvoices: number;
  estimatedExposure: AmountByCurrency[];
  partnerVerifiedCompliant: number;
  partnerNotCompliant: number;
}

export interface PreflightReport {
  filter: ReportFilter;
  minimumSample: number;
  truncated: boolean;
  invoiceLimit: number;
  options: { clients: ReportOption[]; platforms: ReportOption[]; billers: ReportOption[] };
  overall: ReportGroupRow;
  groups: ReportGroupRow[];
  reasons: ReportReasons;
  themes: ReportTheme[];
  generatedAt: string;
  /** D-103: the entities a client filter covers, and the note naming them. */
  scope?: { entities?: { uid: string; name: string }[]; group?: boolean; note?: string | null; restricted?: boolean } | null;
  scopeNote?: string | null;
}

export interface ReportQuery {
  from?: string;
  to?: string;
  clientProfileUid?: string;
  platform?: string;
  billerUid?: string;
  groupBy: ReportGroupBy;
}

/** PTP-6.10: one headline metric in both windows. Null values mean too few invoices. */
export interface MetricChange {
  metric: "FIRST_PASS_ACCEPTANCE" | "REJECTION_RATE" | "REDUCTION_RATE" | "CYCLE_TIME" | "DAYS_TO_CASH";
  label: string;
  unit: "PERCENT" | "DAYS";
  baseline: number | null;
  comparison: number | null;
  change: number | null;
  better: "HIGHER" | "LOWER";
  improved: boolean | null;
}

export interface BeforeAfterReport {
  baselineFrom: string;
  baselineTo: string;
  comparisonFrom: string;
  comparisonTo: string;
  /** True when Lysp chose the windows: the first 90 days of Preflight against the latest 90. */
  defaultWindows: boolean;
  clientProfileUid: string | null;
  platform: string | null;
  baseline: ReportGroupRow;
  comparison: ReportGroupRow;
  changes: MetricChange[];
  minimumSample: number;
  generatedAt: string;
}

export interface BeforeAfterQuery {
  baselineFrom?: string;
  baselineTo?: string;
  comparisonFrom?: string;
  comparisonTo?: string;
  clientProfileUid?: string;
  platform?: string;
}
