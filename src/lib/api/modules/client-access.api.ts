import { apiClient } from "@/lib/api/client";
import { requireMatterFinancials, type MatterFinancials } from "@/modules/commercial-billing/matterViewContract";

/* Per-client ethical walls, usage, retention and the per-matter view (commercial billing governance). */

export type WallMemberKind = "USER" | "ROLE";

export interface WallMember {
  kind: WallMemberKind;
  ref: string;
  label: string;
}

export interface ClientWall {
  clientProfileUid: string;
  clientName: string | null;
  active: boolean;
  members: WallMember[];
  updatedBy: string;
  updatedAt: string;
}

export interface WallOption {
  uid: string;
  label: string;
}

export interface WallOptions {
  clients: WallOption[];
  users: WallOption[];
  roles: string[];
}

export interface WallEvent {
  uid: string;
  eventType: "WALL_ENABLED" | "WALL_DISABLED" | "MEMBER_ADDED" | "MEMBER_REMOVED";
  memberKind: WallMemberKind | null;
  memberRef: string | null;
  actorUid: string;
  occurredAt: string;
}

export interface SaveWallInput {
  active: boolean;
  members: { kind: WallMemberKind; ref: string }[];
  confirm: true;
}

const WALLS = "/api/v1/commercial-billing/client-walls";

export async function listClientWalls(signal?: AbortSignal) {
  return (await apiClient.get<ClientWall[]>(WALLS, { signal })).data;
}

export async function getClientWallOptions(signal?: AbortSignal) {
  return (await apiClient.get<WallOptions>(`${WALLS}/options`, { signal })).data;
}

export async function listClientWallEvents(clientProfileUid: string, signal?: AbortSignal) {
  return (await apiClient.get<WallEvent[]>(`${WALLS}/${encodeURIComponent(clientProfileUid)}/events`, { signal })).data;
}

export async function saveClientWall(clientProfileUid: string, input: SaveWallInput) {
  return (await apiClient.put<ClientWall>(`${WALLS}/${encodeURIComponent(clientProfileUid)}`, input)).data;
}

export interface UsageTypeTotal {
  eventType: string;
  events: number;
  items: number;
  activeUsers: number;
}

export interface UsageDailyCount {
  day: string;
  eventType: string;
  events: number;
}

export interface UsageSummary {
  from: string;
  to: string;
  days: number;
  activeUsers: number;
  totals: UsageTypeTotal[];
  daily: UsageDailyCount[];
}

export async function getCommercialUsage(days: number, signal?: AbortSignal) {
  return (await apiClient.get<UsageSummary>("/api/v1/commercial-billing/usage", { params: { days }, signal })).data;
}

export interface RetentionHold {
  clientProfileUid: string;
  clientName: string | null;
  placedBy: string;
  placedAt: string;
}

export interface RetentionEvent {
  uid: string;
  eventType: "POLICY_CHANGED" | "HOLD_PLACED" | "HOLD_RELEASED" | "CHECK_PURGED" | "WIP_PURGED";
  subjectUid: string | null;
  clientProfileUid: string | null;
  retentionDays: number | null;
  itemCount: number;
  actorUid: string;
  occurredAt: string;
}

export interface RetentionSettings {
  retentionDays: number | null;
  legalHold: boolean;
  updatedBy: string | null;
  updatedAt: string | null;
  checksPurged: number;
  wipUploadsPurged: number;
  holds: RetentionHold[];
  recentEvents: RetentionEvent[];
}

export interface PurgeResult {
  checksPurged: number;
  wipUploadsPurged: number;
  skippedForLegalHold: boolean;
}

const RETENTION = "/api/v1/commercial-billing/retention";

export async function getRetention(signal?: AbortSignal) {
  return (await apiClient.get<RetentionSettings>(RETENTION, { signal })).data;
}

export async function saveRetention(input: { retentionDays: number | null; legalHold: boolean; confirm: true }) {
  return (await apiClient.put<RetentionSettings>(RETENTION, input)).data;
}

export async function placeRetentionHold(clientProfileUid: string) {
  return (await apiClient.post<RetentionSettings>(`${RETENTION}/holds/${encodeURIComponent(clientProfileUid)}`)).data;
}

export async function releaseRetentionHold(clientProfileUid: string) {
  return (await apiClient.delete<RetentionSettings>(`${RETENTION}/holds/${encodeURIComponent(clientProfileUid)}`)).data;
}

export async function purgeRetentionNow() {
  return (await apiClient.post<PurgeResult>(`${RETENTION}/purge`)).data;
}

/** A matter anywhere in the firm the caller may see, most recently active first. */
export interface MatterSummary {
  clientProfileUid: string;
  clientName: string | null;
  matterReference: string;
  checks: number;
  agreements: number;
  pricingRequests?: number;
  approvals: number;
  lastActivityAt: string | null;
  latestVerdict: string | null;
  matterTitle?: string | null;
}

export interface MatterView {
  clientProfileUid: string;
  clientName: string | null;
  matterReference: string;
  financials: MatterFinancials[];
  /** REQ-128: the pricing request and negotiation behind the agreement for this matter. */
  pricing: { pricingRequestUid: string; title: string | null; status: string | null; createdAt: string | null }[];
  negotiations: {
    negotiationUid: string;
    pricingRequestUid: string | null;
    status: string | null;
    currentRound: number | null;
    currency: string | null;
    latestGrossFees: number | null;
    sentAt: string | null;
    closedAt: string | null;
    engagementPackUid: string | null;
    engagementPackStatus: string | null;
    packAcknowledgedAt: string | null;
    agreementUid: string;
  }[];
  agreements: {
    agreementUid: string;
    status: string;
    version: number;
    currency: string;
    matterReference: string | null;
    effectiveFrom: string | null;
    effectiveTo: string | null;
  }[];
  approvals: {
    source: "PREBILL" | "CLIENT_PORTAL";
    approvalUid: string;
    kind: string;
    status: string;
    reference: string | null;
    raisedAt: string;
  }[];
  checks: {
    checkUid: string;
    invoiceUid: string;
    invoiceReference: string;
    revision: number;
    latest: boolean;
    verdict: string | null;
    findingCount: number | null;
    currency: string;
    receivedAt: string;
    contentPurged: boolean;
  }[];
  outcomes: {
    outcomeUid: string;
    checkUid: string;
    invoiceReference: string;
    eventType: string;
    occurredOn: string;
    reductionKind: string | null;
    reductionAmount: number | null;
    currency: string;
    voided: boolean;
  }[];
}

const MATTERS = "/api/v1/commercial-billing/matters";

export async function listMatterDirectory(signal?: AbortSignal) {
  return (await apiClient.get<MatterSummary[]>(`${MATTERS}/directory`, { signal })).data;
}

export async function getMatterView(clientProfileUid: string, matterReference: string, signal?: AbortSignal) {
  const view = (await apiClient.get<MatterView>(`${MATTERS}/view`, {
    params: { clientProfileUid, matterReference }, signal,
  })).data;
  return { ...view, financials: requireMatterFinancials(view?.financials) };
}
