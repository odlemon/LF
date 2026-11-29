"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { dataRoomApi } from "@/lib/api/modules/dataroom.api";
import { apiErrorMessage, type ApiError } from "@/lib/apiError";
import {
  DataRoomSummary,
  Dataset,
  DataRoomDocument,
  ProcessingLog,
  CreateDatasetCommand,
  UpdateColumnMappingCommand,
  PmsConnectorConfig,
  CreatePmsConnectorCommand,
  AuthorizeClioManageCommand,
  TimeEntryQualityAssessment,
  SourceImportMode,
} from "../types";

type RecordType = "past-matters" | "time-entries" | "billing-history" | "rate-card-history" | "market-benchmarks";
type RecordFilters = Parameters<typeof dataRoomApi.getRecords>[1];
type RecordRow = Awaited<ReturnType<typeof dataRoomApi.getRecords>>["content"][number];

export function useDataRoomSummary() {
  const [summary, setSummary] = useState<DataRoomSummary | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSummary = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await dataRoomApi.getSummary();
      setSummary(data);
    } catch (err) {
      setError(apiErrorMessage(err, "Failed to load summary stats"));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    dataRoomApi
      .getSummary()
      .then(setSummary)
      .catch((err) => setError(apiErrorMessage(err, "Failed to load summary stats")))
      .finally(() => setIsLoading(false));
  }, []);

  return { summary, isLoading, error, refetch: fetchSummary };
}

export function useDatasets(filters: { category?: string; status?: string } = {}, page: number = 0) {
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [totalElements, setTotalElements] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Key filters by value to avoid unnecessary hook cycles
  const filterKey = JSON.stringify(filters);
  const stableFilters = useMemo(
    () => JSON.parse(filterKey) as { category?: string; status?: string },
    [filterKey]
  );

  // Show the loading state again whenever the query changes (adjusting state during render).
  const queryKey = `${filterKey}|${page}`;
  const [loadedKey, setLoadedKey] = useState(queryKey);
  if (loadedKey !== queryKey) {
    setLoadedKey(queryKey);
    setIsLoading(true);
    setError(null);
  }

  const fetchDatasets = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await dataRoomApi.listDatasets(stableFilters, page);
      setDatasets(data.content || []);
      setTotalPages(data.totalPages || 0);
      setTotalElements(data.totalElements || 0);
    } catch (err) {
      setError(apiErrorMessage(err, "Failed to load datasets"));
    } finally {
      setIsLoading(false);
    }
  }, [stableFilters, page]);

  const createDataset = useCallback(async (command: CreateDatasetCommand) => {
    setIsLoading(true);
    setError(null);
    try {
      const created = await dataRoomApi.createDataset(command);
      setDatasets((prev) => [created, ...prev]);
      return created;
    } catch (err) {
      const msg = apiErrorMessage(err, "Failed to create dataset");
      setError(msg);
      throw new Error(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const deleteDataset = useCallback(async (uid: string) => {
    setIsLoading(true);
    setError(null);
    try {
      await dataRoomApi.deleteDataset(uid);
      setDatasets((prev) => prev.filter((d) => d.uid !== uid));
    } catch (err) {
      const msg = apiErrorMessage(err, "Failed to delete dataset");
      setError(msg);
      throw new Error(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    dataRoomApi
      .listDatasets(stableFilters, page)
      .then((data) => {
        setDatasets(data.content || []);
        setTotalPages(data.totalPages || 0);
        setTotalElements(data.totalElements || 0);
      })
      .catch((err) => setError(apiErrorMessage(err, "Failed to load datasets")))
      .finally(() => setIsLoading(false));
  }, [stableFilters, page]);

  return {
    datasets,
    totalPages,
    totalElements,
    isLoading,
    error,
    createDataset,
    deleteDataset,
    refetch: fetchDatasets,
  };
}

export function usePmsConnectors() {
  const [connectors, setConnectors] = useState<PmsConnectorConfig[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchConnectors = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await dataRoomApi.listPmsConnectors();
      setConnectors(data || []);
    } catch (err) {
      setError(apiErrorMessage(err, "Failed to load PMS connectors"));
    } finally {
      setIsLoading(false);
    }
  }, []);

  const createConnector = useCallback(async (command: CreatePmsConnectorCommand) => {
    setError(null);
    try {
      const created = await dataRoomApi.createPmsConnector(command);
      setConnectors((prev) => [created, ...prev]);
      return created;
    } catch (err) {
      const msg = apiErrorMessage(err, "Failed to create PMS connector");
      setError(msg);
      throw new Error(msg);
    }
  }, []);

  const syncNow = useCallback(async (uid: string) => {
    setError(null);
    try {
      const updated = await dataRoomApi.syncPmsConnectorNow(uid);
      setConnectors((prev) => prev.map((c) => (c.uid === uid ? updated : c)));
      return updated;
    } catch (err) {
      const msg = apiErrorMessage(err, "Sync failed");
      setError(msg);
      throw new Error(msg);
    }
  }, []);

  const testConnection = useCallback(async (uid: string) => {
    return dataRoomApi.testPmsConnector(uid);
  }, []);

  const authorizeClioManage = useCallback(async (command: AuthorizeClioManageCommand) => {
    setError(null);
    try {
      return await dataRoomApi.authorizeClioManage(command);
    } catch (err) {
      const msg = apiErrorMessage(err, "Could not start Clio Manage authorization");
      setError(msg);
      throw new Error(msg);
    }
  }, []);

  useEffect(() => {
    dataRoomApi
      .listPmsConnectors()
      .then((data) => setConnectors(data || []))
      .catch((err) => setError(apiErrorMessage(err, "Failed to load PMS connectors")))
      .finally(() => setIsLoading(false));
  }, []);

  return {
    connectors,
    isLoading,
    error,
    createConnector,
    syncNow,
    testConnection,
    authorizeClioManage,
    refetch: fetchConnectors,
  };
}

export function useDatasetDetail(uid: string) {
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Show the loading state again when the uid changes (adjusting state during render).
  const [loadedUid, setLoadedUid] = useState(uid);
  if (loadedUid !== uid) {
    setLoadedUid(uid);
    if (uid) {
      setIsLoading(true);
      setError(null);
    }
  }

  const fetchDetail = useCallback(async () => {
    if (!uid) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await dataRoomApi.getDatasetDetail(uid);
      setDataset(data);
    } catch (err) {
      setError(apiErrorMessage(err, "Failed to load dataset details"));
    } finally {
      setIsLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    dataRoomApi
      .getDatasetDetail(uid)
      .then(setDataset)
      .catch((err) => setError(apiErrorMessage(err, "Failed to load dataset details")))
      .finally(() => setIsLoading(false));
  }, [uid]);

  return { dataset, isLoading, error, refetch: fetchDetail };
}

export function useDocuments(datasetUid: string, page: number = 0) {
  const [documents, setDocuments] = useState<DataRoomDocument[]>([]);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [totalElements, setTotalElements] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const queryKey = `${datasetUid}|${page}`;
  const [loadedKey, setLoadedKey] = useState(queryKey);
  if (loadedKey !== queryKey) {
    setLoadedKey(queryKey);
    if (datasetUid) {
      setIsLoading(true);
      setError(null);
    }
  }

  const fetchDocuments = useCallback(async (silent: boolean = false) => {
    if (!datasetUid) return;
    if (!silent) setIsLoading(true);
    setError(null);
    try {
      const data = await dataRoomApi.getDocuments(datasetUid, page);
      setDocuments(data.content || []);
      setTotalPages(data.totalPages || 0);
      setTotalElements(data.totalElements || 0);
    } catch (err) {
      setError(apiErrorMessage(err, "Failed to load documents"));
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, [datasetUid, page]);

  const retryDocument = useCallback(async (documentUid: string) => {
    try {
      await dataRoomApi.retryDocument(documentUid);
      // Trigger silent refresh
      fetchDocuments(true);
    } catch (err) {
      throw new Error(apiErrorMessage(err, "Failed to retry document processing"));
    }
  }, [fetchDocuments]);

  const deleteDocument = useCallback(async (documentUid: string) => {
    try {
      await dataRoomApi.deleteDocument(documentUid);
      setDocuments((prev) => prev.filter((d) => d.uid !== documentUid));
    } catch (err) {
      throw new Error(apiErrorMessage(err, "Failed to delete document"));
    }
  }, []);

  const updateColumnMapping = useCallback(async (
    documentUid: string,
    command: UpdateColumnMappingCommand
  ) => {
    try {
      await dataRoomApi.updateColumnMapping(documentUid, command);
      fetchDocuments(true);
    } catch (err) {
      throw new Error(apiErrorMessage(err, "Failed to update column mapping"));
    }
  }, [fetchDocuments]);

  // Poll while any document is queued or processing (every 3 seconds)
  const isPolling = documents.some(
    (doc) => doc.status === "PROCESSING" || doc.status === "QUEUED" || doc.status === "UPLOADED"
  );

  useEffect(() => {
    if (!isPolling) return;
    const timer = setTimeout(() => {
      fetchDocuments(true);
    }, 3000);
    return () => clearTimeout(timer);
  }, [documents, isPolling, fetchDocuments]);

  // Initial fetch on mount or page changes
  useEffect(() => {
    if (!datasetUid) return;
    dataRoomApi
      .getDocuments(datasetUid, page)
      .then((data) => {
        setDocuments(data.content || []);
        setTotalPages(data.totalPages || 0);
        setTotalElements(data.totalElements || 0);
      })
      .catch((err) => setError(apiErrorMessage(err, "Failed to load documents")))
      .finally(() => setIsLoading(false));
  }, [datasetUid, page]);

  return {
    documents,
    totalPages,
    totalElements,
    isLoading,
    isPolling,
    error,
    retryDocument,
    deleteDocument,
    updateColumnMapping,
    refetch: fetchDocuments,
  };
}

export function useAllDocuments(filters: { status?: string; datasetUid?: string } = {}, page: number = 0) {
  const [documents, setDocuments] = useState<DataRoomDocument[]>([]);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [totalElements, setTotalElements] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const filterKey = JSON.stringify(filters);
  const stableFilters = useMemo(
    () => JSON.parse(filterKey) as { status?: string; datasetUid?: string },
    [filterKey]
  );

  const queryKey = `${filterKey}|${page}`;
  const [loadedKey, setLoadedKey] = useState(queryKey);
  if (loadedKey !== queryKey) {
    setLoadedKey(queryKey);
    setIsLoading(true);
    setError(null);
  }

  const fetchAllDocuments = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await dataRoomApi.getAllDocuments(stableFilters, page);
      setDocuments(data.content || []);
      setTotalPages(data.totalPages || 0);
      setTotalElements(data.totalElements || 0);
    } catch (err) {
      setError(apiErrorMessage(err, "Failed to load documents list"));
    } finally {
      setIsLoading(false);
    }
  }, [stableFilters, page]);

  useEffect(() => {
    dataRoomApi
      .getAllDocuments(stableFilters, page)
      .then((data) => {
        setDocuments(data.content || []);
        setTotalPages(data.totalPages || 0);
        setTotalElements(data.totalElements || 0);
      })
      .catch((err) => setError(apiErrorMessage(err, "Failed to load documents list")))
      .finally(() => setIsLoading(false));
  }, [stableFilters, page]);

  return {
    documents,
    totalPages,
    totalElements,
    isLoading,
    error,
    refetch: fetchAllDocuments,
  };
}

export function useProcessingLog(documentUid: string) {
  const [logs, setLogs] = useState<ProcessingLog[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [loadedUid, setLoadedUid] = useState(documentUid);
  if (loadedUid !== documentUid) {
    setLoadedUid(documentUid);
    if (documentUid) {
      setIsLoading(true);
      setError(null);
    }
  }

  const fetchLogs = useCallback(async () => {
    if (!documentUid) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await dataRoomApi.getProcessingLog(documentUid);
      setLogs(data || []);
    } catch (err) {
      setError(apiErrorMessage(err, "Failed to load processing logs"));
    } finally {
      setIsLoading(false);
    }
  }, [documentUid]);

  useEffect(() => {
    if (!documentUid) return;
    dataRoomApi
      .getProcessingLog(documentUid)
      .then((data) => setLogs(data || []))
      .catch((err) => setError(apiErrorMessage(err, "Failed to load processing logs")))
      .finally(() => setIsLoading(false));
  }, [documentUid]);

  return { logs, isLoading, error, refetch: fetchLogs };
}

export function useRecords(
  recordType: RecordType,
  filters: RecordFilters = {},
  page: number = 0
) {
  const [records, setRecords] = useState<RecordRow[]>([]);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [totalElements, setTotalElements] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const filterKey = JSON.stringify(filters);
  const stableFilters = useMemo(() => JSON.parse(filterKey) as RecordFilters, [filterKey]);

  const queryKey = `${recordType}|${filterKey}|${page}`;
  const [loadedKey, setLoadedKey] = useState(queryKey);
  if (loadedKey !== queryKey) {
    setLoadedKey(queryKey);
    setIsLoading(true);
    setError(null);
  }

  const fetchRecords = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await dataRoomApi.getRecords(recordType, stableFilters, page);
      setRecords(data.content || []);
      setTotalPages(data.totalPages || 0);
      setTotalElements(data.totalElements || 0);
    } catch (err) {
      setError(apiErrorMessage(err, `Failed to load ${recordType} records`));
    } finally {
      setIsLoading(false);
    }
  }, [recordType, stableFilters, page]);

  useEffect(() => {
    dataRoomApi
      .getRecords(recordType, stableFilters, page)
      .then((data) => {
        setRecords(data.content || []);
        setTotalPages(data.totalPages || 0);
        setTotalElements(data.totalElements || 0);
      })
      .catch((err) => setError(apiErrorMessage(err, `Failed to load ${recordType} records`)))
      .finally(() => setIsLoading(false));
  }, [recordType, stableFilters, page]);

  return {
    records,
    totalPages,
    totalElements,
    isLoading,
    error,
    refetch: fetchRecords,
  };
}

export function useDocument(uid: string) {
  const [document, setDocument] = useState<DataRoomDocument | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [loadedUid, setLoadedUid] = useState(uid);
  if (loadedUid !== uid) {
    setLoadedUid(uid);
    if (uid) {
      setIsLoading(true);
      setError(null);
    }
  }

  const fetchDocument = useCallback(async () => {
    if (!uid) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await dataRoomApi.getDocument(uid);
      setDocument(data);
    } catch (err) {
      setError(apiErrorMessage(err, "Failed to load document"));
    } finally {
      setIsLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    dataRoomApi
      .getDocument(uid)
      .then(setDocument)
      .catch((err) => setError(apiErrorMessage(err, "Failed to load document")))
      .finally(() => setIsLoading(false));
  }, [uid]);

  return { document, isLoading, error, refetch: fetchDocument };
}

export function useTimeEntryQuality(
  documentUid: string,
  documentStatus?: DataRoomDocument["status"],
  enabled: boolean = true
) {
  const [assessment, setAssessment] = useState<TimeEntryQualityAssessment | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(enabled);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | undefined>();

  const fetchAssessment = useCallback(async (silent: boolean = false) => {
    if (!enabled || !documentUid) return;
    if (!silent) setIsLoading(true);
    setError(null);
    setErrorStatus(undefined);
    try {
      const data = await dataRoomApi.getTimeEntryQuality(documentUid);
      setAssessment(data);
    } catch (err) {
      setAssessment(null);
      setErrorStatus((err as ApiError & { response?: { status?: number } }).response?.status);
      setError(apiErrorMessage(err, "Failed to load time-entry quality"));
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, [documentUid, enabled]);

  useEffect(() => {
    if (!enabled || !documentUid) return;
    const timer = setTimeout(() => void fetchAssessment(), 0);
    return () => clearTimeout(timer);
  }, [documentStatus, documentUid, enabled, fetchAssessment]);

  useEffect(() => {
    if (assessment?.assessmentStatus !== "PENDING") return;
    const timer = setTimeout(() => void fetchAssessment(true), 3000);
    return () => clearTimeout(timer);
  }, [assessment, fetchAssessment]);

  return {
    assessment,
    isLoading,
    error,
    errorStatus,
    refetch: fetchAssessment,
  };
}

// Per-file batch progress is never tracked; exposed as a stable empty map.
const EMPTY_BATCH_PROGRESS: Record<string, number> = {};

export function useUpload(datasetUid: string) {
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);

  const uploadSingle = useCallback(async (file: File, importMode?: SourceImportMode) => {
    setIsUploading(true);
    setProgress(0);
    setError(null);
    try {
      const doc = await dataRoomApi.uploadDocument(datasetUid, file, (p) => {
        setProgress(p);
      }, importMode);
      return doc;
    } catch (err) {
      const msg = apiErrorMessage(err, "Failed to upload file");
      setError(msg);
      throw new Error(msg);
    } finally {
      setIsUploading(false);
    }
  }, [datasetUid]);

  const uploadBatch = useCallback(async (files: File[]) => {
    setIsUploading(true);
    setError(null);
    try {
      const docs = await dataRoomApi.uploadBatchDocuments(datasetUid, files);
      return docs;
    } catch (err) {
      const msg = apiErrorMessage(err, "Failed to batch upload files");
      setError(msg);
      throw new Error(msg);
    } finally {
      setIsUploading(false);
    }
  }, [datasetUid]);

  return {
    uploadSingle,
    uploadBatch,
    isUploading,
    progress,
    batchProgress: EMPTY_BATCH_PROGRESS,
    error,
  };
}
