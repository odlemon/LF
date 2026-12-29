import { apiClient } from "@/lib/api/client";

/** Stage 6 "learn and feed back": measured outcomes, draft-bill rate disparities and learned rule suggestions. */

function compact<T extends object>(query: T) {
  return Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined && value !== null && value !== ""));
}

export type MeasuredConfidence = "HIGH" | "MEDIUM" | "LOW" | "NONE" | "UNAVAILABLE";

export interface MeasuredRow {
  clientProfileUid: string | null;
  clientName: string | null;
  period: string | null;
  currency: string;
  billed: number;
  clientReductions: number;
  writeDowns: number;
  writeOffs: number;
  reconciledBilled: number;
  paidNet: number | null;
  measuredRealisation: number | null;
  leakage: number | null;
  firstPassAcceptancePct: number | null;
  medianDaysToCash: number | null;
  completeness: {
    invoices: number;
    reconciledInvoices: number;
    unverifiedInvoices: number;
    missingBilled: number;
    decidedInvoices: number;
    paidInvoices: number;
    unverifiedPaymentInvoices?: number;
    confidence: MeasuredConfidence;
    confidenceExplanation: string;
  };
  /** D-103: the server's too-few wording for the figure that is withheld. */
  firstPassMessage?: string | null;
  realisationMessage?: string | null;
}

export interface MeasuredOutcomes {
  label: string;
  projectedLabel: string;
  basis: string;
  available: boolean;
  from: string | null;
  to: string | null;
  granularity: "MONTH" | "QUARTER";
  minimumSample: number;
  truncated: boolean;
  totalsByCurrency: MeasuredRow[];
  rows: MeasuredRow[];
  generatedAt: string;
  currencies?: string[];
  currencyNote?: string | null;
  scope?: { entities?: { uid: string; name: string }[]; group?: boolean; note?: string | null; restricted?: boolean } | null;
  scopeNote?: string | null;
  tooFewMessage?: string | null;
}

export async function getMeasuredOutcomes(
  query: { from?: string; to?: string; clientProfileUid?: string; granularity?: "MONTH" | "QUARTER" },
  signal?: AbortSignal,
) {
  return (await apiClient.get<MeasuredOutcomes>("/api/v1/analytics/measured-outcomes", { params: compact(query), signal })).data;
}

export interface DraftDisparity {
  key: string;
  source: string;
  sourceLabel: string;
  clientProfileUid: string;
  matterReference: string | null;
  subjectType: "TIMEKEEPER" | "GRADE";
  subject: string;
  kind: "OVER" | "UNDER";
  currency: string;
  lineCount: number;
  invoiceCount: number;
  recurring: boolean;
  invoiceReferences: string[];
  firstServiceDate: string | null;
  lastServiceDate: string | null;
  billedRate: number | null;
  agreedRate: number | null;
  varianceAmount: number | null;
  latestCheckAt: string | null;
  checkUids: string[];
}

export interface DraftDisparities {
  source: string;
  sourceLabel: string;
  items: DraftDisparity[];
  deduplicatedAgainstPms: number;
  checkLimit: number;
  note: string;
}

export async function listPreflightDisparities(clientProfileUid?: string, signal?: AbortSignal) {
  return (await apiClient.get<DraftDisparities>("/api/v1/ratebook/rate-variance/preflight-disparities", {
    params: compact({ clientProfileUid }), signal,
  })).data;
}

export type LearnedSource = "LEDGER_REJECTION" | "LEDGER_REDUCTION" | "FINDING_ON_OUTCOME" | "RECURRING_DISCREPANCY";

export interface LearnedSuggestion {
  key: string;
  source: LearnedSource;
  code: string;
  title: string;
  rationale: string;
  invoiceCount: number;
  invoiceReferences: string[];
  proposedRule: { kind: string; sourceDocumentReference: string; sourceClause: string };
}

export interface LearnedSuggestions {
  clientProfileUid: string;
  from: string;
  to: string;
  minimumInvoices: number;
  suggestions: LearnedSuggestion[];
  decidedCount: number;
  truncated: boolean;
}

const LEARNED = "/api/v1/preflight/learned-suggestions";

export async function listLearnedSuggestions(clientProfileUid: string, signal?: AbortSignal) {
  return (await apiClient.get<LearnedSuggestions>(LEARNED, { params: { clientProfileUid }, signal })).data;
}

export async function acceptLearnedSuggestion(clientProfileUid: string, key: string) {
  return (await apiClient.post<{ key: string; action: string; guidelineUid: string | null }>(
    `${LEARNED}/${encodeURIComponent(key)}/accept`, {}, { params: { clientProfileUid } })).data;
}

export async function dismissLearnedSuggestion(clientProfileUid: string, key: string, reason?: string) {
  return (await apiClient.post<{ key: string; action: string }>(
    `${LEARNED}/${encodeURIComponent(key)}/dismiss`, { reason: reason || null }, { params: { clientProfileUid } })).data;
}
