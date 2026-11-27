import { apiClient } from "@/lib/api/client";
import type {
  Assignee, DiscrepancyDetail, DiscrepancyItem, ExtractRun, ExtractRunDetail, MeasuresQuery, MeasuresResponse, QueueQuery,
  ResolveInput,
} from "@/modules/commercial-billing/variance/rate-variance.types";

/** R23 billed-rate variance: PMS extracts, the rates-team discrepancy queue and realization measures. */
const BASE = "/api/v1/ratebook/rate-variance";

function compact<T extends object>(query: T) {
  return Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined && value !== null && value !== ""));
}

/** Stores the extract. Uploading the same file again for the client returns the stored run (HTTP 200, not 201). */
export async function uploadBilledRateExtract(clientProfileUid: string, file: File) {
  const body = new FormData();
  body.set("file", file);
  body.set("clientProfileUid", clientProfileUid);
  const response = await apiClient.postForm<ExtractRunDetail>(`${BASE}/extracts`, body);
  return { detail: response.data, created: response.status === 201 };
}

export async function listExtractRuns(clientProfileUid?: string, signal?: AbortSignal) {
  return (await apiClient.get<ExtractRun[]>(`${BASE}/extracts`, { params: compact({ clientProfileUid }), signal })).data;
}

export async function getExtractRun(runUid: string, signal?: AbortSignal) {
  return (await apiClient.get<ExtractRunDetail>(`${BASE}/extracts/${encodeURIComponent(runUid)}`, { signal })).data;
}

export async function listDiscrepancies(query: QueueQuery, signal?: AbortSignal) {
  return (await apiClient.get<DiscrepancyItem[]>(`${BASE}/discrepancies`, { params: compact(query), signal })).data;
}

export async function getDiscrepancy(itemUid: string, signal?: AbortSignal) {
  return (await apiClient.get<DiscrepancyDetail>(`${BASE}/discrepancies/${encodeURIComponent(itemUid)}`, { signal })).data;
}

/** Rates team: active firm users holding RATEBOOK_WRITE. */
export async function listRateVarianceAssignees(signal?: AbortSignal) {
  return (await apiClient.get<Assignee[]>(`${BASE}/assignees`, { signal })).data;
}

export async function assignDiscrepancy(itemUid: string, assigneeUid: string) {
  return (await apiClient.post<DiscrepancyDetail>(`${BASE}/discrepancies/${encodeURIComponent(itemUid)}/assign`, { assigneeUid })).data;
}

/** 409 when the caller uploaded a contributing extract, the item is assigned to someone else, or already resolved. */
export async function resolveDiscrepancy(itemUid: string, input: ResolveInput) {
  return (await apiClient.post<DiscrepancyDetail>(`${BASE}/discrepancies/${encodeURIComponent(itemUid)}/resolutions`, input)).data;
}

export async function getRateVarianceMeasures(query: MeasuresQuery, signal?: AbortSignal) {
  return (await apiClient.get<MeasuresResponse>(`${BASE}/measures`, { params: compact(query), signal })).data;
}
