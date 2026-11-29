import { apiClient } from "@/lib/api/client";
import type {
  BeforeAfterQuery, BeforeAfterReport, PreflightReport, ReportQuery,
} from "@/modules/commercial-billing/reports/preflight-reports.types";

const REPORTS = "/api/v1/preflight/reports";

/** Preflight reports (R20). Empty filter values are left out so the server applies its defaults. */
export async function getPreflightReport(query: ReportQuery, signal?: AbortSignal) {
  const params = Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined && value !== ""));
  return (await apiClient.get<PreflightReport>(REPORTS, { params, signal })).data;
}

/** PTP-6.10 before/after management report. Give all four dates or none (Lysp then picks the windows). */
export async function getBeforeAfterReport(query: BeforeAfterQuery, signal?: AbortSignal) {
  const params = Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined && value !== ""));
  return (await apiClient.get<BeforeAfterReport>(`${REPORTS}/before-after`, { params, signal })).data;
}
