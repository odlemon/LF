import { apiClient } from "../client";

/** The model log for one pricing request: calls made for it and AI-policy refusals for its client. */
export interface RequestAiCall {
  at: string;
  feature: string | null;
  provider: string | null;
  model: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
}

export interface RequestAiRefusal {
  at: string;
  detail: string;
  /** Plain-language fields supplied by newer backends; absent on older ones. */
  reason?: string | null;
  purpose?: string | null;
  purposeLabel?: string | null;
}

export interface RequestAiCallLog {
  requestUid: string;
  calls: RequestAiCall[];
  refusals: RequestAiRefusal[];
}

export async function getRequestAiCalls(requestUid: string, signal?: AbortSignal) {
  return (await apiClient.get<RequestAiCallLog>(`/api/v1/pricing-requests/${encodeURIComponent(requestUid)}/ai-calls`, { signal })).data;
}
