import { apiClient } from "../client";
import { ENDPOINTS } from "../endpoints";
import {
  normalizePricingRequest,
  normalizeIntakeMessage,
  normalizeMatterScope,
  normalizeMatterPhase,
  normalizePhaseTask,
  normalizeScopeAssumption,
  normalizeAttachment,
  dedupeIntakeMessages,
} from "../normalize";
import { PaginatedResponse } from "@/types/api";
import {
  PricingRequest,
  IntakeMessage,
  IntakeAttachment,
  MatterScope,
  SendMessageResponse,
  CreatePricingRequestCommand,
  SendMessageCommand,
  CreatePhaseCommand,
  UpdatePhaseCommand,
  CreateTaskCommand,
  UpdateTaskCommand,
  CreateAssumptionCommand,
  MatterPhase,
  PhaseTask,
  ScopeAssumption,
  AttachmentType,
  ListPricingRequestsParams,
  PricingRequestStatus,
} from "@/modules/intake/types";

function normalizePaginatedPricingRequests(
  data: unknown
): PaginatedResponse<PricingRequest> {
  if (data && typeof data === "object" && "content" in data) {
    const page = data as PaginatedResponse<Record<string, unknown>>;
    return {
      ...page,
      content: (page.content ?? []).map((item) =>
        normalizePricingRequest(item as Record<string, unknown>)
      ),
    };
  }
  if (Array.isArray(data)) {
    const content = data.map((item) =>
      normalizePricingRequest(item as Record<string, unknown>)
    );
    return {
      content,
      totalElements: content.length,
      totalPages: 1,
      size: content.length,
      number: 0,
    };
  }
  return {
    content: [],
    totalElements: 0,
    totalPages: 0,
    size: 0,
    number: 0,
  };
}

export const intakeApi = {
  createRequest: async (command: CreatePricingRequestCommand): Promise<PricingRequest> => {
    const body: Record<string, string> = {
      clientProfileUid: command.clientProfileUid,
      title: command.title,
    };
    if (command.practiceAreaUid) {
      body.practiceAreaUid = command.practiceAreaUid;
    }
    if (command.officeCode) {
      body.officeCode = command.officeCode;
    }
    if (command.matterReference?.trim()) {
      body.matterReference = command.matterReference.trim();
    }
    const res = await apiClient.post(ENDPOINTS.PRICING_REQUESTS.CREATE, body);
    return normalizePricingRequest(res.data as Record<string, unknown>);
  },

  listRequests: async (
    params: ListPricingRequestsParams = {}
  ): Promise<PaginatedResponse<PricingRequest>> => {
    const { status, page = 0, size = 20, sort = "createdAt,desc" } = params;
    const query: Record<string, string | number> = { page, size, sort };
    if (status) query.status = status;
    const res = await apiClient.get(ENDPOINTS.PRICING_REQUESTS.LIST, { params: query });
    return normalizePaginatedPricingRequests(res.data);
  },

  getRequest: async (uid: string): Promise<PricingRequest> => {
    const res = await apiClient.get(ENDPOINTS.PRICING_REQUESTS.DETAIL(uid));
    return normalizePricingRequest(res.data as Record<string, unknown>);
  },

  cancelRequest: async (uid: string): Promise<PricingRequest> => {
    const res = await apiClient.post(ENDPOINTS.PRICING_REQUESTS.CANCEL(uid));
    return normalizePricingRequest(res.data as Record<string, unknown>);
  },

  /** BR-1.1: set (or clear with null) when the matter is expected to start. */
  setExpectedStartDate: async (uid: string, expectedStartDate: string | null): Promise<PricingRequest> => {
    const res = await apiClient.put(
      `/api/v1/pricing-requests/${encodeURIComponent(uid)}/expected-start-date`,
      { expectedStartDate },
    );
    return normalizePricingRequest(res.data as Record<string, unknown>);
  },

  sendMessage: async (uid: string, command: SendMessageCommand): Promise<SendMessageResponse> => {
    const res = await apiClient.post(
      ENDPOINTS.PRICING_REQUESTS.MESSAGES(uid),
      command
    );
    const data = res.data as Record<string, unknown>;
    return {
      userMessage: normalizeIntakeMessage(
        (data.userMessage ?? {}) as Record<string, unknown>
      ),
      aiMessage: normalizeIntakeMessage(
        (data.aiMessage ?? {}) as Record<string, unknown>
      ),
      scopeGenerated: Boolean(data.scopeGenerated),
      scope:
        data.scope && typeof data.scope === "object"
          ? normalizeMatterScope(data.scope as Record<string, unknown>)
          : null,
    };
  },

  getMessages: async (uid: string): Promise<IntakeMessage[]> => {
    const res = await apiClient.get(
      ENDPOINTS.PRICING_REQUESTS.MESSAGES(uid)
    );
    const data = res.data;
    const items: unknown[] = Array.isArray(data)
      ? data
      : data && typeof data === "object" && "content" in data && Array.isArray(data.content)
      ? data.content
      : [];
    return dedupeIntakeMessages(
      items.map((item) =>
        normalizeIntakeMessage(item as Record<string, unknown>)
      )
    );
  },

  attachFile: async (
    uid: string,
    file: File,
    attachmentType: AttachmentType = "OTHER"
  ): Promise<IntakeAttachment> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("attachmentType", attachmentType);
    const res = await apiClient.post(
      ENDPOINTS.PRICING_REQUESTS.ATTACHMENTS(uid),
      formData,
      { headers: { "Content-Type": "multipart/form-data" } }
    );
    return normalizeAttachment(res.data as Record<string, unknown>);
  },

  deleteAttachment: async (uid: string, attachmentUid: string): Promise<void> => {
    await apiClient.delete(ENDPOINTS.PRICING_REQUESTS.ATTACHMENT(uid, attachmentUid));
  },

  listAttachments: async (uid: string): Promise<IntakeAttachment[]> => {
    const res = await apiClient.get(
      ENDPOINTS.PRICING_REQUESTS.ATTACHMENTS(uid)
    );
    const data = res.data;
    const items: unknown[] = Array.isArray(data)
      ? data
      : data && typeof data === "object" && "content" in data && Array.isArray((data as { content: unknown[] }).content)
        ? (data as { content: unknown[] }).content
        : [];
    return items.map((item) =>
      normalizeAttachment(item as Record<string, unknown>)
    );
  },

  getScope: async (uid: string): Promise<MatterScope> => {
    const res = await apiClient.get(ENDPOINTS.PRICING_REQUESTS.SCOPE(uid));
    return normalizeMatterScope(res.data as Record<string, unknown>);
  },

  updatePhase: async (
    uid: string,
    phaseUid: string,
    command: UpdatePhaseCommand
  ): Promise<MatterPhase> => {
    const res = await apiClient.put(
      ENDPOINTS.PRICING_REQUESTS.PHASE(uid, phaseUid),
      command
    );
    return normalizeMatterPhase(res.data as Record<string, unknown>);
  },

  /** R10 manual path: a blank, editable scope when AI is unavailable or not permitted for the client. */
  startManualScope: async (uid: string): Promise<MatterScope> => {
    const res = await apiClient.post(`${ENDPOINTS.PRICING_REQUESTS.SCOPE(uid)}/manual`);
    return normalizeMatterScope(res.data as Record<string, unknown>);
  },

  addPhase: async (uid: string, command: CreatePhaseCommand): Promise<MatterPhase> => {
    const res = await apiClient.post(ENDPOINTS.PRICING_REQUESTS.PHASES(uid), command);
    return normalizeMatterPhase(res.data as Record<string, unknown>);
  },

  deletePhase: async (uid: string, phaseUid: string): Promise<void> => {
    await apiClient.delete(ENDPOINTS.PRICING_REQUESTS.PHASE(uid, phaseUid));
  },

  updateTask: async (
    uid: string,
    phaseUid: string,
    taskUid: string,
    command: UpdateTaskCommand
  ): Promise<PhaseTask> => {
    const res = await apiClient.put(
      ENDPOINTS.PRICING_REQUESTS.TASK(uid, phaseUid, taskUid),
      command
    );
    return normalizePhaseTask(res.data as Record<string, unknown>, phaseUid);
  },

  addTask: async (
    uid: string,
    phaseUid: string,
    command: CreateTaskCommand
  ): Promise<PhaseTask> => {
    const res = await apiClient.post(
      ENDPOINTS.PRICING_REQUESTS.TASKS(uid, phaseUid),
      command
    );
    return normalizePhaseTask(res.data as Record<string, unknown>, phaseUid);
  },

  deleteTask: async (uid: string, phaseUid: string, taskUid: string): Promise<void> => {
    await apiClient.delete(ENDPOINTS.PRICING_REQUESTS.TASK(uid, phaseUid, taskUid));
  },

  addAssumption: async (
    uid: string,
    command: CreateAssumptionCommand
  ): Promise<ScopeAssumption> => {
    const res = await apiClient.post(
      ENDPOINTS.PRICING_REQUESTS.ASSUMPTIONS(uid),
      {
        description: command.description,
        assumptionType: command.type,
      }
    );
    return normalizeScopeAssumption(res.data as Record<string, unknown>);
  },

  deleteAssumption: async (uid: string, assumptionUid: string): Promise<void> => {
    await apiClient.delete(ENDPOINTS.PRICING_REQUESTS.ASSUMPTION(uid, assumptionUid));
  },

  confirmScope: async (uid: string): Promise<PricingRequest> => {
    const res = await apiClient.post(ENDPOINTS.PRICING_REQUESTS.CONFIRM_SCOPE(uid));
    return normalizePricingRequest(res.data as Record<string, unknown>);
  },

  resetScope: async (uid: string): Promise<PricingRequest> => {
    const res = await apiClient.post(ENDPOINTS.PRICING_REQUESTS.RESET_SCOPE(uid));
    return normalizePricingRequest(res.data as Record<string, unknown>);
  },

  restoreScope: async (
    uid: string,
    payload: import("@/modules/intake/utils/scopeSnapshot").ScopeRestorePayload
  ): Promise<MatterScope> => {
    const res = await apiClient.post(ENDPOINTS.PRICING_REQUESTS.RESTORE_SCOPE(uid), payload);
    return normalizeMatterScope(res.data as Record<string, unknown>);
  },
};

export type { PricingRequestStatus };
