import { apiClient } from "@/lib/api/client";

/** Fetches a server-generated export and the file name from its Content-Disposition header. */
async function download(path: string) {
  const response = await apiClient.get<Blob>(path, { responseType: "blob" });
  const disposition = String(response.headers?.["content-disposition"] ?? "");
  const fileName = /filename="?([^";]+)"?/i.exec(disposition)?.[1]?.trim() || null;
  return { blob: response.data, fileName };
}

export type CheckExportKind = "report.pdf" | "report.xlsx" | "fix-pack.docx" | "fix-pack.xlsx";
export type RateCardExportKind = "rate-card.xlsx" | "rate-card.pdf";

export function downloadCheckExport(checkUid: string, kind: CheckExportKind) {
  return download(`/api/v1/preflight/checks/${encodeURIComponent(checkUid)}/exports/${kind}`);
}

export function downloadRateCardExport(agreementUid: string, kind: RateCardExportKind) {
  return download(`/api/v1/ratebook/agreements/${encodeURIComponent(agreementUid)}/exports/${kind}`);
}

/** REQ-130: the client coverage register at a date as Excel. */
export function downloadClientCoverageExport(asOf: string) {
  return download(`/api/v1/ratebook/client-coverage/export.xlsx?asOf=${encodeURIComponent(asOf)}`);
}
