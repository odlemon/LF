export type GuidelineCoverageStatus = "PUBLISHED" | "MISSING" | "AMBIGUOUS";

export type MissingTermScope = "GUIDELINES" | "EBILLING_COVERAGE";
export type MissingTermReasonCode =
  | "REQUESTED_AWAITING_CLIENT"
  | "CLIENT_HAS_NO_GUIDELINES"
  | "NOT_YET_REQUESTED"
  | "CLIENT_DECLINED_TO_SHARE"
  | "OTHER";

/** R04: effective-dated client approval requirement. Append-only; a change supersedes the prior row. */
export interface ClientApprovalRequirement {
  uid: string;
  clientProfileUid: string;
  poRequired: boolean;
  poNumber: string | null;
  prebillApprovalRequired: boolean;
  approvalThresholdAmount: number | null;
  approvalThresholdCurrency: string | null;
  approverContact: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  sourceReference: string | null;
  changeReason: string | null;
  recordedBy: string | null;
  recordedAt: string | null;
  supersededBy: string | null;
  supersededAt: string | null;
}

/** R04: why guidelines are missing or e-billing coverage is unknown. */
export interface ClientMissingTermReason {
  uid: string;
  clientProfileUid: string;
  termScope: MissingTermScope;
  reasonCode: MissingTermReasonCode;
  note: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  recordedBy: string | null;
  recordedAt: string | null;
  supersededBy: string | null;
  supersededAt: string | null;
}

export interface GuidelineRequestStatusSummary {
  uid: string;
  status: string;
  dueOn: string | null;
  updatedAt: string;
  open: boolean;
}

export interface ClientCoverageGap {
  code: string;
  label: string;
}

export interface CreateClientApprovalRequirement {
  poRequired: boolean;
  poNumber: string | null;
  prebillApprovalRequired: boolean;
  approvalThresholdAmount: number | null;
  approvalThresholdCurrency: string | null;
  approverContact: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  sourceReference: string;
  changeReason: string | null;
  supersedesUid: string | null;
}

export interface CreateClientMissingTermReason {
  termScope: MissingTermScope;
  reasonCode: MissingTermReasonCode;
  note: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  supersedesUid: string | null;
}

export type BillingCoverageStatus = "UNKNOWN" | "PENDING" | "COVERED" | "NOT_COVERED" | "NOT_REQUIRED";

/** Backend enum values returned by ClientCoverageModels.BillingCoverageStatus. */
export type ClientCoverageWireStatus = Exclude<BillingCoverageStatus, "PENDING">;

/** Raw list DTO from GET /api/v1/ratebook/client-coverage. */
export interface ClientCoverageSummaryDto {
  clientProfileUid: string;
  clientName: string;
  parentClientProfileUid: string | null;
  parentClientName: string | null;
  pmsMappingCount: number;
  ebillingMappingCount: number;
  billingCoverageSummary: string;
  guidelineCoverageStatus: GuidelineCoverageStatus;
  /** R04: reason recorded for missing guidelines at the date, if any. */
  guidelineMissingReason?: MissingTermReasonCode | null;
  /** R04: "PO_REQUIRED, PREBILL_APPROVAL", "NONE" or "UNKNOWN" (nothing recorded). */
  approvalRequirementSummary?: string;
  /** R04: client-record gap codes at the date. */
  coverageGaps?: string[];
  /** Whether agreed rates are live on the date, agreed but not live, still a draft, or none. */
  ratesStatus?: RatesCoverageStatus;
  /** Status of the client's open tracked guideline request, if any. */
  guidelineRequestStatus?: string | null;
  /** Clients recorded as sub-entities of this client at the date (same rule as the record's hierarchy). */
  subEntityCount?: number;
}

export type RatesCoverageStatus = "LIVE" | "AGREED_NOT_LIVE" | "PROPOSED" | "NONE";

export interface ClientCoveragePageDto {
  items: ClientCoverageSummaryDto[];
  page: number;
  size: number;
  totalElements: number;
  hasNext: boolean;
}

/** Normalized model consumed by the coverage panel. */
export interface ClientCoverageSummary {
  clientProfileUid: string;
  clientName: string;
  parentClientProfileUid: string | null;
  parentClientName: string | null;
  pmsMappingCount: number;
  ebillingMappingCount: number;
  externalIdentifierCount: number;
  billingCoverageStatuses: BillingCoverageStatus[];
  /** NOT_REQUIRED is kept pending in the list until detail confirms the second-user state. */
  billingCoveragePendingConfirmation: boolean;
  guidelineCoverageStatus: GuidelineCoverageStatus;
  guidelineMissingReason: MissingTermReasonCode | null;
  approvalRequirementSummary: string;
  coverageGaps: string[];
  ratesStatus: RatesCoverageStatus;
  guidelineRequestStatus: string | null;
  subEntityCount: number;
}

export interface ClientCoveragePage {
  items: ClientCoverageSummary[];
  page: number;
  size: number;
  totalElements: number;
  hasNext: boolean;
}

export interface ClientHierarchyRecord {
  uid?: string;
  clientProfileUid?: string;
  parentClientProfileUid: string;
  parentClientName?: string | null;
  effectiveFrom: string;
  effectiveTo?: string | null;
  sourceReference?: string | null;
  changeReason?: string | null;
  recordedBy?: string | null;
  recordedAt?: string | null;
  supersededBy?: string | null;
  supersededAt?: string | null;
}

export interface ClientExternalIdentifier {
  uid?: string;
  clientProfileUid?: string;
  systemNamespace: string;
  sourceSystem: string;
  identifierType: string;
  identifierValue: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  sourceReference?: string | null;
  recordedBy?: string | null;
  recordedAt?: string | null;
  supersededBy?: string | null;
  supersededAt?: string | null;
}

export type MatterIdentifierNamespace = "PMS" | "EBILLING" | "CLIO_MANAGE";
/** Mirrors ClientCoverageModels.IdentifierType on the backend; any other value is rejected. */
export type ExternalIdentifierType = "CLIENT" | "ENTITY";

/** Mirrors ClientCoverageModels.IdentifierNamespace. */
export const IDENTIFIER_NAMESPACE_OPTIONS: { value: MatterIdentifierNamespace; label: string }[] = [
  { value: "CLIO_MANAGE", label: "Clio Manage" },
  { value: "PMS", label: "Practice management (PMS)" },
  { value: "EBILLING", label: "E-billing" },
];

export const EXTERNAL_IDENTIFIER_TYPE_OPTIONS: { value: ExternalIdentifierType; label: string }[] = [
  { value: "CLIENT", label: "Client ID" },
  { value: "ENTITY", label: "Billing entity ID" },
];

/** Exact external matter ID linked to an existing Ratebook client/matter pair. */
export interface ClientMatterIdentifier {
  uid: string;
  clientProfileUid: string;
  clientName: string;
  matterReference: string;
  systemNamespace: MatterIdentifierNamespace;
  sourceSystem: string;
  identifierValue: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  sourceReference: string | null;
  recordedBy: string | null;
  recordedAt: string | null;
  supersededBy: string | null;
  supersededAt: string | null;
  correctionReason: string | null;
}

export interface ClientBillingCoverage {
  /** View-model alias for the backend BillingCoverage.uid. */
  coverageUid: string;
  clientProfileUid?: string;
  platform: string | null;
  status: BillingCoverageStatus;
  effectiveFrom: string;
  effectiveTo?: string | null;
  changeReason?: string | null;
  sourceReference?: string | null;
  recordedBy?: string | null;
  recordedAt?: string | null;
  confirmedBy?: string | null;
  confirmedAt?: string | null;
  supersededBy?: string | null;
  supersededAt?: string | null;
}

/** Raw detail DTO from GET/POST /api/v1/ratebook/client-coverage/{clientProfileUid}. */
export interface ClientCoverageDetailDto {
  recordedGaps?: import("@/lib/api/modules/ratebook.api").RecordedCoverageGap[];
  clientProfileUid: string;
  clientName: string;
  asOf: string;
  guidelineCoverageStatus: "PUBLISHED" | "MISSING" | "AMBIGUOUS";
  hierarchyCoverageStatus: "RESOLVED" | "MISSING" | "AMBIGUOUS";
  hierarchyAtDate: ClientHierarchyRecord | null;
  hierarchyHistory: ClientHierarchyRecord[];
  externalIdentifiers: ClientExternalIdentifier[];
  matterIdentifiers?: ClientMatterIdentifier[];
  billingCoverageAtDate: ClientBillingCoverageDto[];
  billingCoverageHistory: ClientBillingCoverageDto[];
  approvalRequirementsAtDate?: ClientApprovalRequirement | null;
  approvalRequirementHistory?: ClientApprovalRequirement[];
  missingTermReason?: ClientMissingTermReason | null;
  billingCoverageMissingReason?: ClientMissingTermReason | null;
  missingTermReasonHistory?: ClientMissingTermReason[];
  latestGuidelineRequest?: GuidelineRequestStatusSummary | null;
  coverageGaps?: ClientCoverageGap[];
  subEntities?: ClientSubEntity[];
}

/** A client whose recorded parent at the selected date is the client being read. */
export interface ClientSubEntity {
  clientProfileUid: string;
  clientName: string;
  effectiveFrom: string;
  effectiveTo: string | null;
}

/** Raw billing record DTO uses uid, not coverageUid. */
export interface ClientBillingCoverageDto extends Omit<ClientBillingCoverage, "coverageUid" | "status"> {
  uid: string;
  status: ClientCoverageWireStatus;
}

/** Normalized view model used by the existing panel. */
export interface ClientCoverageDetail {
  recordedGaps: import("@/lib/api/modules/ratebook.api").RecordedCoverageGap[];
  clientProfileUid: string;
  clientName: string;
  asOf: string;
  hierarchy: ClientHierarchyRecord[];
  externalIdentifiers: ClientExternalIdentifier[];
  matterIdentifiers: ClientMatterIdentifier[];
  billingCoverage: ClientBillingCoverage[];
  guidelineCoverageStatus: GuidelineCoverageStatus;
  approvalRequirement: ClientApprovalRequirement | null;
  approvalRequirementHistory: ClientApprovalRequirement[];
  missingTermReason: ClientMissingTermReason | null;
  billingCoverageMissingReason: ClientMissingTermReason | null;
  missingTermReasonHistory: ClientMissingTermReason[];
  latestGuidelineRequest: GuidelineRequestStatusSummary | null;
  coverageGaps: ClientCoverageGap[];
  subEntities: ClientSubEntity[];
}

export interface CreateClientHierarchy {
  parentClientProfileUid: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  sourceReference: string | null;
  changeReason: string;
}

export interface CreateClientExternalIdentifier {
  systemNamespace: MatterIdentifierNamespace;
  sourceSystem: string;
  identifierType: ExternalIdentifierType;
  identifierValue: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  sourceReference: string | null;
}

export interface CreateClientMatterIdentifier {
  systemNamespace: MatterIdentifierNamespace;
  sourceSystem: string;
  identifierValue: string;
  matterReference: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  sourceReference: string;
  supersedesUid: string | null;
  correctionReason: string | null;
}

export interface CreateClientBillingCoverage {
  platform: string;
  status: Exclude<BillingCoverageStatus, "UNKNOWN" | "PENDING">;
  effectiveFrom: string;
  effectiveTo: string | null;
  changeReason: string;
  sourceReference: string | null;
}

/* ---------- REQ-052: commercial terms by source and audience ---------- */

export type CommercialTermsGuidelineStatus = "PUBLISHED" | "MISSING" | "AMBIGUOUS";

/** A term read from a published guideline. Read-only in Ratebook; carries its clause and quote. */
export interface GuidelineCommercialTerm {
  guidelineUid: string;
  guidelineVersion: number;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  code: string;
  title: string;
  statement: string;
  clause: string | null;
  quote: string | null;
  documentReference: string | null;
}

export interface ManualCommercialTerm {
  uid: string;
  clientProfileUid: string;
  title: string;
  termText: string;
  audienceInternal: boolean;
  audienceClientFacing: boolean;
  documentReference: string;
  recordedBy: string | null;
  recordedAt: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface CommercialTerms {
  clientProfileUid: string;
  asOf: string;
  guidelineStatus: CommercialTermsGuidelineStatus;
  guidelineTerms: GuidelineCommercialTerm[];
  manualTerms: ManualCommercialTerm[];
  ratesRouted?: boolean;
  pricingRequestUrl?: string | null;
  pricingTeamName?: string | null;
}

export interface SaveManualCommercialTerm {
  title: string;
  termText: string;
  audienceInternal: boolean;
  audienceClientFacing: boolean;
  documentReference: string;
}
