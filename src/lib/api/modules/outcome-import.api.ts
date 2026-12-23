import { apiClient } from "@/lib/api/client";
import type { LedgerEventType } from "@/modules/commercial-billing/preflight/ledger.types";

const PATH = "/v1/preflight/outcome-imports";

export type OutcomeImportBatch = {
  uid: string;
  sourceSystem: string;
  fileName: string;
  fileDigest: string;
  rowCount: number;
  recordedRows: number;
  skippedRows: number;
  importedBy: string;
  importedAt: string;
};

export type OutcomeInvoiceCandidate = {
  invoiceUid: string;
  invoiceReference: string;
  clientName: string | null;
  currency: string;
};

export type OutcomeImportRow = {
  uid: string;
  rowNumber: number;
  invoiceReference: string | null;
  type: LedgerEventType | null;
  amount: number | null;
  currency: string | null;
  occurredOn: string | null;
  reasonText: string | null;
  confidence: string;
  notes: string[];
  matchStatus: "MATCHED" | "UNMATCHED" | "AMBIGUOUS" | "NO_REFERENCE";
  invoiceUid: string | null;
  invoiceClientName: string | null;
  invoiceCurrency: string | null;
  status: "NEEDS_REVIEW" | "RECORDED" | "SKIPPED";
  ledgerEventUid: string | null;
  manuallyCorrected: boolean;
  decisionNote: string | null;
  candidates: OutcomeInvoiceCandidate[];
};

export type OutcomeImportDetail = { batch: OutcomeImportBatch; rows: OutcomeImportRow[] };
export type OutcomeImportResult = { detail: OutcomeImportDetail; created: boolean };
export type OutcomeImportAction = { row: OutcomeImportRow; message: string };
export type OutcomeProposalCorrection = {
  invoiceReference: string;
  type: LedgerEventType;
  amount: number | null;
  currency: string | null;
  occurredOn: string | null;
  reasonText: string | null;
};

export async function importOutcomeExport(file: File, sourceSystem: string) {
  const form = new FormData();
  form.append("file", file);
  form.append("sourceSystem", sourceSystem);
  return (await apiClient.post<OutcomeImportResult>(PATH, form)).data.detail;
}

export async function importOutcomeNotifications(sourceSystem: string, text: string) {
  return (await apiClient.post<OutcomeImportResult>(`${PATH}/notifications`, { sourceSystem, text })).data.detail;
}

export async function listOutcomeImports(signal?: AbortSignal) {
  return (await apiClient.get<OutcomeImportBatch[]>(PATH, { signal })).data;
}

export async function getOutcomeImport(uid: string, signal?: AbortSignal) {
  return (await apiClient.get<OutcomeImportDetail>(`${PATH}/${encodeURIComponent(uid)}`, { signal })).data;
}

export async function searchOutcomeInvoices(importUid: string, rowUid: string, query: string, signal?: AbortSignal) {
  return (await apiClient.get<OutcomeInvoiceCandidate[]>(`${PATH}/${encodeURIComponent(importUid)}/rows/${encodeURIComponent(rowUid)}/invoice-candidates`, {
    params: { q: query }, signal,
  })).data;
}

export async function resolveOutcomeInvoice(importUid: string, rowUid: string, invoiceUid: string) {
  return (await apiClient.post<OutcomeImportAction>(`${PATH}/${encodeURIComponent(importUid)}/rows/${encodeURIComponent(rowUid)}/resolve`, { invoiceUid })).data;
}

export async function correctOutcomeProposal(importUid: string, rowUid: string, correction: OutcomeProposalCorrection) {
  return (await apiClient.patch<OutcomeImportAction>(`${PATH}/${encodeURIComponent(importUid)}/rows/${encodeURIComponent(rowUid)}`, correction)).data;
}

export async function recordImportedOutcome(importUid: string, rowUid: string) {
  return (await apiClient.post<OutcomeImportAction>(`${PATH}/${encodeURIComponent(importUid)}/rows/${encodeURIComponent(rowUid)}/record`)).data;
}

export async function skipImportedOutcome(importUid: string, rowUid: string, reason: string) {
  return (await apiClient.post<OutcomeImportAction>(`${PATH}/${encodeURIComponent(importUid)}/rows/${encodeURIComponent(rowUid)}/skip`, { reason })).data;
}
