import { apiClient } from "@/lib/api/client";
import type { InvoiceLedger, OutcomeCorrection, RecordLedgerEvent, RecordedLedgerEvent } from "@/modules/commercial-billing/preflight/ledger.types";

const INVOICES = "/api/v1/preflight/invoices";

/** Timeline, linked revisions and the reconciliation summary for one invoice (R21/R22). */
export async function getInvoiceLedger(invoiceUid: string, signal?: AbortSignal) {
  return (await apiClient.get<InvoiceLedger>(`${INVOICES}/${encodeURIComponent(invoiceUid)}/ledger`, { signal })).data;
}

/**
 * Records one ledger event. 201 = new, 200 = the same request was already recorded (safe retry),
 * 409 = the source transaction ID or idempotency key was used with different details.
 */
export async function recordLedgerEvent(invoiceUid: string, input: RecordLedgerEvent) {
  return (await apiClient.post<RecordedLedgerEvent>(`${INVOICES}/${encodeURIComponent(invoiceUid)}/ledger-events`, input)).data;
}

/** Corrects a wrongly recorded outcome through its own endpoint (admin, pricing director or publisher only). Reason required. */
export async function correctLedgerEvent(invoiceUid: string, correction: OutcomeCorrection) {
  return (await apiClient.post<RecordedLedgerEvent>(`${INVOICES}/${encodeURIComponent(invoiceUid)}/outcome-corrections`, correction)).data;
}
