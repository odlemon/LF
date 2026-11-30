import { apiClient } from "../client";
import type { PaginatedResponse } from "./audit.api";
import type { AccessEvent, AccessEventFilters, AccessSession } from "@/modules/audit-trail/system-access/types";

const BASE = "/v1/audit/access";

/** A local calendar day's first or last instant, as UTC ISO, so a date filter means the viewer's own day. */
function dayBoundary(date: string, end: boolean): string | undefined {
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return undefined;
  const local = end ? new Date(y, m - 1, d, 23, 59, 59, 999) : new Date(y, m - 1, d, 0, 0, 0, 0);
  return local.toISOString();
}

function params(filters: AccessEventFilters): Record<string, string> {
  const out: Record<string, string> = {};
  if (filters.user?.trim()) out.user = filters.user.trim();
  if (filters.eventType && filters.eventType !== "ALL") out.eventType = filters.eventType;
  if (filters.surface && filters.surface !== "ALL") out.surface = filters.surface;
  if (filters.country?.trim()) out.country = filters.country.trim();
  if (filters.ip?.trim()) out.ip = filters.ip.trim();
  const from = filters.dateFrom ? dayBoundary(filters.dateFrom, false) : undefined;
  const to = filters.dateTo ? dayBoundary(filters.dateTo, true) : undefined;
  if (from) out.from = from;
  if (to) out.to = to;
  return out;
}

export const accessAuditApi = {
  list: async (filters: AccessEventFilters, page: number, size = 25): Promise<PaginatedResponse<AccessEvent>> => {
    const response = await apiClient.get<PaginatedResponse<AccessEvent>>(`${BASE}/events`, {
      params: { ...params(filters), page, size },
    });
    return response.data;
  },

  detail: async (uid: string): Promise<AccessEvent> => {
    const response = await apiClient.get<AccessEvent>(`${BASE}/events/${encodeURIComponent(uid)}`);
    return response.data;
  },

  timeline: async (user: string, dateFrom?: string, dateTo?: string): Promise<AccessSession[]> => {
    const response = await apiClient.get<AccessSession[]>(`${BASE}/timeline`, {
      params: { ...params({ dateFrom, dateTo }), user },
    });
    return response.data;
  },

  exportCsv: async (filters: AccessEventFilters): Promise<Blob> => {
    const response = await apiClient.get<Blob>(`${BASE}/events/export.csv`, {
      params: params(filters),
      responseType: "blob",
    });
    return response.data;
  },
};
