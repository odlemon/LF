import { apiClient } from "@/lib/api/client";
import type { ClientAiPolicyLevel } from "./client-ai-policy.api";
import { notifyClientAiStandingChanged } from "./ai-standing-events";

/** REQ-012: the firm-wide list of clients for whom AI is never used. */
export interface ClientAiStanding {
  clientProfileUid: string;
  clientName: string;
  aiUse: "ALLOWED" | "LOCAL_ONLY" | "BLOCKED";
  blockedBy: "RESTRICTED" | "NOT_PERMITTED" | "UNKNOWN" | "HOSTED_PROVIDER" | null;
  policy: ClientAiPolicyLevel;
  policyVersion: number;
  restricted: boolean;
  /** True when the client is self-hosted only and the active provider is hosted, so AI is off. */
  blockedByHostedProvider?: boolean;
  restrictionReason: string | null;
  restrictedBy: string | null;
  restrictedAt: string | null;
  /** Set when the effective policy comes from a parent client (field names may vary while the backend lands). */
  inheritedFrom?: string | null;
  inheritedFromName?: string | null;
  inherited?: boolean;
  /** The client's own recorded policy, when the effective one comes from a parent. */
  ownPolicy?: ClientAiPolicyLevel | null;
}

const BASE = "/api/v1/ai-config/restricted-clients";

export async function listRestrictedClients(includeAll = false, signal?: AbortSignal) {
  return (await apiClient.get<ClientAiStanding[]>(BASE, { params: { includeAll }, signal })).data;
}

export async function getClientAiStanding(clientProfileUid: string, signal?: AbortSignal) {
  return (await apiClient.get<ClientAiStanding>(`${BASE}/${encodeURIComponent(clientProfileUid)}`, { signal })).data;
}

export async function restrictClient(clientProfileUid: string, reason: string) {
  const data = (await apiClient.post<ClientAiStanding>(BASE, { clientProfileUid, reason })).data;
  notifyClientAiStandingChanged(clientProfileUid);
  return data;
}

export async function liftClientRestriction(clientProfileUid: string, reason: string) {
  const data = (await apiClient.post<ClientAiStanding>(`${BASE}/${encodeURIComponent(clientProfileUid)}/lift`, { reason })).data;
  notifyClientAiStandingChanged(clientProfileUid);
  return data;
}
