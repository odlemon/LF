import { apiClient } from "@/lib/api/client";
import type { Guideline } from "@/modules/commercial-billing/preflight.types";
import type {
  CreateDraftFromSuggestions, DecisionRequest, IngestionRunDetail, IngestionRunSummary, RuleLineage, Suggestion,
} from "@/modules/commercial-billing/guideline-ingestion.types";

const PREFLIGHT = "/api/v1/preflight";

/** R11: runs staged extraction on a retained guideline source PDF. Suggestions only; nothing is drafted or published. */
export async function startIngestionRun(documentUid: string, clientProfileUid: string) {
  return (await apiClient.post<IngestionRunDetail>(
    `${PREFLIGHT}/guideline-documents/${encodeURIComponent(documentUid)}/ingestion-runs`, null, { params: { clientProfileUid } },
  )).data;
}

export async function listIngestionRuns(documentUid: string, clientProfileUid: string, signal?: AbortSignal) {
  return (await apiClient.get<IngestionRunSummary[]>(
    `${PREFLIGHT}/guideline-documents/${encodeURIComponent(documentUid)}/ingestion-runs`, { params: { clientProfileUid }, signal },
  )).data;
}

export async function getIngestionRun(runUid: string, signal?: AbortSignal) {
  return (await apiClient.get<IngestionRunDetail>(`${PREFLIGHT}/guideline-ingestion-runs/${encodeURIComponent(runUid)}`, { signal })).data;
}

export async function decideSuggestion(suggestionUid: string, request: DecisionRequest) {
  return (await apiClient.post<Suggestion>(`${PREFLIGHT}/guideline-suggestions/${encodeURIComponent(suggestionUid)}/decision`, request)).data;
}

/** Accepted suggestions become a DRAFT guideline; publishing stays the separate guideline action. */
export async function createDraftFromSuggestions(runUid: string, request: CreateDraftFromSuggestions) {
  return (await apiClient.post<Guideline>(`${PREFLIGHT}/guideline-ingestion-runs/${encodeURIComponent(runUid)}/draft`, request)).data;
}

export async function getGuidelineLineage(guidelineUid: string, signal?: AbortSignal) {
  return (await apiClient.get<RuleLineage[]>(`${PREFLIGHT}/guidelines/${encodeURIComponent(guidelineUid)}/lineage`, { signal })).data;
}
