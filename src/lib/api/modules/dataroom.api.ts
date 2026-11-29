import { apiClient } from "../client";
import { ENDPOINTS } from "../endpoints";
import {
  DataRoomSummary,
  Dataset,
  DataRoomDocument,
  FileMetadata,
  ProcessingLog,
  CreateDatasetCommand,
  UpdateColumnMappingCommand,
  PmsConnectorConfig,
  CreatePmsConnectorCommand,
  ClioSettingsView,
  ClioManageRegion,
  ClioConnectionView,
  ClioRunView,
  ClioConnectionRecords,
  ClioSyncRun,
  ClioIdentityReviewItem,
  AuthorizeClioManageCommand,
  AuthorizeClioManageResponse,
  TimeEntryQualityAssessment,
  SourceImportMode,
} from "@/modules/data-room/types";
import { PaginatedResponse } from "./audit.api";

/**
 * One row from the records browser endpoints. The five record types share this flattened
 * shape; each type only populates its own columns.
 */
export interface DataRoomRecordRow {
  uid: string;
  matterReference: string;
  title: string;
  practiceAreaCode: string;
  clientType: string;
  pricingModel: string;
  outcome: string;
  matterEndDate: string;
  complexity: string;
  feeEarnerName: string;
  feeEarnerLevelCode: string;
  taskDescription: string;
  entryDate: string;
  clientName: string;
  invoiceNumber: string;
  invoiceDate: string;
  status: string;
  currency: string;
  rateCardName: string;
  jurisdiction: string;
  source: string;
  totalFee: number;
  hours: number;
  billedRate: number;
  billedAmount: number;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  hourlyRate: number;
  lowRate: number;
  medianRate: number;
  highRate: number;
  effectiveYear: number;
  surveyYear: number;
}

export const dataRoomApi = {
  getClioSettings: async (): Promise<ClioSettingsView> => {
    const response = await apiClient.get<ClioSettingsView>(ENDPOINTS.DATA_ROOM.CLIO_SETTINGS);
    return response.data;
  },
  saveClioSettings: async (settings: { clientId: string; clientSecret?: string; region: ClioManageRegion }): Promise<ClioSettingsView> => {
    const response = await apiClient.put<ClioSettingsView>(ENDPOINTS.DATA_ROOM.CLIO_SETTINGS, settings);
    return response.data;
  },
  listClioConnections: async (): Promise<ClioConnectionView[]> => (await apiClient.get<ClioConnectionView[]>(ENDPOINTS.DATA_ROOM.CLIO_CONNECTIONS)).data,
  authorizeClio: async (payload: { region: ClioManageRegion; connectionUid?: string }): Promise<{ authorizationUrl: string; expiresAt: string }> => (await apiClient.post(ENDPOINTS.DATA_ROOM.CLIO_AUTHORIZE, payload)).data,
  syncClio: async (uid: string): Promise<ClioRunView> => (await apiClient.post<ClioRunView>(ENDPOINTS.DATA_ROOM.CLIO_SYNC(uid))).data,
  getClioRun: async (uid: string, runUid: string): Promise<ClioRunView> => (await apiClient.get<ClioRunView>(ENDPOINTS.DATA_ROOM.CLIO_RUN(uid, runUid))).data,
  getClioRecords: async (uid: string): Promise<ClioConnectionRecords> => (await apiClient.get<ClioConnectionRecords>(ENDPOINTS.DATA_ROOM.CLIO_RECORDS(uid))).data,
  disconnectClio: async (uid: string): Promise<{ status: string; upstreamRevoked: boolean }> => (await apiClient.post(ENDPOINTS.DATA_ROOM.CLIO_DISCONNECT(uid))).data,
  getSummary: async (): Promise<DataRoomSummary> => {
    const response = await apiClient.get<DataRoomSummary>(ENDPOINTS.DATA_ROOM.SUMMARY);
    return response.data;
  },

  listDatasets: async (
    filters: { category?: string; status?: string },
    page: number,
    size: number = 20,
    sort: string = "createdAt,desc"
  ): Promise<PaginatedResponse<Dataset>> => {
    const params: Record<string, string | number> = { page, size, sort };
    if (filters.category && filters.category !== "ALL") {
      params.category = filters.category;
    }
    if (filters.status && filters.status !== "ALL") {
      params.status = filters.status;
    }
    const response = await apiClient.get<PaginatedResponse<Dataset>>(
      ENDPOINTS.DATA_ROOM.DATASETS,
      { params }
    );
    return response.data;
  },

  createDataset: async (command: CreateDatasetCommand): Promise<Dataset> => {
    const response = await apiClient.post<Dataset>(
      ENDPOINTS.DATA_ROOM.DATASETS,
      command
    );
    return response.data;
  },

  deleteDataset: async (uid: string): Promise<void> => {
    await apiClient.delete(ENDPOINTS.DATA_ROOM.DATASET_BY_UID(uid));
  },

  getDatasetDetail: async (uid: string): Promise<Dataset> => {
    const response = await apiClient.get<Dataset>(ENDPOINTS.DATA_ROOM.DATASET_BY_UID(uid));
    return response.data;
  },

  getDocument: async (uid: string): Promise<DataRoomDocument> => {
    const response = await apiClient.get<DataRoomDocument>(ENDPOINTS.DATA_ROOM.DOCUMENT_BY_UID(uid));
    return response.data;
  },

  getTimeEntryQuality: async (uid: string): Promise<TimeEntryQualityAssessment> => {
    const response = await apiClient.get<TimeEntryQualityAssessment>(
      ENDPOINTS.DATA_ROOM.DOCUMENT_TIME_ENTRY_QUALITY(uid)
    );
    return response.data;
  },

  getDocuments: async (
    datasetUid: string,
    page: number,
    size: number = 20
  ): Promise<PaginatedResponse<DataRoomDocument>> => {
    const response = await apiClient.get<PaginatedResponse<DataRoomDocument>>(
      ENDPOINTS.DATA_ROOM.DATASET_DOCUMENTS(datasetUid),
      { params: { page, size } }
    );
    return response.data;
  },

  getAllDocuments: async (
    filters: { status?: string; datasetUid?: string },
    page: number,
    size: number = 20
  ): Promise<PaginatedResponse<DataRoomDocument>> => {
    const params: Record<string, string | number> = { page, size };
    if (filters.status) params.status = filters.status;
    if (filters.datasetUid) params.datasetUid = filters.datasetUid;
    
    const response = await apiClient.get<PaginatedResponse<DataRoomDocument>>(
      ENDPOINTS.DATA_ROOM.DOCUMENTS,
      { params }
    );
    return response.data;
  },

  uploadDocument: async (
    datasetUid: string,
    file: File,
    onProgress?: (progress: number) => void,
    importMode?: SourceImportMode
  ): Promise<DataRoomDocument> => {
    const formData = new FormData();
    formData.append("file", file);
    if (importMode) formData.append("importMode", importMode);

    const response = await apiClient.post<DataRoomDocument>(
      ENDPOINTS.DATA_ROOM.DATASET_DOCUMENTS(datasetUid),
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        onUploadProgress: (progressEvent) => {
          if (onProgress && progressEvent.total) {
            const progress = Math.round(
              (progressEvent.loaded * 100) / progressEvent.total
            );
            onProgress(progress);
          }
        },
      }
    );
    return response.data;
  },

  uploadBatchDocuments: async (
    datasetUid: string,
    files: File[]
  ): Promise<DataRoomDocument[]> => {
    const formData = new FormData();
    files.forEach((file) => {
      formData.append("files", file);
    });

    const response = await apiClient.post<DataRoomDocument[]>(
      ENDPOINTS.DATA_ROOM.DATASET_DOCUMENTS_BATCH(datasetUid),
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );
    return response.data;
  },

  deleteDocument: async (uid: string): Promise<void> => {
    await apiClient.delete(ENDPOINTS.DATA_ROOM.DOCUMENT_BY_UID(uid));
  },

  getProcessingLog: async (documentUid: string): Promise<ProcessingLog[]> => {
    const response = await apiClient.get<ProcessingLog[]>(
      ENDPOINTS.DATA_ROOM.DOCUMENT_LOG(documentUid)
    );
    return response.data;
  },

  retryDocument: async (documentUid: string): Promise<void> => {
    await apiClient.post(ENDPOINTS.DATA_ROOM.DOCUMENT_RETRY(documentUid));
  },

  updateColumnMapping: async (
    documentUid: string,
    mapping: UpdateColumnMappingCommand
  ): Promise<void> => {
    await apiClient.put(
      ENDPOINTS.DATA_ROOM.DOCUMENT_MAPPING(documentUid),
      mapping
    );
  },

  getRecords: async (
    recordType: "past-matters" | "time-entries" | "billing-history" | "rate-card-history" | "market-benchmarks",
    filters: Record<string, unknown>,
    page: number,
    size: number = 20
  ): Promise<PaginatedResponse<DataRoomRecordRow>> => {
    let endpoint = "";
    switch (recordType) {
      case "past-matters":
        endpoint = ENDPOINTS.DATA_ROOM.RECORDS_PAST_MATTERS;
        break;
      case "time-entries":
        endpoint = ENDPOINTS.DATA_ROOM.RECORDS_TIME_ENTRIES;
        break;
      case "billing-history":
        endpoint = ENDPOINTS.DATA_ROOM.RECORDS_BILLING;
        break;
      case "rate-card-history":
        endpoint = ENDPOINTS.DATA_ROOM.RECORDS_RATE_HISTORY;
        break;
      case "market-benchmarks":
        endpoint = ENDPOINTS.DATA_ROOM.RECORDS_BENCHMARKS;
        break;
    }

    const params: Record<string, unknown> = { page, size, ...filters };
    
    // Map dates to ISO format
    if (params.dateFrom) params.dateFrom = `${params.dateFrom}T00:00:00`;
    if (params.dateTo) params.dateTo = `${params.dateTo}T23:59:59`;

    const response = await apiClient.get<PaginatedResponse<DataRoomRecordRow>>(endpoint, { params });
    return response.data;
  },

  saveMappingTemplate: async (payload: {
    category: string;
    sourceSystem: string;
    mapping: Record<string, string>;
  }): Promise<unknown> => {
    const response = await apiClient.post(ENDPOINTS.DATA_ROOM.MAPPING_TEMPLATES, payload);
    return response.data;
  },

  // File Storage
  listFiles: async (): Promise<FileMetadata[]> => {
    const response = await apiClient.get<FileMetadata[]>(ENDPOINTS.DATA_ROOM.FILE_STORAGE);
    return response.data;
  },

  getFile: async (uid: string): Promise<FileMetadata> => {
    const response = await apiClient.get<FileMetadata>(ENDPOINTS.DATA_ROOM.FILE_STORAGE_BY_UID(uid));
    return response.data;
  },

  uploadFile: async (
    file: File,
    uploadedBy?: string,
    onProgress?: (progress: number) => void
  ): Promise<FileMetadata> => {
    const formData = new FormData();
    formData.append("file", file);
    if (uploadedBy) formData.append("uploadedBy", uploadedBy);

    const response = await apiClient.post<FileMetadata>(
      ENDPOINTS.DATA_ROOM.FILE_STORAGE,
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        onUploadProgress: (progressEvent) => {
          if (onProgress && progressEvent.total) {
            onProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
          }
        },
      }
    );
    return response.data;
  },

  deleteFile: async (uid: string): Promise<void> => {
    await apiClient.delete(ENDPOINTS.DATA_ROOM.FILE_STORAGE_BY_UID(uid));
  },

  /**
   * Fetches a stored file's bytes. The API authenticates with the bearer token only, so a plain
   * link to the download URL (a browser navigation, no Authorization header) is refused with 401.
   */
  downloadFile: async (uid: string): Promise<Blob> => {
    const response = await apiClient.get<Blob>(ENDPOINTS.DATA_ROOM.FILE_STORAGE_DOWNLOAD(uid), {
      responseType: "blob",
    });
    return response.data;
  },

  listPmsConnectors: async (): Promise<PmsConnectorConfig[]> => {
    const response = await apiClient.get<PmsConnectorConfig[]>(ENDPOINTS.DATA_ROOM.PMS_CONNECTORS);
    return response.data;
  },

  listClioSyncRuns: async (connectorUid: string, limit = 20): Promise<ClioSyncRun[]> => {
    const response = await apiClient.get<ClioSyncRun[]>(ENDPOINTS.DATA_ROOM.PMS_CONNECTOR_CLIO_SYNC_RUNS(connectorUid), { params: { limit } });
    return response.data;
  },

  confirmClioHeldDeletions: async (connectorUid: string, runUid: string): Promise<ClioSyncRun> => {
    const response = await apiClient.post<ClioSyncRun>(ENDPOINTS.DATA_ROOM.PMS_CONNECTOR_CLIO_CONFIRM_DELETIONS(connectorUid, runUid));
    return response.data;
  },

  listClioIdentityReview: async (connectorUid: string): Promise<ClioIdentityReviewItem[]> => {
    const response = await apiClient.get<ClioIdentityReviewItem[]>(ENDPOINTS.DATA_ROOM.PMS_CONNECTOR_CLIO_IDENTITY_REVIEW(connectorUid));
    return response.data;
  },

  authorizeClioManage: async (command: AuthorizeClioManageCommand): Promise<AuthorizeClioManageResponse> => {
    const response = await apiClient.post<AuthorizeClioManageResponse>(
      ENDPOINTS.DATA_ROOM.PMS_CONNECTOR_CLIO_AUTHORIZE,
      command
    );
    return response.data;
  },

  createPmsConnector: async (command: CreatePmsConnectorCommand): Promise<PmsConnectorConfig> => {
    const response = await apiClient.post<PmsConnectorConfig>(
      ENDPOINTS.DATA_ROOM.PMS_CONNECTORS,
      command
    );
    return response.data;
  },

  syncPmsConnectorNow: async (uid: string): Promise<PmsConnectorConfig> => {
    const response = await apiClient.post<PmsConnectorConfig>(
      ENDPOINTS.DATA_ROOM.PMS_CONNECTOR_SYNC_NOW(uid)
    );
    return response.data;
  },

  testPmsConnector: async (uid: string): Promise<{ reachable: boolean }> => {
    const response = await apiClient.post<{ reachable: boolean }>(
      ENDPOINTS.DATA_ROOM.PMS_CONNECTOR_TEST(uid)
    );
    return response.data;
  },
};
