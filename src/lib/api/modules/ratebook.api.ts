import { apiClient } from "@/lib/api/client";
import type {
  AddApprovedTimekeeperInput, ApprovedTimekeeper, EndApprovedTimekeeperInput, ReplaceTimekeeperIdInput, ReplaceTimekeeperIdResponse,
} from "@/modules/commercial-billing/ratebook.types";
import type {
  AgreementInput, EngagementAwaitingImport, RateImportColumns, RateImportInput, RateImportPreview, RateImportResult, RateResolutionPreview, RateResolutionQuery, RateTerm, RateTermInput,
  RatebookAgreement, RatebookHistoryEvent,
} from "@/modules/commercial-billing/ratebook.types";

import type { GradeLabel } from "@/modules/commercial-billing/gradeLabels";

const AGREEMENTS = "/api/v1/ratebook/agreements";
const agreementPath = (uid: string) => `${AGREEMENTS}/${encodeURIComponent(uid)}`;

export async function listAgreements(signal?: AbortSignal) {
  return (await apiClient.get<RatebookAgreement[]>(AGREEMENTS, { signal })).data;
}

/** The agreements that came out of one negotiation, or belong to one client, newest version first. */
export async function listAgreementsFor(filter: { negotiationUid?: string; clientProfileUid?: string }, signal?: AbortSignal) {
  return (await apiClient.get<RatebookAgreement[]>(AGREEMENTS, { params: filter, signal })).data;
}

export async function getAgreement(uid: string, signal?: AbortSignal) {
  return (await apiClient.get<RatebookAgreement>(agreementPath(uid), { signal })).data;
}

export async function getAgreementHistory(uid: string, signal?: AbortSignal) {
  return (await apiClient.get<RatebookHistoryEvent[]>(`${agreementPath(uid)}/history`, { signal })).data;
}

export async function saveAgreement(input: AgreementInput, uid?: string) {
  const response = uid
    ? await apiClient.put<RatebookAgreement>(agreementPath(uid), input)
    : await apiClient.post<RatebookAgreement>(AGREEMENTS, input);
  return response.data;
}

export async function listRatebookGrades(signal?: AbortSignal) {
  return (await apiClient.get<GradeLabel[]>("/api/v1/ratebook/grades", { signal })).data;
}

export async function listEngagementsAwaitingImport(signal?: AbortSignal) {
  return (await apiClient.get<EngagementAwaitingImport[]>(`${AGREEMENTS}/from-engagement/awaiting-import`, { signal })).data;
}

export async function importAgreement(negotiationUid: string) {
  return (await apiClient.post<RatebookAgreement>(`${AGREEMENTS}/from-engagement/${encodeURIComponent(negotiationUid)}`)).data;
}

export async function agree(uid: string) {
  return (await apiClient.post<RatebookAgreement>(`${agreementPath(uid)}/agree`)).data;
}

export async function returnToDraft(uid: string) {
  return (await apiClient.post<RatebookAgreement>(`${agreementPath(uid)}/return-to-draft`)).data;
}

export async function activate(uid: string, reason: string, clientHasNoGuidelines = false) {
  const body = reason || clientHasNoGuidelines ? { ...(reason ? { reason } : {}), ...(clientHasNoGuidelines ? { clientHasNoGuidelines } : {}) } : undefined;
  return (await apiClient.post<RatebookAgreement>(`${agreementPath(uid)}/activate`, body)).data;
}

export async function amend(uid: string) {
  return (await apiClient.post<RatebookAgreement>(`${agreementPath(uid)}/amend`)).data;
}

/** REQ-030: withdraws a proposed or agreed agreement; a reason is required. */
export async function withdraw(uid: string, reason: string) {
  return (await apiClient.post<RatebookAgreement>(`${agreementPath(uid)}/withdraw`, { reason })).data;
}

const timekeepersPath = (agreementUid: string) => `${agreementPath(agreementUid)}/timekeepers`;
const timekeeperPath = (agreementUid: string, uid: string) => `${timekeepersPath(agreementUid)}/${encodeURIComponent(uid)}`;

export interface TimekeeperImportResult {
  agreementUid: string;
  fileName: string;
  format: string;
  imported: boolean;
  rowsRead: number;
  additions: { rowNumber: number; timekeeperId: string; displayName: string | null; grade: string | null; sourceLevel: string | null; effectiveFrom: string; effectiveTo: string | null }[];
  matches: { rowNumber: number; timekeeperId: string; sourceLevel: string | null; grade: string | null; note: string }[];
  rejections: { rowNumber: number; timekeeperId: string | null; reason: string }[];
  discrepancies: { rowNumber: number; timekeeperId: string; exportRate: number; agreedRate: number }[];
  sourceReference: string | null;
  gapResolved: boolean;
}

export interface RecordedCoverageGap {
  uid: string;
  scope: string;
  scopeUid: string;
  code: string;
  label: string;
  firstSeenAt: string;
  lastSeenAt: string;
  reason: string;
  acceptedReason: string | null;
  acceptedBy: string | null;
  acceptedAt: string | null;
  resolvedAt: string | null;
  resolvedBy: string | null;
  resolutionSource: string | null;
}

/** Preview and import use the same file. Only the confirmed request writes records. */
export async function importApprovedTimekeepers(agreementUid: string, file: File, dryRun: boolean) {
  const body = new FormData();
  body.set("file", file);
  return (await apiClient.postForm<TimekeeperImportResult>(`${timekeepersPath(agreementUid)}/import?dryRun=${dryRun}`, body)).data;
}

export async function listAgreementCoverageGaps(agreementUid: string, signal?: AbortSignal) {
  return (await apiClient.get<RecordedCoverageGap[]>(`${timekeepersPath(agreementUid)}/coverage-gaps`, { signal })).data;
}

/** Dated approval records. With `asOf` (YYYY-MM-DD) only the records effective that day are returned. */
export async function listApprovedTimekeepers(agreementUid: string, asOf?: string, signal?: AbortSignal) {
  return (await apiClient.get<ApprovedTimekeeper[]>(timekeepersPath(agreementUid), { params: asOf ? { asOf } : undefined, signal })).data;
}

export async function addApprovedTimekeeper(agreementUid: string, body: AddApprovedTimekeeperInput) {
  return (await apiClient.post<ApprovedTimekeeper>(timekeepersPath(agreementUid), body)).data;
}

export async function endApprovedTimekeeper(agreementUid: string, uid: string, body: EndApprovedTimekeeperInput) {
  return (await apiClient.post<ApprovedTimekeeper>(`${timekeeperPath(agreementUid, uid)}/end`, body)).data;
}

export async function replaceApprovedTimekeeperId(agreementUid: string, uid: string, body: ReplaceTimekeeperIdInput) {
  return (await apiClient.post<ReplaceTimekeeperIdResponse>(`${timekeeperPath(agreementUid, uid)}/replace-id`, body)).data;
}

const rateTermsPath = (agreementUid: string) => `${agreementPath(agreementUid)}/rate-terms`;

/** R02 matter overrides and agreed discounts of one agreement version. */
export async function listRateTerms(agreementUid: string, signal?: AbortSignal) {
  return (await apiClient.get<RateTerm[]>(rateTermsPath(agreementUid), { signal })).data;
}

/** Adds a draft rate term; the agreement must be PROPOSED (400 on overlap or invalid shape, 409 otherwise). */
export async function addRateTerm(agreementUid: string, body: RateTermInput) {
  return (await apiClient.post<RateTerm>(rateTermsPath(agreementUid), body)).data;
}

export async function removeRateTerm(agreementUid: string, termUid: string) {
  return (await apiClient.delete<RateTerm>(`${rateTermsPath(agreementUid)}/${encodeURIComponent(termUid)}`)).data;
}

/** Explains which Ratebook rate applies to a line (applied layer, every candidate, proposed context). */
export async function resolveRate(query: RateResolutionQuery, signal?: AbortSignal) {
  const params: Record<string, string> = {
    clientProfileUid: query.clientProfileUid,
    matterReference: query.matterReference,
    serviceDate: query.serviceDate,
    currency: query.currency,
  };
  if (query.timekeeperId) params.timekeeperId = query.timekeeperId;
  if (query.grade) params.grade = query.grade;
  return (await apiClient.get<RateResolutionPreview>("/api/v1/ratebook/rate-resolution", { params, signal })).data;
}

const RATE_IMPORTS ="/api/v1/ratebook/imports";

function rateImportBody(input: RateImportInput, file: File) {
  const body = new FormData();
  body.set("file", file);
  body.set("clientProfileUid", input.clientProfileUid);
  body.set("currency", input.currency);
  body.set("effectiveFrom", input.effectiveFrom);
  if (input.effectiveTo) body.set("effectiveTo", input.effectiveTo);
  if (input.matterReference) body.set("matterReference", input.matterReference);
  if (input.externalClientNumber) body.set("externalClientNumber", input.externalClientNumber);
  if (input.columnMapping && Object.keys(input.columnMapping).length) body.set("columnMapping", JSON.stringify(input.columnMapping));
  return body;
}

/** Reads the headers of a CSV or XLSX rate file and suggests a column mapping. Nothing is stored. */
export async function readRateImportColumns(file: File) {
  const body = new FormData();
  body.set("file", file);
  return (await apiClient.postForm<RateImportColumns>(`${RATE_IMPORTS}/columns`, body)).data;
}

/** Validates a rate schedule (CSV or XLSX) with the chosen column mapping. Nothing is stored. */
export async function previewRateImport(input: RateImportInput, file: File) {
  return (await apiClient.postForm<RateImportPreview>(`${RATE_IMPORTS}/preview`, rateImportBody(input, file))).data;
}

/** Imports the previewed file and mapping as a PROPOSED draft; `expectedDigest` is the digest the preview returned. */
export async function commitRateImport(input: RateImportInput, file: File, expectedDigest: string) {
  const body = rateImportBody(input, file);
  body.set("expectedDigest", expectedDigest);
  return (await apiClient.postForm<RateImportResult>(RATE_IMPORTS, body)).data;
}

/* ---------- R01 duplicate clients (D-77) ---------- */

export type DuplicateReasonCode = "SAME_NAME" | "SHARED_IDENTIFIER";
export type DuplicateDecisionType = "NOT_DUPLICATE" | "DUPLICATE";
export interface DuplicateClientRef { uid: string; name: string }
export interface DuplicateReason { code: DuplicateReasonCode; detail: string }
export interface DuplicateCandidate { clientA: DuplicateClientRef; clientB: DuplicateClientRef; reasons: DuplicateReason[] }
export interface DuplicateDecisionInput {
  clientA: string;
  clientB: string;
  decision: DuplicateDecisionType;
  survivorUid?: string;
  reason: string;
}
export interface DuplicateDecision {
  uid: string;
  clientA: string;
  clientB: string;
  decision: DuplicateDecisionType;
  survivorUid: string | null;
  mergedUid: string | null;
  reason: string;
  decidedBy: string;
  decidedAt: string;
}

const CLIENT_DUPLICATES = "/api/v1/ratebook/client-coverage/duplicates";

/** Pairs of firm clients that may be the same organisation; decided and merged clients are left out. */
export async function listDuplicateClients(signal?: AbortSignal) {
  return (await apiClient.get<DuplicateCandidate[]>(CLIENT_DUPLICATES, { signal })).data;
}

/** Records a final, append-only decision on a pair. DUPLICATE needs the surviving client. */
export async function decideDuplicateClients(input: DuplicateDecisionInput) {
  return (await apiClient.post<DuplicateDecision>(`${CLIENT_DUPLICATES}/decisions`, input)).data;
}
/** PTP-3.11: agreements agreed but not yet live, and how long agreements take to go live. */
export interface AgreedNotLiveItem {
  agreementUid: string;
  clientProfileUid: string;
  clientName: string | null;
  version: number;
  currency: string;
  matterReference: string | null;
  externalClientNumber: string | null;
  source: string;
  amendment: boolean;
  agreedAt: string;
  agreedBy: string;
  daysWaiting: number;
  stuck: boolean;
  /** The matter's name from the engagement pack, when the agreement was imported from one. */
  matterTitle?: string | null;
}

export interface AgreedNotLiveReport {
  asOf: string;
  stuckAfterDays: number;
  waiting: number;
  stuck: number;
  oldestWaitingDays: number | null;
  items: AgreedNotLiveItem[];
  windowMonths: number;
  timeToLive: {
    activated: number;
    averageDays: number | null;
    medianDays: number | null;
    p90Days: number | null;
    maxDays: number | null;
  };
  byMonth: { month: string; activated: number; medianDays: number | null }[];
}

export async function getAgreedNotLiveReport(signal?: AbortSignal) {
  return (await apiClient.get<AgreedNotLiveReport>("/api/v1/ratebook/reports/agreed-not-live", { signal })).data;
}
