import { apiClient } from "../client";
import { ENDPOINTS } from "../endpoints";
import { normalizeClient } from "../normalize";
import {
  Firm,
  PracticeArea,
  FeeEarnerLevel,
  RateCard,
  RateCardEntry,
  ClientProfile,
  ClientPortalUser,
  FirmGuardrails,
  CreatePracticeAreaCommand,
  CreateFeeEarnerLevelCommand,
  CreateRateCardCommand,
  AddRateCardEntryCommand,
  CreateClientProfileCommand,
  UpdateGuardrailsCommand,
  ExchangeRate,
  CreateExchangeRateCommand,
  ApprovalStageDefinition,
} from "@/modules/firm/types";

export async function getFirm(uid: string): Promise<Firm> {
  const res = await apiClient.get<Firm>(ENDPOINTS.FIRM.DETAILS(uid));
  return res.data;
}

export async function updateFirm(uid: string, data: Partial<Firm>): Promise<Firm> {
  const res = await apiClient.put<Firm>(ENDPOINTS.FIRM.UPDATE(uid), data);
  return res.data;
}

export async function getPracticeAreas(): Promise<PracticeArea[]> {
  const res = await apiClient.get<PracticeArea[]>(ENDPOINTS.FIRM.PRACTICE_AREAS);
  return res.data;
}

export async function createPracticeArea(data: CreatePracticeAreaCommand): Promise<PracticeArea> {
  const res = await apiClient.post<PracticeArea>(ENDPOINTS.FIRM.PRACTICE_AREAS, data);
  return res.data;
}

export async function updatePracticeArea(uid: string, data: Partial<PracticeArea>): Promise<PracticeArea> {
  const res = await apiClient.put<PracticeArea>(`/v1/practice-areas/${uid}`, data);
  return res.data;
}

export async function deactivatePracticeArea(uid: string): Promise<PracticeArea> {
  const res = await apiClient.post<PracticeArea>(ENDPOINTS.FIRM.PRACTICE_AREA_DEACTIVATE(uid));
  return res.data;
}

export async function getFeeEarnerLevels(): Promise<FeeEarnerLevel[]> {
  const res = await apiClient.get(ENDPOINTS.FIRM.FEE_EARNER_LEVELS);
  const data = res.data;
  const items: unknown[] = Array.isArray(data)
    ? data
    : data && typeof data === "object" && Array.isArray((data as { content: unknown[] }).content)
      ? (data as { content: unknown[] }).content
      : [];
  return items.map((item) => {
    const raw = item as Record<string, unknown>;
    return {
      // The TSID, not the numeric primary key. Preferring id meant this carried "1" while
      // every other part of the platform identifies a level by its uid: rate card entries
      // could not resolve a level's name, and any write addressed by it 404'd.
      uid: String(raw.uid ?? raw.id ?? ""),
      firmUid: String(raw.firmUid ?? ""),
      name: String(raw.name ?? ""),
      code: String(raw.code ?? ""),
      sortOrder: raw.sortOrder != null ? Number(raw.sortOrder) : 0,
      // Whitelisted mapping, so a new field is invisible until it is named here.
      costRate: raw.costRate != null ? Number(raw.costRate) : null,
    } as FeeEarnerLevel;
  });
}

export async function createFeeEarnerLevel(data: CreateFeeEarnerLevelCommand): Promise<FeeEarnerLevel> {
  const res = await apiClient.post<FeeEarnerLevel>(ENDPOINTS.FIRM.FEE_EARNER_LEVELS, data);
  return res.data;
}

export async function updateFeeEarnerLevel(
  uid: string,
  data: CreateFeeEarnerLevelCommand
): Promise<FeeEarnerLevel> {
  const res = await apiClient.put<FeeEarnerLevel>(
    `${ENDPOINTS.FIRM.FEE_EARNER_LEVELS}/${uid}`,
    data
  );
  return res.data;
}

export async function getRateCards(): Promise<RateCard[]> {
  const res = await apiClient.get<RateCard[] | { content?: RateCard[] }>(ENDPOINTS.FIRM.RATE_CARDS);
  if (res.data && Array.isArray(res.data)) {
    return res.data;
  }
  if (res.data && !Array.isArray(res.data) && Array.isArray(res.data.content)) {
    return res.data.content;
  }
  return [];
}

export async function createRateCard(data: CreateRateCardCommand): Promise<RateCard> {
  const res = await apiClient.post<RateCard>(ENDPOINTS.FIRM.RATE_CARDS, data);
  return res.data;
}

export async function addRateCardEntry(uid: string, data: AddRateCardEntryCommand): Promise<RateCardEntry> {
  const res = await apiClient.post<RateCardEntry>(ENDPOINTS.FIRM.RATE_CARD_ENTRIES(uid), data);
  return res.data;
}

export async function activateRateCard(uid: string): Promise<RateCard> {
  const res = await apiClient.post<RateCard>(ENDPOINTS.FIRM.RATE_CARD_ACTIVATE(uid));
  return res.data;
}

export async function getActiveRateCard(): Promise<RateCard | null> {
  const res = await apiClient.get<RateCard>(ENDPOINTS.FIRM.RATE_CARD_ACTIVATE("active"));
  return res.data;
}

export async function getRateCardEntries(rateCardUid: string): Promise<RateCardEntry[]> {
  const res = await apiClient.get<RateCardEntry[]>(ENDPOINTS.FIRM.RATE_CARD_ENTRIES(rateCardUid));
  return res.data;
}

export async function deleteRateCardEntry(uid: string): Promise<void> {
  await apiClient.delete(`/v1/rate-cards/entries/${uid}`);
}

export async function getRateCardsByOffice(officeCode?: string): Promise<RateCard[]> {
  const res = await apiClient.get<RateCard[] | { content?: RateCard[] }>(ENDPOINTS.FIRM.RATE_CARDS, {
    params: officeCode ? { officeCode } : undefined,
  });
  if (res.data && Array.isArray(res.data)) {
    return res.data;
  }
  if (res.data && !Array.isArray(res.data) && Array.isArray(res.data.content)) {
    return res.data.content;
  }
  return [];
}

export async function getFxRates(): Promise<ExchangeRate[]> {
  const res = await apiClient.get<ExchangeRate[] | { content?: ExchangeRate[] }>(ENDPOINTS.FIRM.FX_RATES);
  if (res.data && Array.isArray(res.data)) {
    return res.data;
  }
  if (res.data && !Array.isArray(res.data) && Array.isArray(res.data.content)) {
    return res.data.content;
  }
  return [];
}

export async function createFxRate(data: CreateExchangeRateCommand): Promise<ExchangeRate> {
  const res = await apiClient.post<ExchangeRate>(ENDPOINTS.FIRM.FX_RATES, data);
  return res.data;
}

export async function updateFxRate(uid: string, data: CreateExchangeRateCommand): Promise<ExchangeRate> {
  const res = await apiClient.put<ExchangeRate>(ENDPOINTS.FIRM.FX_RATE_DETAIL(uid), data);
  return res.data;
}

export async function deleteFxRate(uid: string): Promise<void> {
  await apiClient.delete(ENDPOINTS.FIRM.FX_RATE_DETAIL(uid));
}

export async function getApprovalMatrix(): Promise<ApprovalStageDefinition[]> {
  const res = await apiClient.get<ApprovalStageDefinition[]>(ENDPOINTS.FIRM.APPROVAL_MATRIX);
  return res.data;
}

export async function saveApprovalMatrix(
  stages: ApprovalStageDefinition[]
): Promise<ApprovalStageDefinition[]> {
  const res = await apiClient.put<ApprovalStageDefinition[]>(ENDPOINTS.FIRM.APPROVAL_MATRIX, stages);
  return res.data;
}

export interface ListClientsParams {
  type?: string;
  tier?: string;
  q?: string;
  country?: string;
  hasCoverageGaps?: boolean;
  page?: number;
  size?: number;
  sort?: string | string[];
}

export async function listClientPage(params: ListClientsParams = {}, signal?: AbortSignal) {
  const {
    page = 0,
    size = 100,
    sort = "name,asc",
    type,
    tier,
    q,
    country,
    hasCoverageGaps,
  } = params;

  const query = new URLSearchParams({ page: String(page), size: String(size) });
  for (const order of Array.isArray(sort) ? sort : [sort]) query.append("sort", order);
  if (type) query.set("type", type);
  if (tier) query.set("tier", tier);
  if (q) query.set("q", q);
  if (country) query.set("country", country);
  if (hasCoverageGaps) query.set("hasCoverageGaps", "true");

  const res = await apiClient.get(ENDPOINTS.FIRM.CLIENTS, { params: query, signal });
  const data = res.data;
  const items: unknown[] = Array.isArray(data)
    ? data
    : data && typeof data === "object" && "content" in data && Array.isArray(data.content)
    ? data.content
    : [];

  return {
    clients: items.map(item => normalizeClient(item as Record<string, unknown>)),
    totalPages: typeof data?.totalPages === "number" ? data.totalPages : Number(items.length > 0),
    totalElements: typeof data?.totalElements === "number" ? data.totalElements : items.length,
  };
}

export async function listClients(params: ListClientsParams = {}): Promise<ClientProfile[]> {
  const { clients } = await listClientPage(params);
  return clients;
}

/** @deprecated Prefer listClients with pagination params */
export async function getClients(): Promise<ClientProfile[]> {
  return listClients({ size: 100, sort: "name,asc" });
}

export async function getClient(uid: string): Promise<ClientProfile> {
  const res = await apiClient.get(ENDPOINTS.FIRM.CLIENT_DETAIL(uid));
  return normalizeClient(res.data as Record<string, unknown>);
}

export async function createClient(data: CreateClientProfileCommand): Promise<ClientProfile> {
  const res = await apiClient.post<ClientProfile>(ENDPOINTS.FIRM.CLIENTS, data);
  return res.data;
}

export async function updateClient(uid: string, data: Partial<ClientProfile>): Promise<ClientProfile> {
  const res = await apiClient.put<ClientProfile>(ENDPOINTS.FIRM.CLIENT_DETAIL(uid), data);
  return res.data;
}

export async function getPortalUsers(clientProfileUid: string): Promise<ClientPortalUser[]> {
  const res = await apiClient.get<ClientPortalUser[]>(ENDPOINTS.FIRM.CLIENT_INVITE(clientProfileUid));
  return res.data;
}

export async function invitePortalUser(clientProfileUid: string, data: { name: string; email: string }): Promise<ClientPortalUser> {
  const res = await apiClient.post<ClientPortalUser>(ENDPOINTS.FIRM.CLIENT_INVITE(clientProfileUid), data);
  return res.data;
}

export async function getGuardrails(): Promise<FirmGuardrails> {
  const res = await apiClient.get<FirmGuardrails>(ENDPOINTS.FIRM.GUARDRAILS);
  return res.data;
}

export async function updateGuardrails(data: UpdateGuardrailsCommand): Promise<FirmGuardrails> {
  const res = await apiClient.put<FirmGuardrails>(ENDPOINTS.FIRM.GUARDRAILS, data);
  return res.data;
}
