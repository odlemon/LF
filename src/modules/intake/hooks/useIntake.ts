"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import toast from "react-hot-toast";
import { intakeApi } from "@/lib/api/modules/intake.api";
import { getClient } from "@/lib/api/modules/firm.api";
import {
  PricingRequest,
  IntakeMessage,
  IntakeAttachment,
  MatterScope,
  CreatePricingRequestCommand,
  CreatePhaseCommand,
  UpdatePhaseCommand,
  CreateTaskCommand,
  UpdateTaskCommand,
  CreateAssumptionCommand,
  AttachmentType,
  PricingRequestStatus,
} from "../types";
import { PaginatedResponse } from "@/types/api";
import { apiErrorMessage, type ApiError } from "@/lib/apiError";

/**
 * Filters directly on the real PricingRequestStatus enum (server-side, via the paginated
 * endpoint) rather than the old synthetic tab buckets - which combined DRAFT+IN_PROGRESS into
 * one "in_progress" tab and had no tab at all for SCOPE_GENERATED, silently hiding it from
 * every filter except "All".
 */
export function usePricingRequests(status?: PricingRequestStatus, page: number = 0, search?: string) {
  const [requests, setRequests] = useState<PricingRequest[]>([]);
  const [pagination, setPagination] = useState<Omit<PaginatedResponse<PricingRequest>, "content">>({
    totalElements: 0,
    totalPages: 0,
    size: 20,
    number: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Show the loading state again whenever the query changes (adjusting state during render).
  const queryKey = `${status ?? ""}|${page}|${search ?? ""}`;
  const [loadedKey, setLoadedKey] = useState(queryKey);
  if (loadedKey !== queryKey) {
    setLoadedKey(queryKey);
    setIsLoading(true);
    setError(null);
  }

  const applyPage = useCallback((data: PaginatedResponse<PricingRequest>) => {
    // The endpoint has no full-text search of its own yet - filtering the current page
    // client-side is a real, if page-scoped, improvement over no search at all.
    const term = search?.trim().toLowerCase();
    const filtered = term
      ? data.content.filter(
          (r) =>
            r.matterTitle?.toLowerCase().includes(term) ||
            r.clientName?.toLowerCase().includes(term)
        )
      : data.content;
    setRequests(filtered);
    setPagination({
      totalElements: data.totalElements,
      totalPages: data.totalPages,
      size: data.size,
      number: data.number,
    });
  }, [search]);

  const fetchRequests = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      applyPage(await intakeApi.listRequests({ status, page, size: 20 }));
    } catch (err) {
      setError(apiErrorMessage(err, "Failed to load pricing requests"));
    } finally {
      setIsLoading(false);
    }
  }, [status, page, applyPage]);

  useEffect(() => {
    intakeApi
      .listRequests({ status, page, size: 20 })
      .then(applyPage)
      .catch((err) => setError(apiErrorMessage(err, "Failed to load pricing requests")))
      .finally(() => setIsLoading(false));
  }, [status, page, applyPage]);

  const createRequest = useCallback(async (command: CreatePricingRequestCommand) => {
    const created = await intakeApi.createRequest(command);
    await fetchRequests();
    return created;
  }, [fetchRequests]);

  return {
    requests,
    pagination,
    isLoading,
    error,
    createRequest,
    refetch: fetchRequests,
  };
}

type WorkspaceLoad = {
  req: PricingRequest;
  msgs: IntakeMessage[];
  atts: IntakeAttachment[];
  scopeResult: MatterScope | null;
  resolvedClientName: string;
  scopeFetchError: string | null;
};

/** Parallel bootstrap of a request workspace — was a waterfall (detail → msgs/atts → client → scope). */
async function loadWorkspace(
  uid: string,
  onRequest: (req: PricingRequest) => void
): Promise<WorkspaceLoad> {
  const req = await intakeApi.getRequest(uid);
  onRequest(req);

  const wantsScope =
    req.scopeGenerated ||
    req.status === "SCOPE_GENERATED" ||
    req.status === "SCOPE_CONFIRMED" ||
    req.chatMode === "SCOPE_GENERATED" ||
    req.chatMode === "SCOPE_CONFIRMED";

  const clientPromise =
    req.clientName
      ? Promise.resolve(req.clientName)
      : req.clientProfileUid
        ? getClient(req.clientProfileUid)
            .then((c) => c.name)
            .catch(() => "Unknown client")
        : Promise.resolve("");

  let scopeFetchError: string | null = null;
  const [msgs, atts, scopeResult, resolvedClientName] = await Promise.all([
    intakeApi.getMessages(uid),
    intakeApi.listAttachments(uid),
    wantsScope
      ? intakeApi.getScope(uid).catch((err: unknown) => {
          // A 404 means no scope exists yet, the normal pre-generation state. Anything
          // else (a 500 from bad data, a network failure) is a real failure the scope
          // panel needs to show as an error, not silently read as "not generated yet".
          if ((err as (ApiError & { response?: { status?: number } }) | null)?.response?.status !== 404) {
            scopeFetchError = apiErrorMessage(err, "Failed to load the generated scope");
          }
          return null;
        })
      : Promise.resolve(null),
    clientPromise,
  ]);

  return { req, msgs, atts, scopeResult, resolvedClientName, scopeFetchError };
}

export function useRequestWorkspace(uid: string) {
  const [request, setRequest] = useState<PricingRequest | null>(null);
  const [clientName, setClientName] = useState<string>("");
  const [messages, setMessages] = useState<IntakeMessage[]>([]);
  const [attachments, setAttachments] = useState<IntakeAttachment[]>([]);
  const [scope, setScope] = useState<MatterScope | null>(null);
  const [scopeGenerated, setScopeGenerated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scopeError, setScopeError] = useState<string | null>(null);

  const [loadedUid, setLoadedUid] = useState(uid);
  if (loadedUid !== uid) {
    setLoadedUid(uid);
    if (uid) {
      setIsLoading(true);
      setError(null);
    }
  }

  const applyWorkspace = useCallback((result: WorkspaceLoad) => {
    setMessages(result.msgs);
    setAttachments(result.atts);
    setClientName(result.resolvedClientName);

    if (result.scopeResult?.phases?.length) {
      setScope(result.scopeResult);
      setScopeGenerated(true);
      setScopeError(null);
    } else {
      setScope(null);
      setScopeGenerated(Boolean(result.req.scopeGenerated));
      setScopeError(result.scopeFetchError);
    }
  }, []);

  const fetchAll = useCallback(async () => {
    if (!uid) return;
    setIsLoading(true);
    setError(null);
    try {
      applyWorkspace(await loadWorkspace(uid, setRequest));
    } catch (err) {
      setError(apiErrorMessage(err, "Failed to load request"));
    } finally {
      setIsLoading(false);
    }
  }, [uid, applyWorkspace]);

  useEffect(() => {
    if (!uid) return;
    loadWorkspace(uid, setRequest)
      .then(applyWorkspace)
      .catch((err) => setError(apiErrorMessage(err, "Failed to load request")))
      .finally(() => setIsLoading(false));
  }, [uid, applyWorkspace]);

  return {
    request,
    clientName,
    messages,
    setMessages,
    attachments,
    setAttachments,
    scope,
    setScope,
    scopeError,
    scopeGenerated,
    setScopeGenerated,
    isLoading,
    error,
    refetch: fetchAll,
    setRequest,
  };
}

export { useIntakeChat } from "./useIntakeChat";

export function useAttachments(
  uid: string,
  initialAttachments: IntakeAttachment[],
  onAttachmentsChange?: (attachments: IntakeAttachment[]) => void
) {
  const [attachments, setAttachments] = useState<IntakeAttachment[]>(initialAttachments);
  const [uploadingFiles, setUploadingFiles] = useState<Record<string, "uploading" | "done" | "error">>({});

  // Re-sync when the caller hands in a new list (adjusting state during render).
  const [syncedAttachments, setSyncedAttachments] = useState(initialAttachments);
  if (syncedAttachments !== initialAttachments) {
    setSyncedAttachments(initialAttachments);
    setAttachments(initialAttachments);
  }

  const syncAttachments = useCallback(
    (next: IntakeAttachment[]) => {
      setAttachments(next);
      onAttachmentsChange?.(next);
    },
    [onAttachmentsChange]
  );

  const attach = useCallback(
    async (file: File, attachmentType: AttachmentType = "OTHER") => {
      const key = file.name;
      setUploadingFiles((prev) => ({ ...prev, [key]: "uploading" }));
      try {
        const created = await intakeApi.attachFile(uid, file, attachmentType);
        syncAttachments([...attachments, created]);
        setUploadingFiles((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
        toast.success(`${created.fileName || file.name} attached — Lysp can use it in chat`);
      } catch {
        setUploadingFiles((prev) => ({ ...prev, [key]: "error" }));
        toast.error(`Failed to attach ${file.name}`);
        throw new Error("upload failed");
      }
    },
    [uid, attachments, syncAttachments]
  );

  const deleteAttachment = useCallback(
    async (attachmentUid: string) => {
      await intakeApi.deleteAttachment(uid, attachmentUid);
      syncAttachments(attachments.filter((a) => a.uid !== attachmentUid));
    },
    [uid, attachments, syncAttachments]
  );

  const isAttaching = Object.values(uploadingFiles).some((s) => s === "uploading");

  return {
    attachments,
    uploadingFiles,
    attach,
    deleteAttachment,
    isAttaching,
    setAttachments: syncAttachments,
  };
}

export function useScope(
  uid: string,
  initialScope: MatterScope | null,
  onScopeChange?: (scope: MatterScope | null) => void,
  onRequestUpdate?: (request: PricingRequest) => void
) {
  const [scope, setScope] = useState<MatterScope | null>(initialScope);
  const [isLoading, setIsLoading] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // Re-sync when the caller hands in a new scope (adjusting state during render).
  const [syncedScope, setSyncedScope] = useState(initialScope);
  if (syncedScope !== initialScope) {
    setSyncedScope(initialScope);
    setScope(initialScope);
  }

  // The latest scope, for edits that build on it. An edit tells the caller about the new scope, which sets
  // the caller's state, so that call belongs here in the handler: made inside a setScope updater it ran
  // while React was rendering and set another component's state mid-render.
  const scopeRef = useRef(scope);
  useEffect(() => {
    scopeRef.current = scope;
  }, [scope]);

  const updateScopeState = useCallback(
    (next: MatterScope | null) => {
      scopeRef.current = next;
      setScope(next);
      onScopeChange?.(next);
    },
    [onScopeChange]
  );

  const editScope = useCallback(
    (edit: (current: MatterScope) => MatterScope) => {
      const current = scopeRef.current;
      if (current) updateScopeState(edit(current));
    },
    [updateScopeState]
  );

  const reloadScope = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await intakeApi.getScope(uid);
      updateScopeState(data);
      return data;
    } finally {
      setIsLoading(false);
    }
  }, [uid, updateScopeState]);

  const updatePhase = useCallback(
    async (phaseUid: string, command: UpdatePhaseCommand) => {
      const updated = await intakeApi.updatePhase(uid, phaseUid, command);
      editScope((prev) => ({
        ...prev,
        phases: prev.phases.map((p) => (p.uid === phaseUid ? { ...p, ...updated, tasks: p.tasks } : p)),
      }));
      return updated;
    },
    [uid, editScope]
  );

  const addPhase = useCallback(
    async (command: CreatePhaseCommand) => {
      const created = await intakeApi.addPhase(uid, command);
      editScope((prev) => ({ ...prev, phases: [...prev.phases, { ...created, tasks: created.tasks ?? [] }] }));
      return created;
    },
    [uid, editScope]
  );

  const deletePhase = useCallback(
    async (phaseUid: string) => {
      await intakeApi.deletePhase(uid, phaseUid);
      editScope((prev) => ({ ...prev, phases: prev.phases.filter((p) => p.uid !== phaseUid) }));
    },
    [uid, editScope]
  );

  const updateTask = useCallback(
    async (phaseUid: string, taskUid: string, command: UpdateTaskCommand) => {
      const updated = await intakeApi.updateTask(uid, phaseUid, taskUid, command);
      editScope((prev) => ({
        ...prev,
        phases: prev.phases.map((p) =>
          p.uid === phaseUid
            ? { ...p, tasks: p.tasks.map((t) => (t.uid === taskUid ? { ...t, ...updated } : t)) }
            : p
        ),
      }));
      return updated;
    },
    [uid, editScope]
  );

  const addTask = useCallback(
    async (phaseUid: string, command: CreateTaskCommand) => {
      const created = await intakeApi.addTask(uid, phaseUid, command);
      editScope((prev) => ({
        ...prev,
        phases: prev.phases.map((p) =>
          p.uid === phaseUid ? { ...p, tasks: [...p.tasks, created] } : p
        ),
      }));
      return created;
    },
    [uid, editScope]
  );

  const deleteTask = useCallback(
    async (phaseUid: string, taskUid: string) => {
      await intakeApi.deleteTask(uid, phaseUid, taskUid);
      editScope((prev) => ({
        ...prev,
        phases: prev.phases.map((p) =>
          p.uid === phaseUid ? { ...p, tasks: p.tasks.filter((t) => t.uid !== taskUid) } : p
        ),
      }));
    },
    [uid, editScope]
  );

  const addAssumption = useCallback(
    async (command: CreateAssumptionCommand) => {
      const created = await intakeApi.addAssumption(uid, command);
      editScope((prev) => ({ ...prev, assumptions: [...prev.assumptions, created] }));
      return created;
    },
    [uid, editScope]
  );

  const deleteAssumption = useCallback(
    async (assumptionUid: string) => {
      await intakeApi.deleteAssumption(uid, assumptionUid);
      editScope((prev) => ({
        ...prev,
        assumptions: prev.assumptions.filter((a) => a.uid !== assumptionUid),
      }));
    },
    [uid, editScope]
  );

  const confirmScope = useCallback(async () => {
    setIsConfirming(true);
    try {
      const updated = await intakeApi.confirmScope(uid);
      onRequestUpdate?.(updated);
      return updated;
    } finally {
      setIsConfirming(false);
    }
  }, [uid, onRequestUpdate]);

  const resetScope = useCallback(async () => {
    setIsResetting(true);
    try {
      const updated = await intakeApi.resetScope(uid);
      onRequestUpdate?.(updated);
      await reloadScope();
      return updated;
    } finally {
      setIsResetting(false);
    }
  }, [uid, onRequestUpdate, reloadScope]);

  return {
    scope,
    isLoading,
    isConfirming,
    isResetting,
    updatePhase,
    addPhase,
    deletePhase,
    updateTask,
    addTask,
    deleteTask,
    addAssumption,
    deleteAssumption,
    confirmScope,
    resetScope,
    reloadScope,
    setScope: updateScopeState,
  };
}
