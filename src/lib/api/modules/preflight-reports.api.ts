import { apiClient } from "@/lib/api/client";
import type { PreflightReport, ReportQuery } from "@/modules/commercial-billing/reports/preflight-reports.types";

const REPORTS = "/api/v1/preflight/reports";

/** Preflight reports (R20). Empty filter values are left out so the server applies its defaults. */
export async function getPreflightReport(query: ReportQuery, signal?: AbortSignal) {
  const params = Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined && value !== ""));
  return (await apiClient.get<PreflightReport>(REPORTS, { params, signal })).data;
}
