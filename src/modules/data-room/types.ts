export type DataCategory =
  | "PAST_MATTERS"
  | "TIME_ENTRIES"
  | "BILLING_HISTORY"
  | "RATE_CARD_HISTORY"
  | "MARKET_BENCHMARKS"
  | "CLIENT_OCG"
  | "MATTER_ASSUMPTIONS"
  | "OTHER";

export type FileType = "CSV" | "XLS" | "XLSX" | "PDF" | "DOC" | "DOCX" | "JSON" | "WORD" | "OTHER";

export type DatasetStatus = "PENDING" | "PROCESSING" | "COMPLETE" | "PARTIAL" | "FAILED";

export type DocumentStatus =
  | "UPLOADED"
  | "QUEUED"
  | "PROCESSING"
  | "PROCESSED"
  | "PROCESSING_FAILED"
  | "SKIPPED"
  /** A processing attempt held for a decision (for example an import mode); nothing was published. */
  | "REVIEW_REQUIRED";

/** How rows without a stable source ID are reconciled against what is already published. */
export type SourceImportMode = "INCREMENTAL" | "FULL_SNAPSHOT";

export type ColumnMappingStatus = "MAPPED" | "PARTIAL" | "UNMAPPED";

export type DataReadiness = "HIGH" | "MEDIUM" | "LOW";

// ABANDONED is written by the backend and branched on there alongside LOST; it was
// missing here, so those matters were invisible to the outcome filter.
export type MatterOutcome = "WON" | "LOST" | "SETTLED" | "ONGOING" | "ABANDONED";

export type DataComplexity = "LOW" | "MEDIUM" | "HIGH";

export interface DataRoomSummary {
  dataReadiness: DataReadiness;
  totalPastMatters: number;
  totalTimeEntries: number;
  processedDocumentsCount: number;
  totalDocumentsCount: number;
  coveredPracticeAreas: string[];
}

export interface Dataset {
  uid: string;
  name: string;
  category: DataCategory;
  description?: string;
  sourceSystem?: string;
  periodStart?: string; // ISO date string
  periodEnd?: string;   // ISO date string
  status: DatasetStatus;
  totalDocuments: number;
  processedDocuments: number;
  failedDocuments: number;
  skippedDocuments: number;
  totalRecords: number;
  createdAt: string;    // ISO date string
}

export interface DatasetStats {
  datasetUid: string;
  totalDocuments: number;
  processedDocuments: number;
  failedDocuments: number;
  totalRecordsExtracted: number;
}

export interface DataRoomDocument {
  uid: string;
  datasetUid: string;
  category: DataCategory;
  originalFilename: string;
  filePath: string;
  fileSizeBytes: number;
  fileType: FileType;
  status: DocumentStatus;
  recordsExtracted: number;
  rowsAttempted: number;
  rowsFailed: number;
  columnMappingStatus: ColumnMappingStatus;
  columnMapping: Record<string, string | null>;
  retryCount: number;
  createdAt?: string;
  processedAt?: string;
  errorMessage?: string;
  /** What processing concluded, in words: for a held import, why it was held and what to do. */
  processingNotes?: string | null;
}

export interface RowError {
  rowNumber: number;
  /** Canonical mapped field only; never an uploaded header or value. */
  field?: string;
  /** Stable category such as INVALID_FIELD_FORMAT or ROW_VALIDATION_FAILED. */
  errorCode?: string;
  errorMessage: string;
}

export interface ProcessingLog {
  uid: string;
  documentUid: string;
  attemptNumber: number;
  status: DocumentStatus;
  startedAt: string;
  completedAt?: string;
  rowsRead: number;
  rowsProcessed: number;
  rowsFailed: number;
  columnMapping: Record<string, string | null>;
  errorMessage?: string;
  rowErrors: RowError[];
}

export interface PastMatterRecord {
  uid: string;
  documentUid: string;
  matterReference: string;
  title: string;
  practiceAreaCode: string;
  clientType: string;
  totalFee: number;
  pricingModel: string;
  outcome: MatterOutcome;
  matterEndDate?: string;
  complexity: DataComplexity;
}

export interface TimeEntryRecord {
  uid: string;
  documentUid: string;
  matterReference: string;
  feeEarnerName: string;
  feeEarnerLevelCode: string;
  hours: number;
  taskDescription?: string;
  entryDate: string;
  billedRate: number;
  billedAmount: number;
}

export interface BillingHistoryRecord {
  uid: string;
  documentUid: string;
  matterReference: string;
  clientName: string;
  invoiceNumber: string;
  invoiceDate: string;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  status: string;
}

export interface RateCardHistoryRecord {
  uid: string;
  documentUid: string;
  rateCardName: string;
  feeEarnerLevelCode: string;
  practiceAreaCode: string;
  hourlyRate: number;
  currency: string;
  effectiveYear: number;
}

export interface MarketBenchmarkRecord {
  uid: string;
  documentUid: string;
  source: string;
  practiceAreaCode: string;
  jurisdiction: string;
  feeEarnerLevelCode: string;
  lowRate: number;
  medianRate: number;
  highRate: number;
  currency: string;
  surveyYear: number;
}

export interface ColumnMappingTemplate {
  uid: string;
  firmUid: string;
  category: DataCategory;
  sourceSystem: string;
  mapping: Record<string, string>;
  isDefault: boolean;
}

// Commands
export interface CreateDatasetCommand {
  name: string;
  category: DataCategory;
  description?: string;
  sourceSystem?: string;
  periodStart?: string;
  periodEnd?: string;
}

export interface UpdateColumnMappingCommand {
  /** Source header -> canonical field, matching the backend processor's stored shape. */
  [sourceHeader: string]: string | null;
}

export type TimeEntryAssessmentStatus = "AVAILABLE" | "PENDING" | "UNAVAILABLE";

export interface TimeEntryQualityCounts {
  storedRows: number;
  missingMatterReference: number;
  missingHours: number;
  nonPositiveHours: number;
  missingGrade: number;
  missingNarrative: number;
  rowsWithReferenceAndPositiveHours: number;
}

export interface TimeEntryQualityAssessment {
  documentUid: string;
  documentStatus: DocumentStatus;
  assessmentStatus: TimeEntryAssessmentStatus;
  counts: TimeEntryQualityCounts | null;
}

export interface SaveMappingTemplateCommand {
  category: DataCategory;
  sourceSystem: string;
  mapping: Record<string, string>;
}

export type FileStorageStatus = "ACTIVE" | "INACTIVE" | "PENDING" | "SUSPENDED" | "DELETED";

export interface FileMetadata {
  uid: string;
  fileName: string;
  filePath: string;
  fileSize: number;
  contentType: string;
  bucketName: string;
  uploadedBy?: string;
  status: FileStorageStatus;
  uploadedAt: string;
  createdAt: string;
  createdBy: string;
  updatedBy: string;
  deleted: boolean;
}

export type PmsSystemType = "CLIO_MANAGE" | "ADERANT" | "ELITE_3E" | "INTAPP" | "GENERIC_REST";

export type ClioManageRegion = "US" | "EU" | "CA" | "AU";

/** Read-only settings returned by the server; secrets are never returned. */
export interface ClioSettingsView {
  configured: boolean;
  secretConfigured?: boolean;
  clientId?: string;
  region?: ClioManageRegion;
  callbackUrl?: string;
  connectionStatus?: string;
}

export interface ClioConnectionView {
  uid: string;
  region: ClioManageRegion;
  accountName?: string;
  status: string;
  lastCompleteSyncAt?: string;
  recordCounts: Record<string, number>;
  financialSummary?: Record<string, Record<string, number>>;
}
export interface ClioRunView {
  uid: string;
  status: string;
  resourceCounts: Record<string, number>;
  pageCounts: Record<string, number>;
  errorCode?: string;
  startedAt?: string;
  finishedAt?: string;
}
export interface ClioSourceRecord {
  uid: string;
  resourceType: string;
  externalId: string;
  sourceVersion?: string;
  sourceUpdatedAt?: string;
  observedAt: string;
  simulated: boolean;
  sourcePayload: Record<string, unknown>;
}
export interface ClioConnectionRecords { connectionUid: string; records: ClioSourceRecord[] }

/** Counts recorded by one Clio sync run, per resource and in total. */
export interface ClioSyncCounts {
  fetched: number;
  created: number;
  updated: number;
  unchanged: number;
  deleted: number;
  restored: number;
  unmatched: number;
  ambiguous: number;
}
export type ClioSyncRunStatus = "QUEUED" | "RUNNING" | "SUCCEEDED" | "PARTIAL" | "FAILED" | "CANCELED";
export interface ClioSyncRun {
  uid: string;
  connectorUid: string;
  status: ClioSyncRunStatus;
  startedAt: string;
  finishedAt: string | null;
  errorClass: string | null;
  errorMessage: string | null;
  httpRetries: number;
  pagesFetched: number;
  totals: ClioSyncCounts;
  resources: Record<string, ClioSyncCounts>;
  held: ClioHeldDeletions | null;
}
/** Deletions a run held back because they exceeded the mass-deletion guard. */
export interface ClioHeldDeletions {
  resource: string;
  deletions: number;
  activeRecords: number;
  confirmedBy: string | null;
  confirmedAt: string | null;
  appliedByRunUid: string | null;
}
export type ClioIdentityStatus = "UNMATCHED" | "AMBIGUOUS";
export interface ClioIdentityReviewItem {
  uid: string;
  resourceType: "USER" | "CONTACT" | "MATTER" | "ACTIVITY" | "BILL" | "PAYMENT";
  externalId: string;
  label: string | null;
  identityStatus: ClioIdentityStatus;
  detail: string | null;
  recordVersion: number;
  updatedAt: string;
}

export interface PmsConnectorConfig {
  uid: string;
  firmUid: string;
  datasetUid: string;
  systemType: PmsSystemType;
  displayName: string;
  baseUrl: string;
  syncIntervalHours: number;
  active: boolean;
  lastSyncedAt?: string;
  lastSyncStatus?: string;
  lastSyncMessage?: string;
  /** Present once the Clio Manage OAuth fields are exposed by the API. */
  region?: ClioManageRegion;
}

export interface CreatePmsConnectorCommand {
  datasetUid: string;
  systemType: PmsSystemType;
  displayName: string;
  baseUrl: string;
  apiKey?: string;
  syncIntervalHours?: number;
}

export interface AuthorizeClioManageCommand {
  datasetUid: string;
  region: ClioManageRegion;
  displayName?: string;
}

export interface AuthorizeClioManageResponse {
  authorizationUrl: string;
}
