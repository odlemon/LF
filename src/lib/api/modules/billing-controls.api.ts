import { apiClient } from "@/lib/api/client";

/* REQ-047/048/049/021 (Ratebook) and REQ-094/097/098/101/110 (Preflight) controls. */

export type RatebookView = "FULL" | "CARD" | "SUMMARY";

export interface RatebookLookup {
  clientProfileUid: string;
  clientName: string | null;
  view: RatebookView;
  strategic: boolean;
  g30: boolean;
  routedToPricing: boolean;
  message: string | null;
  pricingRequest: { clientProfileUid: string; clientName: string | null; title: string } | null;
  agreements: {
    agreementUid: string;
    version: number;
    status: string;
    currency: string;
    matterReference: string | null;
    effectiveFrom: string | null;
    effectiveTo: string | null;
    gradeRates: Record<string, number>;
    timekeeperRates: Record<string, number>;
  }[];
}

export interface RenewalTask {
  uid: string;
  agreementUid: string;
  clientProfileUid: string;
  clientName: string | null;
  window: "SIX_MONTHS" | "THREE_MONTHS";
  effectiveTo: string;
  daysToExpiry: number;
  raisedOn: string;
  status: string;
  completedBy: string | null;
  completedAt: string | null;
}

export interface LetterReading {
  sourceFormat: string;
  currency: string | null;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  matterReference: string | null;
  gradeRates: Record<string, number>;
  evidence: { field: string; value: string; line: string }[];
  notFound: string[];
  warnings: string[];
  /** D-71: Lysp's suggested firm grade for each letter grade; basis is REMEMBERED, CODE, NAME, WORDS or null. */
  gradeMapping: { letterGrade: string; suggestedCode: string | null; suggestedName: string | null; basis: string | null }[];
  firmGrades: { code: string; name: string }[];
  draft: { agreementUid: string; status: string } | null;
}

/** D-70: what re-checking the bills in one rejection log did. */
export interface RejectionRecheck {
  uid: string;
  invoicesInLog: number;
  rechecked: number;
  withoutStoredCheck: number;
  needsFile: number;
  failed: number;
  newVerdicts: Record<string, number>;
  newCheckUids: string[];
}

export interface RejectionImport {
  uid: string;
  sourceFormat: string;
  rowCount: number;
  matchedClientCount: number;
  importedBy: string;
  importedAt: string;
}

export interface CountRow {
  key: string;
  label: string;
  rejected: number;
  reduced: number;
}

export interface RejectionCoverage {
  clientProfileUid: string | null;
  rows: number;
  byGroup: Record<"CAUGHT" | "CATCHABLE" | "NOT_PREVENTABLE" | "NOT_CLASSIFIED", number>;
  byCheck: CountRow[];
  byReason: CountRow[];
  byVendor: CountRow[];
  classificationNote: string | null;
}

export interface BaselineRow {
  clientProfileUid: string;
  clientName: string | null;
  month: string;
  bills: number;
  rejected: number;
  reduced: number;
  rejectionsPer100: number;
}

export interface ClientNotice {
  uid: string;
  clientProfileUid: string;
  noticeType: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  detail: string | null;
  matterReference: string | null;
  sourceNote: string;
  status: "DRAFT" | "PUBLISHED" | "WITHDRAWN";
  createdBy: string;
  publishedBy: string | null;
}

export interface NoticeRequest {
  noticeType: string;
  effectiveFrom: string;
  effectiveTo?: string;
  detail?: string;
  matterReference?: string;
  sourceNote: string;
}

export interface RuleScore {
  code: string;
  title: string;
  flagged: number;
  confirmed: number;
  falseAlarms: number;
  missed: number;
  precisionPercent: number | null;
  keepsMissing: boolean;
}

export interface Scorecard {
  from: string;
  to: string;
  decidedInvoices: number;
  readyThenRejected: number;
  rules: RuleScore[];
  coverageGaps?: { code: string; title: string; invoices: number }[];
}

export interface PairedPdfComparison {
  uid: string;
  checkUid: string;
  status: "MATCHED" | "DIFFERENCES" | "NO_TEXT" | "INCOMPLETE";
  holdsBill: boolean;
  fields: { field: string; inFile: string | null; inPdf: string | null; result: string }[];
  differingFields: string[];
  missingFields: string[];
  message: string | null;
  comparedAt: string;
  taxEvidence?: { clientTaxId: string; firmTaxId: string; basis: string; sourceQuote: string } | null;
}

export interface RiskRow {
  rowKey: string;
  outcome: string;
  clauseRef: string | null;
  heading: string | null;
  page: number;
  quote: string;
  topic: string | null;
  positionStatement: string | null;
  severity: string | null;
  why: string | null;
  suggestedResponse: string | null;
  dismissed: boolean;
  dismissalReason: string | null;
}

export interface RiskRegister {
  runUid: string;
  clientProfileUid: string;
  label: string;
  clausesRead: number;
  positions: number;
  openDepartures: number;
  departures: RiskRow[];
  notCompared: RiskRow[];
  within: RiskRow[];
  aiStatus: string | null;
}

const RB = "/api/v1/ratebook";
const PF = "/api/v1/preflight";

export const lookupRates = async (clientProfileUid: string, signal?: AbortSignal) =>
  (await apiClient.get<RatebookLookup>(`${RB}/lookup`, { params: { clientProfileUid }, signal })).data;

export interface RoutingSetting {
  routeStrategic: boolean;
  routeG30: boolean;
  strategicLabel: string;
  groupLabel: string;
  teamName: string;
  /** Generated from the setting, so it always matches the rule. */
  sentence: string;
  updatedBy: string | null;
  updatedAt: string | null;
}

export const getRoutingSetting = async (signal?: AbortSignal) =>
  (await apiClient.get<RoutingSetting>(`${RB}/routing-setting`, { signal })).data;

export const saveRoutingSetting = async (body: Pick<RoutingSetting, "routeStrategic" | "routeG30" | "teamName" | "strategicLabel" | "groupLabel">) =>
  (await apiClient.put<RoutingSetting>(`${RB}/routing-setting`, body)).data;

export interface ClientRateAccess {
  clientProfileUid: string;
  strategic: boolean;
  g30: boolean;
  actingPartners: { userUid: string; name: string | null; relationshipPartner: boolean }[];
  updatedBy: string | null;
  updatedAt: string | null;
}

export const getClientRateAccess = async (clientProfileUid: string, signal?: AbortSignal) =>
  (await apiClient.get<ClientRateAccess>(`${RB}/client-access/${encodeURIComponent(clientProfileUid)}`, { signal })).data;

export const saveClientRateAccess = async (clientProfileUid: string, body: { strategic: boolean; g30: boolean; actingPartnerUserUids: string[]; relationshipPartnerUserUid?: string | null }) =>
  (await apiClient.put<ClientRateAccess>(`${RB}/client-access/${encodeURIComponent(clientProfileUid)}`, body)).data;

export const listRenewals = async (status: "OPEN" | "DONE" | "ALL", signal?: AbortSignal) =>
  (await apiClient.get<RenewalTask[]>(`${RB}/renewals`, { params: { status }, signal })).data;

export const completeRenewal = async (uid: string) =>
  (await apiClient.post<RenewalTask>(`${RB}/renewals/${encodeURIComponent(uid)}/complete`)).data;

/** `gradeMapping` (letter grade -> firm grade code) is required when `create` is true (D-71). */
export async function readEngagementLetter(file: File, clientProfileUid: string, create: boolean,
  gradeMapping?: Record<string, string>) {
  const form = new FormData();
  form.append("file", file);
  form.append("clientProfileUid", clientProfileUid);
  form.append("create", String(create));
  if (gradeMapping) form.append("gradeMapping", JSON.stringify(gradeMapping));
  return (await apiClient.post<LetterReading>(`${RB}/letter-reading`, form)).data;
}

export const recheckRejectionLog = async (uid: string) =>
  (await apiClient.post<RejectionRecheck>(`${PF}/rejection-logs/${encodeURIComponent(uid)}/recheck`)).data;

export async function importRejectionLog(file: File, remap?: string) {
  const form = new FormData();
  form.append("file", file);
  if (remap) form.append("mapping", remap);
  return (await apiClient.postForm<RejectionImport>(`${PF}/rejection-logs`, form)).data;
}

export const listRejectionLogs = async (signal?: AbortSignal) =>
  (await apiClient.get<RejectionImport[]>(`${PF}/rejection-logs`, { signal })).data;

export interface RejectionRow {
  rowNumber: number;
  invoiceReference: string;
  outcome: string;
  reasonText: string | null;
  reasonCode: string | null;
  vendor: string | null;
  findingCode: string | null;
  group: "CAUGHT" | "CATCHABLE" | "NOT_PREVENTABLE" | "NOT_CLASSIFIED";
  groupNote: string | null;
  matchedCheckUid: string | null;
  matchedRevision: number | null;
}

export const getRejectionRows = async (uid: string, signal?: AbortSignal) =>
  (await apiClient.get<RejectionRow[]>(`${PF}/rejection-logs/${encodeURIComponent(uid)}/rows`, { signal })).data;

export const deleteRejectionLog = async (uid: string) =>
  apiClient.delete(`${PF}/rejection-logs/${encodeURIComponent(uid)}`);

export const getRejectionCoverage = async (clientProfileUid: string | undefined, signal?: AbortSignal) =>
  (await apiClient.get<RejectionCoverage>(`${PF}/rejection-logs/coverage`, {
    params: clientProfileUid ? { clientProfileUid } : {},
    signal,
  })).data;

export const getRejectionBaseline = async (clientProfileUid: string | undefined, signal?: AbortSignal) =>
  (await apiClient.get<BaselineRow[]>(`${PF}/rejection-logs/baseline`, {
    params: clientProfileUid ? { clientProfileUid } : {},
    signal,
  })).data;

export const listNotices = async (clientProfileUid: string, signal?: AbortSignal) =>
  (await apiClient.get<ClientNotice[]>(`${PF}/clients/${encodeURIComponent(clientProfileUid)}/notices`, { signal })).data;

export const draftNotice = async (clientProfileUid: string, body: NoticeRequest) =>
  (await apiClient.post<ClientNotice>(`${PF}/clients/${encodeURIComponent(clientProfileUid)}/notices`, body)).data;

export const publishNotice = async (uid: string) =>
  (await apiClient.post<ClientNotice>(`${PF}/notices/${encodeURIComponent(uid)}/publish`)).data;

export const withdrawNotice = async (uid: string) =>
  (await apiClient.post<ClientNotice>(`${PF}/notices/${encodeURIComponent(uid)}/withdraw`)).data;

export const getRuleScorecard = async (clientProfileUid: string | undefined, signal?: AbortSignal) =>
  (await apiClient.get<Scorecard>(`${PF}/reports/rule-scorecard`, {
    params: clientProfileUid ? { clientProfileUid } : {},
    signal,
  })).data;

export async function comparePairedPdf(checkUid: string, file: File) {
  const form = new FormData();
  form.append("file", file);
  return (await apiClient.postForm<PairedPdfComparison>(`${PF}/checks/${encodeURIComponent(checkUid)}/paired-pdf`, form)).data;
}

/** The latest comparison of a check (field names only, no values), or null when none was made. */
export async function getPairedPdf(checkUid: string, signal?: AbortSignal) {
  const response = await apiClient.get<PairedPdfComparison | "">(`${PF}/checks/${encodeURIComponent(checkUid)}/paired-pdf`, { signal });
  return response.status === 204 || !response.data ? null : response.data;
}

export const restoreRiskRow = async (runUid: string, rowKey: string) =>
  apiClient.post(`${PF}/guideline-ingestion-runs/${encodeURIComponent(runUid)}/risk-register/${rowKey}/restore`);

export const getRiskRegister = async (runUid: string, signal?: AbortSignal) =>
  (await apiClient.get<RiskRegister>(`${PF}/guideline-ingestion-runs/${encodeURIComponent(runUid)}/risk-register`, { signal })).data;

export const dismissRiskRow = async (runUid: string, rowKey: string, reason: string) =>
  apiClient.post(`${PF}/guideline-ingestion-runs/${encodeURIComponent(runUid)}/risk-register/${rowKey}/dismiss`, { reason });
