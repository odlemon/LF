import { apiClient } from "@/lib/api/client";
import type { CheckCatalogue, CheckResultSheet, ClientPack, ClientPackDraft, GuidelineTermsProposal, PackApplication, VersionDiff } from "@/modules/commercial-billing/check-catalogue.types";

const PREFLIGHT = "/api/v1/preflight";

/** R15: the read-only check catalogue with its platform packs. */
export async function getCheckCatalogue(signal?: AbortSignal) {
  return (await apiClient.get<CheckCatalogue>(`${PREFLIGHT}/check-catalogue`, { signal })).data;
}

/** UAT 6.4: the published proof sheet: a seeded breach per check and format, run through the real check path. */
export async function getCheckResultSheet(signal?: AbortSignal) {
  return (await apiClient.get<CheckResultSheet>(`${PREFLIGHT}/check-catalogue/result-sheet`, { signal })).data;
}

/** R15: published client-pack versions for a client, newest first. */
export async function listClientPacks(clientProfileUid: string, signal?: AbortSignal) {
  return (await apiClient.get<ClientPack[]>(`${PREFLIGHT}/client-packs`, { params: { clientProfileUid }, signal })).data;
}

/** R15: the catalogue, client-pack, guideline and platform-pack versions a check applied. */
export async function getCheckPacks(checkUid: string, signal?: AbortSignal) {
  return (await apiClient.get<PackApplication[]>(`${PREFLIGHT}/checks/${encodeURIComponent(checkUid)}/packs`, { signal })).data;
}

/** R15 four-eyes: client pack drafts for a client, newest first. */
export async function listClientPackDrafts(clientProfileUid: string, signal?: AbortSignal) {
  return (await apiClient.get<ClientPackDraft[]>(`${PREFLIGHT}/client-packs/drafts`, { params: { clientProfileUid }, signal })).data;
}

/** The client-pack terms the client's published guideline gives a new draft (nothing is saved). */
export async function getGuidelineTerms(clientProfileUid: string, signal?: AbortSignal) {
  return (await apiClient.get<GuidelineTermsProposal>(`${PREFLIGHT}/client-packs/guideline-terms`, { params: { clientProfileUid }, signal })).data;
}

/** R15: what publishing a draft would change against the version it was drafted from. */
export async function getClientPackDraftDiff(draftUid: string, signal?: AbortSignal) {
  return (await apiClient.get<VersionDiff>(`${PREFLIGHT}/client-packs/drafts/${encodeURIComponent(draftUid)}/diff`, { signal })).data;
}

/** R15 four-eyes: publish a draft (must be a different user from the drafter). */
export async function publishClientPackDraft(draftUid: string) {
  return (await apiClient.post<ClientPack>(`${PREFLIGHT}/client-packs/drafts/${encodeURIComponent(draftUid)}/publish`)).data;
}

/** R15: rule-level diff of a guideline against the previous published version. */
export async function getGuidelineDiff(guidelineUid: string, signal?: AbortSignal) {
  return (await apiClient.get<VersionDiff>(`${PREFLIGHT}/guidelines/${encodeURIComponent(guidelineUid)}/diff`, { signal })).data;
}

export interface AgreementRatesFreshness {
  agreementUid: string;
  version: number;
  ratesLoadedAt: string | null;
  daysSinceLoad: number | null;
  stale: boolean;
  note: string | null;
}

export interface CheckRatesFreshness {
  checkUid: string;
  checkedOn: string;
  anyStale: boolean;
  agreements: AgreementRatesFreshness[];
}

/** REQ-054 (D-50): whether the rates a check priced against were loaded more than 45 days before it. */
export async function getCheckRatesFreshness(checkUid: string, signal?: AbortSignal) {
  return (await apiClient.get<CheckRatesFreshness>(`${PREFLIGHT}/checks/${encodeURIComponent(checkUid)}/rates-freshness`, { signal })).data;
}
