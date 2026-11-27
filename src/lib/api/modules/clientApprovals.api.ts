import { apiClient } from "@/lib/api/client";

export type NeedType = "TIMEKEEPER_NOT_APPROVED" | "RATE_ABOVE_AGREED" | "NO_AGREED_RATE";
export type ItemStatus = "SENT" | "APPROVED" | "DECLINED" | "EXPIRED";
export type FollowupStatus = "NOT_NEEDED" | "OPEN" | "CONFIRMED" | "DISMISSED";

export const NEED_LABELS: Record<NeedType, string> = {
  TIMEKEEPER_NOT_APPROVED: "Timekeeper not approved",
  RATE_ABOVE_AGREED: "Rate above agreed",
  NO_AGREED_RATE: "No agreed rate",
};

export interface RowError { rowNumber: number; message: string }
export interface UploadSummary {
  uid: string; fileName: string | null; format: string; lineCount: number; errorCount: number; needCount: number;
  valueAtRiskByCurrency: Record<string, number>; uploadedBy: string; uploadedAt: string;
}
export interface ApprovalNeed {
  key: string; clientProfileUid: string; clientName: string | null; matterReference: string; needType: NeedType;
  timekeeperId: string; timekeeperName: string | null; grade: string | null; proposedRate: number;
  agreedRate: number | null; currency: string; hours: number; valueAtRisk: number; workFrom: string; workTo: string;
  agreementUid: string | null; lineCount: number; sentItemUid: string | null; sentStatus: ItemStatus | null;
}
export interface UnresolvedLine { rowNumber: number; matterReference: string; timekeeperId: string; reason: string }
export interface UploadDetail { upload: UploadSummary; needs: ApprovalNeed[]; unresolved: UnresolvedLine[]; errors: RowError[] }
export interface RequestItem {
  uid: string; needType: NeedType; timekeeperId: string; timekeeperName: string | null; grade: string | null;
  proposedRate: number; agreedRate: number | null; currency: string; hours: number; valueAtRisk: number;
  workFrom: string; workTo: string; status: ItemStatus; clientComment: string | null; decidedAt: string | null;
  followup: FollowupStatus; followupNote: string | null;
}
export interface ClientRequest {
  uid: string; clientProfileUid: string; clientName: string | null; matterReference: string; dueOn: string;
  messageToClient: string | null; createdBy: string; createdAt: string; items: RequestItem[];
}

export interface PortalItem {
  uid: string; needType: NeedType; timekeeperName: string | null; timekeeperId: string; grade: string | null;
  proposedRate: number; agreedRate: number | null; currency: string; hours: number; workFrom: string; workTo: string;
  status: ItemStatus; clientComment: string | null; decidedAt: string | null;
}
export interface PortalRequest {
  uid: string; matterReference: string; dueOn: string; messageFromFirm: string | null; sentAt: string; items: PortalItem[];
}
export interface PortalTimekeeper {
  timekeeperId: string; name: string | null; grade: string | null; agreedRate: number | null;
  effectiveFrom: string | null; effectiveTo: string | null;
}
export interface PortalRateTerm {
  termType: string; subjectType: string; subject: string | null; rate: number | null; discountPercent: number | null;
  effectiveFrom: string; effectiveTo: string | null;
}
export interface PortalAgreement {
  agreementUid: string; clientProfileUid: string; clientName: string | null; version: number;
  matterReference: string | null; currency: string; effectiveFrom: string | null; effectiveTo: string | null;
  gradeRates: Record<string, number>; team: PortalTimekeeper[]; terms: PortalRateTerm[];
}
export interface PortalRates { clientProfileUid: string; agreements: PortalAgreement[] }
export interface BillingQuality {
  from: string; to: string; submittedInvoices: number; checkedBeforeSubmission: number; passedFirstTime: number;
  resolvedByPartnerException: number; respondedInvoices: number; acceptedFirstPass: number; statement: string;
}

const FIRM = "/api/v1/preflight/approvals-needed";
const PORTAL = "/api/v1/portal/commercial";

export async function uploadWip(file: File, clientProfileUid?: string) {
  const body = new FormData();
  body.set("file", file);
  if (clientProfileUid) body.set("clientProfileUid", clientProfileUid);
  return (await apiClient.postForm<UploadDetail>(`${FIRM}/uploads`, body)).data;
}
export async function listWipUploads(signal?: AbortSignal) {
  return (await apiClient.get<UploadSummary[]>(`${FIRM}/uploads`, { signal })).data;
}
export async function getWipUpload(uid: string, signal?: AbortSignal) {
  return (await apiClient.get<UploadDetail>(`${FIRM}/uploads/${encodeURIComponent(uid)}`, { signal })).data;
}
export async function sendClientRequest(uploadUid: string, body: {
  clientProfileUid: string; matterReference: string; dueOn: string; messageToClient?: string; needKeys?: string[];
}) {
  return (await apiClient.post<ClientRequest>(`${FIRM}/uploads/${encodeURIComponent(uploadUid)}/requests`, body)).data;
}
export async function listClientRequests(signal?: AbortSignal) {
  return (await apiClient.get<ClientRequest[]>(`${FIRM}/requests`, { signal })).data;
}
export async function confirmFollowup(itemUid: string, body: { agreementUid?: string; effectiveFrom?: string; note?: string }) {
  return (await apiClient.post<ClientRequest>(`${FIRM}/items/${encodeURIComponent(itemUid)}/ratebook-confirmation`, body)).data;
}
export async function dismissFollowup(itemUid: string, note: string) {
  return (await apiClient.post<ClientRequest>(`${FIRM}/items/${encodeURIComponent(itemUid)}/ratebook-dismissal`, { note })).data;
}

export async function getPortalRates() {
  return (await apiClient.get<PortalRates>(`${PORTAL}/rates`)).data;
}
export async function getPortalApprovals() {
  return (await apiClient.get<PortalRequest[]>(`${PORTAL}/approvals`)).data;
}
export async function decidePortalItem(itemUid: string, decision: "APPROVED" | "DECLINED", comment?: string) {
  return (await apiClient.post<PortalItem>(`${PORTAL}/approvals/items/${encodeURIComponent(itemUid)}/decision`, {
    decision, comment: comment || undefined,
  })).data;
}
export async function getBillingQuality(from?: string, to?: string) {
  return (await apiClient.get<BillingQuality>(`${PORTAL}/billing-quality`, { params: { from, to } })).data;
}

export function formatMoney(amount: number | null | undefined, currency: string) {
  if (amount == null) return "—";
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}
