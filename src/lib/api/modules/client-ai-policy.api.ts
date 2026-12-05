import { apiClient } from "@/lib/api/client";
import { notifyClientAiStandingChanged } from "./ai-standing-events";

/** R10: a client's position on AI processing of its data. UNKNOWN is enforced as NOT_PERMITTED. */
export type ClientAiPolicyLevel = "PERMITTED" | "LOCAL_ONLY" | "NOT_PERMITTED" | "UNKNOWN";
export type AiRedactionRule = "CLIENT_NAMES" | "PERSON_NAMES" | "MATTER_REFS" | "AMOUNTS";

export interface ClientAiPolicy {
  uid: string | null;
  clientProfileUid: string;
  version: number;
  policy: ClientAiPolicyLevel;
  /** What the AI gateway actually applies (UNKNOWN shows as NOT_PERMITTED). */
  enforcedAs: ClientAiPolicyLevel;
  /** False for the default shown when nothing has been recorded yet. */
  recorded: boolean;
  redactionRules: AiRedactionRule[];
  sourceDocumentRef: string | null;
  sourceClauseRef: string | null;
  note: string | null;
  recordedBy: string | null;
  recordedAt: string | null;
}

export interface RecordClientAiPolicy {
  policy: ClientAiPolicyLevel;
  redactionRules: AiRedactionRule[];
  sourceDocumentRef?: string;
  sourceClauseRef?: string;
  note?: string;
}

/** Error body when the AI gateway refuses a call (HTTP 422, code AI_POLICY_DENIED). */
export interface AiPolicyDeniedError {
  code: "AI_POLICY_DENIED";
  message: string;
  reason: "POLICY_UNKNOWN" | "POLICY_NOT_PERMITTED" | "PROVIDER_NOT_LOCAL" | "CLIENT_RESTRICTED" | "HIERARCHY_UNRESOLVED";
  policy: ClientAiPolicyLevel | null;
  fallback: "DETERMINISTIC" | "MANUAL";
  clientProfileUid: string | null;
  /** Set when the block comes from a parent client; the stored in-thread message carries it. */
  inheritedFromClientName?: string | null;
}

const policyPath = (clientProfileUid: string) =>
  `/api/v1/ai-config/client-policies/${encodeURIComponent(clientProfileUid)}`;

export async function getClientAiPolicy(clientProfileUid: string, signal?: AbortSignal): Promise<ClientAiPolicy> {
  return (await apiClient.get<ClientAiPolicy>(policyPath(clientProfileUid), { signal })).data;
}

export async function listClientAiPolicyHistory(clientProfileUid: string, signal?: AbortSignal): Promise<ClientAiPolicy[]> {
  return (await apiClient.get<ClientAiPolicy[]>(`${policyPath(clientProfileUid)}/history`, { signal })).data;
}

export async function recordClientAiPolicy(clientProfileUid: string, input: RecordClientAiPolicy): Promise<ClientAiPolicy> {
  const data = (await apiClient.post<ClientAiPolicy>(policyPath(clientProfileUid), input)).data;
  notifyClientAiStandingChanged(clientProfileUid);
  return data;
}

/**
 * Narrows an API error (axios error with a 422 body) or a raw SSE "error" event payload to the
 * gateway's typed refusal, so a caller can switch to its manual path instead of showing an error.
 */
export function asAiPolicyDenied(error: unknown): AiPolicyDeniedError | null {
  if (!error || typeof error !== "object") return null;
  const candidate = ((error as { response?: { data?: unknown } }).response?.data ?? error) as Partial<AiPolicyDeniedError>;
  if (!candidate || typeof candidate !== "object") return null;
  // The client portal gets a neutral payload (no policy, reason or client): the same refusal, nothing internal.
  if ((candidate as { code?: string }).code === "AI_UNAVAILABLE") {
    return {
      code: "AI_POLICY_DENIED",
      message: typeof candidate.message === "string" ? candidate.message : "",
      reason: "POLICY_UNKNOWN",
      policy: null,
      fallback: "MANUAL",
      clientProfileUid: null,
      inheritedFromClientName: null,
    };
  }
  if (candidate.code !== "AI_POLICY_DENIED") return null;
  return {
    code: "AI_POLICY_DENIED",
    message: typeof candidate.message === "string" ? candidate.message : "",
    reason: candidate.reason ?? "POLICY_UNKNOWN",
    policy: candidate.policy ?? null,
    fallback: candidate.fallback === "DETERMINISTIC" ? "DETERMINISTIC" : "MANUAL",
    clientProfileUid: candidate.clientProfileUid ?? null,
    inheritedFromClientName: candidate.inheritedFromClientName ?? null,
  };
}
