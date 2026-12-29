"use client";

import Link from "next/link";
import { useState } from "react";
import { apiClient } from "@/lib/api/client";
import type { InvoiceCheckDetail } from "./preflight.types";
import { ClientField, helpClassName, labelClassName, linkClassName, useBillingClients } from "./billing-ui";

type BillKey = { connectorUid: string; billExternalId: string };
type SourceLine = {
  sourceLineId: string;
  activityExternalId: string | null;
  userExternalId: string | null;
  matterExternalId: string | null;
  activityHours: number | null;
  activityRate: number | null;
  billRate: number | null;
};
type BillPreview = BillKey & {
  invoiceReference: string;
  clientExternalId: string;
  matterExternalIds: string[];
  currency: string | null;
  currencyRedacted: boolean;
  latestCheckUid: string | null;
  lines: SourceLine[];
  unresolvedReasons: string[];
};

function endpoint(key: BillKey) {
  return `/api/v1/preflight/clio/connectors/${encodeURIComponent(key.connectorUid)}/bills/${encodeURIComponent(key.billExternalId)}`;
}

export function ClioBillCheck({ invoiceReference, canWrite }: { invoiceReference: string; canWrite: boolean }) {
  const clients = useBillingClients();
  const [keys, setKeys] = useState<BillKey[]>([]);
  const [bill, setBill] = useState<BillPreview>();
  const [client, setClient] = useState("");
  const [matter, setMatter] = useState("");
  const [sourceMatter, setSourceMatter] = useState("");
  const [currency, setCurrency] = useState("");
  const [currencyEvidence, setCurrencyEvidence] = useState("");
  const [mappings, setMappings] = useState<Record<string, { timekeeperId: string; grade: string }>>({});
  const [result, setResult] = useState<InvoiceCheckDetail>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(key: BillKey) {
    setBusy(true);
    setError("");
    try {
      const preview = (await apiClient.get<BillPreview>(endpoint(key))).data;
      setBill(preview);
      setSourceMatter(preview.matterExternalIds.length === 1 ? preview.matterExternalIds[0] : "");
    } catch {
      setError("The bill could not be opened. Check the client mapping and your rate access.");
    } finally {
      setBusy(false);
    }
  }

  async function find() {
    setBusy(true);
    setError("");
    try {
      const matches = (await apiClient.get<BillKey[]>("/api/v1/preflight/clio/bills", {
        params: { invoiceReference },
      })).data;
      setKeys(matches);
      if (matches.length === 1) await load(matches[0]);
      if (!matches.length) setError("No imported Clio bill matches this reference.");
    } catch {
      setError("Check the Clio sync and record an exact client mapping for the connector before opening this bill.");
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!bill) return;
    setBusy(true);
    setError("");
    try {
      const checked = (await apiClient.post<InvoiceCheckDetail>(`${endpoint(bill)}/check`, {
        clientProfileUid: client,
        matterReference: matter,
        sourceMatterExternalId: sourceMatter,
        confirmedCurrency: bill.currencyRedacted || !bill.currency ? currency : undefined,
        currencyEvidence: bill.currencyRedacted || !bill.currency ? currencyEvidence : undefined,
        previousCheckUid: bill.latestCheckUid ?? undefined,
        timekeeperMappings: Object.entries(mappings).map(([activityUserExternalId, mapping]) => ({
          activityUserExternalId, ...mapping,
        })),
      })).data;
      setResult(checked);
    } catch {
      setError("The check could not be completed. Verify the recorded client and matter mappings, timekeepers, and currency evidence.");
    } finally {
      setBusy(false);
    }
  }

  const users = Array.from(new Set(bill?.lines.map((line) => line.userExternalId).filter((id): id is string => !!id) ?? []));
  return (
    <section className="space-y-3 rounded-xl border border-border p-4">
      <h3 className="font-semibold text-ink">Check imported Clio bill</h3>
      <p className={helpClassName}>Use the synced bill and its linked activities. Record exact client and matter mappings in Clients and coverage first.</p>
      {!bill && <button type="button" className={linkClassName} disabled={busy} onClick={find}>Find synced bill</button>}
      {!bill && keys.length > 1 && keys.map((key) => (
        <button type="button" className={linkClassName} key={`${key.connectorUid}:${key.billExternalId}`} onClick={() => load(key)}>
          Open bill {key.billExternalId} · connection {key.connectorUid}
        </button>
      ))}
      {bill && !result && <>
        <p className={helpClassName}>Clio bill {bill.billExternalId} · Client {bill.clientExternalId} · Connection {bill.connectorUid}</p>
        {bill.lines.map((line) => <p key={line.sourceLineId} className={helpClassName}>
          Line {line.sourceLineId} · Activity {line.activityExternalId ?? "none"} · User {line.userExternalId ?? "unknown"} ·
          {" "}Activity rate {line.activityRate ?? "unknown"} · Bill rate {line.billRate ?? "unknown"} · Hours {line.activityHours ?? "unknown"}
        </p>)}
        {canWrite && <>
          {bill.latestCheckUid && <p className={helpClassName}>
            A check already exists. Running this check creates a new revision linked to the latest result.
          </p>}
          <div><label className={labelClassName}>Local client</label><ClientField clients={clients} value={client} onChange={setClient} /></div>
          <label className="block">Local matter reference<input className="block w-full rounded border p-2" value={matter} onChange={(e) => setMatter(e.target.value)} /></label>
          <label className="block">Clio matter ID<input className="block w-full rounded border p-2" value={sourceMatter} onChange={(e) => setSourceMatter(e.target.value)} /></label>
          {users.map((id) => <fieldset key={id} className="space-y-2">
            <legend>Map Clio user {id}</legend>
            {(["timekeeperId", "grade"] as const).map((field) => <label key={field} className="block">
              {field === "grade" ? "Local grade" : "Local timekeeper ID"}
              <input className="block w-full rounded border p-2" value={mappings[id]?.[field] ?? ""}
                onChange={(e) => setMappings((prev) => ({ ...prev, [id]: {
                  timekeeperId: prev[id]?.timekeeperId ?? "", grade: prev[id]?.grade ?? "", [field]: e.target.value,
                } }))} />
            </label>)}
          </fieldset>)}
          {(bill.currencyRedacted || !bill.currency) && <>
            <label className="block">Confirmed bill currency<input className="block w-full rounded border p-2" maxLength={3} value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} /></label>
            <label className="block">Currency evidence<input className="block w-full rounded border p-2" value={currencyEvidence} onChange={(e) => setCurrencyEvidence(e.target.value)} /></label>
          </>}
          <button type="button" className={linkClassName} disabled={busy || !client || !matter || !sourceMatter} onClick={submit}>
            {bill.latestCheckUid ? "Run new check revision" : "Run bill check"}
          </button>
        </>}
      </>}
      {result && <Link className={linkClassName} href={{ pathname: "/commercial-billing", query: { view: "preflight", check: result.check.uid } }}>
        Open checked bill · {result.check.verdict}
      </Link>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </section>
  );
}
