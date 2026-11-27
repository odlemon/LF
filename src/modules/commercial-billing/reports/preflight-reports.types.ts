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

export interface AssociatedFinding { code: string; label: string; rejectedInvoices: number; reducedInvoices: number }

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
}

export interface ReportQuery {
  from?: string;
  to?: string;
  clientProfileUid?: string;
  platform?: string;
  billerUid?: string;
  groupBy: ReportGroupBy;
}
