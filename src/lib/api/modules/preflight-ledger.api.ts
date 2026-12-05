import { apiClient } from "@/lib/api/client";
import type { InvoiceLedger, LedgerEvent, RecordLedgerEvent } from "@/modules/commercial-billing/preflight/ledger.types";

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
  return (await apiClient.post<LedgerEvent>(`${INVOICES}/${encodeURIComponent(invoiceUid)}/ledger-events`, input)).data;
}

/** Corrects a recorded event by appending an OUTCOME_VOIDED event that points at it. A reason is required. */
export async function correctLedgerEvent(invoiceUid: string, eventUid: string, reason: string) {
  const occurredOn = new Date().toISOString().slice(0, 10);
  return recordLedgerEvent(invoiceUid, { type: "OUTCOME_VOIDED", occurredOn, reversesEventUid: eventUid, reasonText: reason });
}
