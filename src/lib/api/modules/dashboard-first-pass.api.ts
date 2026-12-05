import { apiClient } from "@/lib/api/client";

/** UAT 4 item 4: the dashboard's invoice first-pass figure for one client (GET /api/v1/analytics/dashboard/first-pass). */
export interface ClientFirstPass {
  clientUid: string;
  clientName: string | null;
  from: string;
  to: string;
  decided: number;
  accepted: number;
  /** One decimal, like Analytics; null below the minimum. */
  firstPassAcceptance: number | null;
  insufficientInvoices: boolean;
  minimumInvoices: number;
  /** "Too few invoices: needs 3 with an outcome; n so far" when below the minimum. */
  message: string | null;
  currencyBreakdown: { currency: string; decided: number; accepted: number }[];
  scopeNote: string;
}

export interface FirstPassClientOption { uid: string; name: string }

export async function getClientFirstPass(query: { clientProfileUid: string; from?: string; to?: string }, signal?: AbortSignal) {
  return (await apiClient.get<ClientFirstPass>("/api/v1/analytics/dashboard/first-pass", { params: query, signal })).data;
}

/** The clients the caller may see (walled clients are left out by the server), optionally filtered by name. */
export async function listFirstPassClients(query: string, signal?: AbortSignal) {
  return (await apiClient.get<FirstPassClientOption[]>("/api/v1/analytics/dashboard/first-pass/clients", {
    params: query ? { query } : {}, signal,
  })).data;
}
