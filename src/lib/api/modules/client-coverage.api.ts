import { apiClient } from "@/lib/api/client";
import type { RecordedCoverageGap } from "@/lib/api/modules/ratebook.api";

export async function listClientCoverageGapHistory(clientUid: string, signal?: AbortSignal) {
  return (await apiClient.get<RecordedCoverageGap[]>(`/api/v1/ratebook/client-coverage/${encodeURIComponent(clientUid)}/coverage-gap-history`, { signal })).data;
}
import type {
  BillingCoverageStatus,
  ClientBillingCoverageDto,
  ClientCoverageDetailDto,
  ClientCoveragePage,
  ClientCoveragePageDto,
  ClientCoverageDetail,
  ClientCoverageSummary,
  ClientCoverageSummaryDto,
  ClientMatterIdentifier,
  CreateClientMatterIdentifier,
  CreateClientApprovalRequirement,
  CreateClientMissingTermReason,
  CreateClientBillingCoverage,
  CreateClientExternalIdentifier,
  CreateClientHierarchy,
  CommercialTerms,
  ManualCommercialTerm,
  SaveManualCommercialTerm,
} from "@/modules/commercial-billing/client-coverage.types";

const CLIENT_COVERAGE = "/api/v1/ratebook/client-coverage";
const clientCoveragePath = (clientProfileUid: string) => `${CLIENT_COVERAGE}/${encodeURIComponent(clientProfileUid)}`;

const BILLING_COVERAGE_STATUSES = new Set<BillingCoverageStatus>([
  "UNKNOWN",
  "PENDING",
  "COVERED",
  "NOT_COVERED",
  "NOT_REQUIRED",
]);

/** Converts the backend's comma-separated status summary without dropping any status. */
export function adaptClientCoverageSummary(dto: ClientCoverageSummaryDto): ClientCoverageSummary {
  const statuses = dto.billingCoverageSummary
    .split(",")
    .map((value) => value.trim().toUpperCase() as BillingCoverageStatus)
    .filter((value, index, values) => BILLING_COVERAGE_STATUSES.has(value) && values.indexOf(value) === index) as BillingCoverageStatus[];
  const billingCoverageStatuses: BillingCoverageStatus[] = statuses.length > 0 ? statuses : ["UNKNOWN"];

  return {
    clientProfileUid: dto.clientProfileUid,
    clientName: dto.clientName,
    parentClientProfileUid: dto.parentClientProfileUid,
    parentClientName: dto.parentClientName,
    pmsMappingCount: dto.pmsMappingCount,
    ebillingMappingCount: dto.ebillingMappingCount,
    externalIdentifierCount: dto.pmsMappingCount + dto.ebillingMappingCount,
    billingCoverageStatuses,
    // The list summary does not carry confirmer metadata. Keep NOT_REQUIRED visibly pending;
    // detail at the selected date supplies the authoritative second-user confirmation state.
    billingCoveragePendingConfirmation: billingCoverageStatuses.includes("NOT_REQUIRED"),
    guidelineCoverageStatus: dto.guidelineCoverageStatus,
    guidelineMissingReason: dto.guidelineMissingReason ?? null,
    approvalRequirementSummary: dto.approvalRequirementSummary ?? "UNKNOWN",
    coverageGaps: dto.coverageGaps ?? [],
    ratesStatus: dto.ratesStatus ?? "NONE",
    guidelineRequestStatus: dto.guidelineRequestStatus ?? null,
    subEntityCount: dto.subEntityCount ?? 0,
  };
}

/** Maps the backend detail wire names and billing-record uid into the panel's view model. */
export function adaptClientCoverageDetail(dto: ClientCoverageDetailDto): ClientCoverageDetail {
  const hierarchy = dto.hierarchyHistory.length > 0
    ? dto.hierarchyHistory
    : dto.hierarchyAtDate
      ? [dto.hierarchyAtDate]
      : [];

  return {
    clientProfileUid: dto.clientProfileUid,
    clientName: dto.clientName,
    asOf: dto.asOf,
    hierarchy,
    externalIdentifiers: dto.externalIdentifiers,
    matterIdentifiers: dto.matterIdentifiers ?? [],
    billingCoverage: dto.billingCoverageAtDate.map(adaptBillingCoverage),
    guidelineCoverageStatus: dto.guidelineCoverageStatus,
    approvalRequirement: dto.approvalRequirementsAtDate ?? null,
    approvalRequirementHistory: dto.approvalRequirementHistory ?? [],
    missingTermReason: dto.missingTermReason ?? null,
    billingCoverageMissingReason: dto.billingCoverageMissingReason ?? null,
    missingTermReasonHistory: dto.missingTermReasonHistory ?? [],
    latestGuidelineRequest: dto.latestGuidelineRequest ?? null,
    coverageGaps: dto.coverageGaps ?? [],
    subEntities: dto.subEntities ?? [],
    recordedGaps: dto.recordedGaps ?? [],
  };
}

function adaptBillingCoverage(dto: ClientBillingCoverageDto) {
  return {
    ...dto,
    coverageUid: dto.uid,
  };
}

export async function listClientCoverage(input: { asOf: string; page: number; size: number }, signal?: AbortSignal) {
  const dto = (await apiClient.get<ClientCoveragePageDto>(CLIENT_COVERAGE, { params: input, signal })).data;
  return adaptClientCoveragePage(dto);
}

export function adaptClientCoveragePage(dto: ClientCoveragePageDto): ClientCoveragePage {
  return {
    items: dto.items.map(adaptClientCoverageSummary),
    page: dto.page,
    size: dto.size,
    totalElements: dto.totalElements,
    hasNext: dto.hasNext,
  };
}

export async function getClientCoverage(clientProfileUid: string, asOf: string, signal?: AbortSignal) {
  const dto = (await apiClient.get<ClientCoverageDetailDto>(clientCoveragePath(clientProfileUid), { params: { asOf }, signal })).data;
  return adaptClientCoverageDetail(dto);
}

export interface ClientDirectoryContext {
  clientProfileUid: string;
  canonicalClientProfileUid: string;
  pmsClientNumber: string | null;
  parentClientProfileUid: string | null;
  parentClientName: string | null;
}

export async function getClientDirectoryContext(clientUids: string[], signal?: AbortSignal) {
  const params = new URLSearchParams();
  clientUids.forEach(uid => params.append("clientUid", uid));
  return (await apiClient.get<ClientDirectoryContext[]>("/api/v1/ratebook/client-coverage/directory-context", {
    params, signal,
  })).data;
}

export async function addClientHierarchy(clientProfileUid: string, input: CreateClientHierarchy) {
  const dto = (await apiClient.post<ClientCoverageDetailDto>(`${clientCoveragePath(clientProfileUid)}/hierarchy`, input)).data;
  return adaptClientCoverageDetail(dto);
}

export async function addClientExternalIdentifier(clientProfileUid: string, input: CreateClientExternalIdentifier) {
  const dto = (await apiClient.post<ClientCoverageDetailDto>(`${clientCoveragePath(clientProfileUid)}/external-identifiers`, input)).data;
  return adaptClientCoverageDetail(dto);
}

export async function listClientMatterIdentifiers(clientProfileUid: string, signal?: AbortSignal) {
  return (await apiClient.get<ClientMatterIdentifier[]>(`${clientCoveragePath(clientProfileUid)}/matter-identifiers`, { signal })).data;
}

export async function addClientMatterIdentifier(clientProfileUid: string, input: CreateClientMatterIdentifier) {
  const dto = (await apiClient.post<ClientCoverageDetailDto>(`${clientCoveragePath(clientProfileUid)}/matter-identifiers`, input)).data;
  return adaptClientCoverageDetail(dto);
}

export async function addClientBillingCoverage(clientProfileUid: string, input: CreateClientBillingCoverage) {
  const dto = (await apiClient.post<ClientCoverageDetailDto>(`${clientCoveragePath(clientProfileUid)}/billing-coverage`, input)).data;
  return adaptClientCoverageDetail(dto);
}

export async function confirmClientBillingCoverage(clientProfileUid: string, coverageUid: string) {
  const dto = (await apiClient.post<ClientCoverageDetailDto>(`${clientCoveragePath(clientProfileUid)}/billing-coverage/${encodeURIComponent(coverageUid)}/confirm`)).data;
  return adaptClientCoverageDetail(dto);
}

/** R04: records (or, with supersedesUid, replaces) the client's approval requirements. */
export async function addClientApprovalRequirement(clientProfileUid: string, input: CreateClientApprovalRequirement) {
  const dto = (await apiClient.post<ClientCoverageDetailDto>(`${clientCoveragePath(clientProfileUid)}/approval-requirements`, input)).data;
  return adaptClientCoverageDetail(dto);
}

/** R04: records why guidelines are missing or e-billing coverage is unknown. */
export async function addClientMissingTermReason(clientProfileUid: string, input: CreateClientMissingTermReason) {
  const dto = (await apiClient.post<ClientCoverageDetailDto>(`${clientCoveragePath(clientProfileUid)}/missing-term-reasons`, input)).data;
  return adaptClientCoverageDetail(dto);
}

/** REQ-052: commercial terms for a client on a date, from published guidelines and manual records. */
export async function getClientCommercialTerms(clientProfileUid: string, asOf?: string, signal?: AbortSignal) {
  return (await apiClient.get<CommercialTerms>(`${clientCoveragePath(clientProfileUid)}/commercial-terms`, {
    params: asOf ? { asOf } : undefined,
    signal,
  })).data;
}

export async function addClientCommercialTerm(clientProfileUid: string, input: SaveManualCommercialTerm) {
  return (await apiClient.post<ManualCommercialTerm>(`${clientCoveragePath(clientProfileUid)}/commercial-terms`, input)).data;
}

export async function updateClientCommercialTerm(clientProfileUid: string, termUid: string, input: SaveManualCommercialTerm) {
  return (await apiClient.put<ManualCommercialTerm>(`${clientCoveragePath(clientProfileUid)}/commercial-terms/${encodeURIComponent(termUid)}`, input)).data;
}
