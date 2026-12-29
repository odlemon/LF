import { apiClient } from "@/lib/api/client";
import type {
  ActionList, BatchDetail, BatchPage, DataHealth, RevisionDiff,
  AssignedReview, CheckPage, CreateExceptionDecision, CreateExceptionRequest, CheckSummary, CreateGuideline, CreateGuidelineRequest, CreateManualReviewRequest, CreateManualReviewDecision, CreateOutcome, Guideline, GuidelineRequest, ManualReviewEvidence,
  GuidelineCoverageGap, GuidelineRequestReminder, GuidelineRequestEvent, GuidelineSourceDocument, UpdateGuidelineRequest,
  CreateStandingException, StandingException,
  IdentityNamespace, InvoiceCheckDetail, InvoiceIdentityPreview, InvoiceUploadInput, Outcome, PreflightReviewer, PhaseBudgetSummary,
  ApprovePrebillApproval, CreatePrebillApproval, PrebillApprovalQueueItem, PrebillApprovalScope,
  InvoiceRequestLifecycle, NeedsReissue, InvoiceListPage, InvoiceListSource,
} from "@/modules/commercial-billing/preflight.types";

const GUIDELINES = "/api/v1/preflight/guidelines";
const GUIDELINE_REQUESTS = "/api/v1/preflight/guideline-requests";
const CHECKS = "/api/v1/preflight/checks";
const GUIDELINE_DOCUMENTS = "/api/v1/preflight/guideline-documents";
const IDENTITY_PREVIEW = "/api/v1/preflight/identity-preview";
const BATCHES = "/api/v1/preflight/batches";
const INVOICES = "/api/v1/preflight/invoices";

export async function listGuidelines(signal?: AbortSignal) {
  return (await apiClient.get<Guideline[]>(GUIDELINES, { signal })).data;
}

export async function createGuideline(input: CreateGuideline) {
  return (await apiClient.post<Guideline>(GUIDELINES, input)).data;
}

export async function publishGuideline(uid: string) {
  return (await apiClient.post<Guideline>(`${GUIDELINES}/${encodeURIComponent(uid)}/publish`)).data;
}

export async function listGuidelineRequests(signal?: AbortSignal) {
  return (await apiClient.get<GuidelineRequest[]>(GUIDELINE_REQUESTS, { signal })).data;
}

export async function listGuidelineRequestReminders(signal?: AbortSignal) {
  return (await apiClient.get<GuidelineRequestReminder[]>(`${GUIDELINE_REQUESTS}/reminders`, { signal })).data;
}

export async function listGuidelineCoverageGaps(signal?: AbortSignal) {
  return (await apiClient.get<GuidelineCoverageGap[]>(`${GUIDELINE_REQUESTS}/coverage-gaps`, { signal })).data;
}

export async function createGuidelineRequest(input: CreateGuidelineRequest) {
  return (await apiClient.post<GuidelineRequest>(GUIDELINE_REQUESTS, input)).data;
}

export async function updateGuidelineRequest(uid: string, input: UpdateGuidelineRequest) {
  return (await apiClient.post<GuidelineRequest>(`${GUIDELINE_REQUESTS}/${encodeURIComponent(uid)}/updates`, input)).data;
}

export async function linkGuidelineDraft(requestUid: string, guidelineUid: string) {
  return (await apiClient.post<GuidelineRequest>(`${GUIDELINE_REQUESTS}/${encodeURIComponent(requestUid)}/draft`, {
    guidelineUid,
  })).data;
}

export async function listGuidelineRequestEvents(uid: string, signal?: AbortSignal) {
  return (await apiClient.get<GuidelineRequestEvent[]>(`${GUIDELINE_REQUESTS}/${encodeURIComponent(uid)}/events`, { signal })).data;
}

export async function listGuidelineSourceDocuments(clientProfileUid: string, signal?: AbortSignal) {
  return (await apiClient.get<GuidelineSourceDocument[]>(GUIDELINE_DOCUMENTS, {
    params: { clientProfileUid }, signal,
  })).data;
}

export async function uploadGuidelineSourceDocument(clientProfileUid: string, file: File) {
  const body = new FormData();
  body.set("clientProfileUid", clientProfileUid);
  body.set("file", file);
  return (await apiClient.postForm<GuidelineSourceDocument>(GUIDELINE_DOCUMENTS, body)).data;
}

export async function downloadGuidelineSourceDocument(uid: string, clientProfileUid: string) {
  return (await apiClient.get<Blob>(`${GUIDELINE_DOCUMENTS}/${encodeURIComponent(uid)}/download`, {
    params: { clientProfileUid }, responseType: "blob",
  })).data;
}

export async function previewGuidelineSourcePage(uid: string, clientProfileUid: string, pageNumber: number) {
  return (await apiClient.get<Blob>(`${GUIDELINE_DOCUMENTS}/${encodeURIComponent(uid)}/pages/${pageNumber}/preview`, {
    params: { clientProfileUid }, responseType: "blob",
  })).data;
}

export async function downloadExpenseEvidenceDocument(uid: string, kind: "policy" | "approvals") {
  return (await apiClient.get<Blob>(`/api/v1/preflight/expense-evidence/${encodeURIComponent(uid)}/documents/${kind}`, {
    responseType: "blob",
  })).data;
}

export async function downloadPhaseBudgetSchedule(uid: string) {
  return (await apiClient.get<Blob>(`/api/v1/preflight/phase-budget-evidence/${encodeURIComponent(uid)}/documents/schedule`, {
    responseType: "blob",
  })).data;
}

export async function listChecks(params: { latestOnly: boolean; limit: number; offset: number; agreementUid?: string; clientProfileUid?: string }, signal?: AbortSignal) {
  return (await apiClient.get<CheckPage>(CHECKS, { params, signal })).data;
}

export async function getCheckSummary(signal?: AbortSignal) {
  return (await apiClient.get<CheckSummary>("/api/v1/preflight/summary", { signal })).data;
}

/** Every invoice: checked in Lysp (PREFLIGHT) and imported from Clio billing history (CLIO). */
export async function listInvoices(params: { source: InvoiceListSource; q?: string; status?: string; limit: number; offset: number }, signal?: AbortSignal) {
  return (await apiClient.get<InvoiceListPage>(INVOICES, { params, signal })).data;
}

export async function getCheck(uid: string, signal?: AbortSignal) {
  return (await apiClient.get<InvoiceCheckDetail>(`${CHECKS}/${encodeURIComponent(uid)}`, { signal })).data;
}

/** Returns only verified fee totals for the exact checked invoice revision; never returns source documents. */
export async function getPhaseBudgetSummary(checkUid: string, signal?: AbortSignal) {
  return (await apiClient.get<PhaseBudgetSummary>(`${CHECKS}/${encodeURIComponent(checkUid)}/phase-budget-summary`, { signal })).data;
}

export async function getRevisionDiff(uid: string, signal?: AbortSignal) {
  return (await apiClient.get<RevisionDiff>(`${CHECKS}/${encodeURIComponent(uid)}/revision-diff`, { signal })).data;
}

export async function getActionList(uid: string, signal?: AbortSignal) {
  return (await apiClient.get<ActionList>(`${CHECKS}/${encodeURIComponent(uid)}/action-list`, { signal })).data;
}

/** The open action items as CSV, with the server's file name when the browser may read Content-Disposition. */
export async function downloadActionListCsv(uid: string) {
  const response = await apiClient.get<Blob>(`${CHECKS}/${encodeURIComponent(uid)}/action-list.csv`, { responseType: "blob" });
  const disposition = String(response.headers?.["content-disposition"] ?? "");
  const fileName = /filename="?([^";]+)"?/i.exec(disposition)?.[1]?.trim() || null;
  return { blob: response.data, fileName };
}

export async function listPreflightReviewers(signal?: AbortSignal) {
  return (await apiClient.get<PreflightReviewer[]>("/api/v1/preflight/reviewers", { signal })).data;
}

export async function requestManualFindingReview(checkUid: string, input: CreateManualReviewRequest) {
  return (await apiClient.post<InvoiceCheckDetail>(`${CHECKS}/${encodeURIComponent(checkUid)}/manual-review-requests`, input)).data;
}

export async function uploadManualReviewEvidence(checkUid: string, findingKey: string, file: File) {
  const form = new FormData();
  form.append("findingKey", findingKey);
  form.append("file", file);
  return (await apiClient.post<ManualReviewEvidence>(
    `${CHECKS}/${encodeURIComponent(checkUid)}/manual-review-evidence`, form,
  )).data;
}

export async function downloadManualReviewEvidence(checkUid: string, fileUid: string) {
  return (await apiClient.get<Blob>(
    `${CHECKS}/${encodeURIComponent(checkUid)}/manual-review-evidence/${encodeURIComponent(fileUid)}`,
    { responseType: "blob" },
  )).data;
}

export async function decideManualFindingReview(checkUid: string, requestUid: string, input: CreateManualReviewDecision) {
  return (await apiClient.post<InvoiceCheckDetail>(`${CHECKS}/${encodeURIComponent(checkUid)}/manual-review-requests/${encodeURIComponent(requestUid)}/decision`, input)).data;
}

export async function withdrawManualFindingReview(checkUid: string, requestUid: string, reason: string) {
  return (await apiClient.post<InvoiceCheckDetail>(`${CHECKS}/${encodeURIComponent(checkUid)}/manual-review-requests/${encodeURIComponent(requestUid)}/withdrawal`, { reason })).data;
}

export async function requestFindingException(checkUid: string, input: CreateExceptionRequest) {
  return (await apiClient.post<InvoiceCheckDetail>(`${CHECKS}/${encodeURIComponent(checkUid)}/exception-requests`, input)).data;
}

export async function decideFindingException(checkUid: string, requestUid: string, input: CreateExceptionDecision) {
  return (await apiClient.post<InvoiceCheckDetail>(`${CHECKS}/${encodeURIComponent(checkUid)}/exception-requests/${encodeURIComponent(requestUid)}/decision`, input)).data;
}

export async function withdrawFindingException(checkUid: string, requestUid: string, reason: string) {
  return (await apiClient.post<InvoiceCheckDetail>(`${CHECKS}/${encodeURIComponent(checkUid)}/exception-requests/${encodeURIComponent(requestUid)}/withdrawal`, { reason })).data;
}

/* ---------- Standing partner exceptions (REQ-095) ---------- */

export async function listStandingExceptions(signal?: AbortSignal) {
  return (await apiClient.get<StandingException[]>("/api/v1/preflight/standing-exceptions", { signal })).data;
}

export async function listStandingExceptionEligibleCodes(signal?: AbortSignal) {
  return (await apiClient.get<string[]>("/api/v1/preflight/standing-exceptions/eligible-codes", { signal })).data;
}

export async function createStandingException(input: CreateStandingException) {
  return (await apiClient.post<StandingException>("/api/v1/preflight/standing-exceptions", input)).data;
}

export async function revokeStandingException(uid: string, reason: string) {
  return (await apiClient.post<StandingException>(`/api/v1/preflight/standing-exceptions/${encodeURIComponent(uid)}/revocation`, { reason })).data;
}

/* ---------- Requests across corrected revisions (R35) ---------- */

export async function getRequestLifecycle(checkUid: string, signal?: AbortSignal) {
  return (await apiClient.get<InvoiceRequestLifecycle>(`${CHECKS}/${encodeURIComponent(checkUid)}/request-lifecycle`, { signal })).data;
}

/** Reissues a stale request on the latest revision; omitted fields keep the stale request's reviewer and reason. */
export async function reissueRequest(checkUid: string, requestUid: string, input: { reviewerUid?: string; reason?: string } = {}) {
  return (await apiClient.post<InvoiceCheckDetail>(`${CHECKS}/${encodeURIComponent(checkUid)}/requests/${encodeURIComponent(requestUid)}/reissue`, input)).data;
}

export async function listRequestsNeedingReissue(signal?: AbortSignal) {
  return (await apiClient.get<NeedsReissue[]>("/api/v1/preflight/requests/needs-reissue", { signal })).data;
}

/* ---------- Pre-bill approvals (R18) ---------- */

function prebillApprovalPath(checkUid: string, requestUid?: string) {
  const base = `${CHECKS}/${encodeURIComponent(checkUid)}/prebill-approvals`;
  return requestUid ? `${base}/${encodeURIComponent(requestUid)}` : base;
}

export async function requestPrebillApproval(checkUid: string, input: CreatePrebillApproval) {
  return (await apiClient.post<InvoiceCheckDetail>(prebillApprovalPath(checkUid), input)).data;
}

export async function approvePrebillApproval(checkUid: string, requestUid: string, input: ApprovePrebillApproval) {
  return (await apiClient.post<InvoiceCheckDetail>(`${prebillApprovalPath(checkUid, requestUid)}/approval`, input)).data;
}

export async function rejectPrebillApproval(checkUid: string, requestUid: string, reason: string) {
  return (await apiClient.post<InvoiceCheckDetail>(`${prebillApprovalPath(checkUid, requestUid)}/rejection`, { reason })).data;
}

export async function withdrawPrebillApproval(checkUid: string, requestUid: string, reason: string) {
  return (await apiClient.post<InvoiceCheckDetail>(`${prebillApprovalPath(checkUid, requestUid)}/withdrawal`, { reason })).data;
}

export async function listPrebillApprovals(scope: PrebillApprovalScope = "OPEN", signal?: AbortSignal) {
  return (await apiClient.get<PrebillApprovalQueueItem[]>("/api/v1/preflight/prebill-approvals", { params: { scope }, signal })).data;
}

export async function listReviewsAssignedToMe(signal?: AbortSignal) {
  return (await apiClient.get<AssignedReview[]>("/api/v1/preflight/manual-review-requests/assigned-to-me", { signal })).data;
}

export async function previewInvoiceIdentity(file: File, namespace: IdentityNamespace, sourceSystem: string) {
  const body = new FormData();
  body.set("file", file);
  body.set("identityNamespace", namespace);
  body.set("identitySourceSystem", sourceSystem);
  return (await apiClient.postForm<InvoiceIdentityPreview>(IDENTITY_PREVIEW, body)).data;
}

export async function uploadCheck(input: InvoiceUploadInput, file: File, previousCheckUid?: string) {
  const body = new FormData();
  if (!input.identitySourceSystem.trim()) throw new Error("Enter the identity source system.");
  if (!input.clientIdentifier.trim()) throw new Error("Enter the client identifier.");
  if (input.identitySourceSystem.length > 100) throw new Error("Identity source system must be 100 characters or fewer.");
  if (input.clientIdentifier.length > 255) throw new Error("Client identifier must be 255 characters or fewer.");
  if (input.entityIdentifier != null && input.entityIdentifier.length > 255) throw new Error("Entity identifier must be 255 characters or fewer.");
  body.set("file", file);
  body.set("clientProfileUid", input.clientProfileUid);
  body.set("invoiceReference", input.invoiceReference);
  body.set("currency", input.currency);
  body.set("identityNamespace", input.identityNamespace);
  body.set("identityConfirmed", String(input.identityConfirmed === true));
  body.set("identitySourceSystem", input.identitySourceSystem);
  body.set("clientIdentifier", input.clientIdentifier);
  if (input.entityIdentifier != null && input.entityIdentifier !== "") {
    if (!input.entityIdentifier.trim()) throw new Error("Enter a valid entity identifier or leave it blank.");
    body.set("entityIdentifier", input.entityIdentifier);
  }
  if (input.matterIdentifier != null && input.matterIdentifier !== "") {
    if (!input.matterIdentifier.trim()) throw new Error("Enter a valid matter ID or leave it blank.");
    body.set("matterIdentifier", input.matterIdentifier);
  }
  if (input.matterReference) body.set("matterReference", input.matterReference);
  if (previousCheckUid) body.set("previousCheckUid", previousCheckUid);
  const billingRoute = input.billingRoute ?? "UNKNOWN";
  body.set("billingRoute", billingRoute);
  if (billingRoute === "EBILLING") {
    const platform = input.billingPlatform?.trim();
    if (!platform) throw new Error("Choose the e-billing platform before running this check.");
    body.set("billingPlatform", platform);
  }

  return (await apiClient.postForm<InvoiceCheckDetail>(CHECKS, body)).data;
}

export async function recordOutcome(checkUid: string, input: CreateOutcome) {
  return (await apiClient.post<Outcome>(`${CHECKS}/${encodeURIComponent(checkUid)}/outcomes`, input)).data;
}

/** Uploads and checks several invoice CSVs. Synchronous on the server: it answers when every file is done. */
export async function createBatch(formData: FormData) {
  return (await apiClient.postForm<BatchDetail>(BATCHES, formData)).data;
}

export async function listBatches(params: { limit: number; offset: number }, signal?: AbortSignal) {
  return (await apiClient.get<BatchPage>(BATCHES, { params, signal })).data;
}

export async function getBatch(uid: string, signal?: AbortSignal) {
  return (await apiClient.get<BatchDetail>(`${BATCHES}/${encodeURIComponent(uid)}`, { signal })).data;
}

/** One CSV row per batch file, with the server's file name when the browser may read Content-Disposition. */
export async function downloadBatchResultsCsv(uid: string) {
  const response = await apiClient.get<Blob>(`${BATCHES}/${encodeURIComponent(uid)}/results.csv`, { responseType: "blob" });
  const disposition = String(response.headers?.["content-disposition"] ?? "");
  const fileName = /filename="?([^";]+)"?/i.exec(disposition)?.[1]?.trim() || null;
  return { blob: response.data, fileName };
}

export async function getDataHealth(clientProfileUid?: string, signal?: AbortSignal) {
  return (await apiClient.get<DataHealth>("/api/v1/preflight/data-health", {
    params: clientProfileUid ? { clientProfileUid } : undefined, signal,
  })).data;
}

/** A drafted email for a person to send when the client has no portal access. Lysp sends nothing. */
export interface GuidelineRequestEmailDraft { to: string | null; subject: string; body: string; clientHasPortalAccess: boolean }

/** REQ-038: delivers a REQUESTED guideline request to the client's portal (needs an active portal user). */
export async function sendGuidelineRequestToClientPortal(uid: string) {
  return (await apiClient.post<GuidelineRequest>(`${GUIDELINE_REQUESTS}/${encodeURIComponent(uid)}/send-to-client`)).data;
}

export async function getGuidelineRequestEmailDraft(uid: string) {
  return (await apiClient.get<GuidelineRequestEmailDraft>(`${GUIDELINE_REQUESTS}/${encodeURIComponent(uid)}/email-draft`)).data;
}
