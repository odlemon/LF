"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { dataRoomApi } from "@/lib/api/modules/dataroom.api";
import { HiOutlineLink } from "react-icons/hi";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import type { ClioSettingsView, Dataset, PmsConnectorConfig } from "../types";
import { connectorCategoryLabel, connectorCategoryOf } from "../connectorCategories";
import { ClioSyncHistory } from "./ClioSyncHistory";
import { formatDateTime } from "@/lib/utils/format";

type Props = { settings: ClioSettingsView | null; datasets: Dataset[]; connectors: PmsConnectorConfig[]; loading: boolean; refetch: () => Promise<void> };

export function ClioManageConnector({ settings, datasets, connectors, loading, refetch }: Props) {
  const [datasetUid, setDatasetUid] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [syncMonitorUid, setSyncMonitorUid] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const [callbackResult, setCallbackResult] = useState<string | null>(null);
  const [historyVersion, setHistoryVersion] = useState(0);
  const clio = connectors.filter((item) => item.systemType === "CLIO_MANAGE");
  const eligible = datasets.filter((item) => item.category === "TIME_ENTRIES" && (!item.sourceSystem || item.sourceSystem === "CLIO_MANAGE"));

  useEffect(() => {
    const url = new URL(window.location.href);
    const result = url.searchParams.get("clioConnection");
    if (!result) return;
    // The OAuth return lands as a query param only visible after mount; hold it until the connectors have loaded.
    queueMicrotask(() => setCallbackResult(result));
    url.searchParams.delete("clioConnection");
    url.searchParams.delete("connectorUid");
    window.history.replaceState({}, "", url.toString());
  }, []);

  // A replayed callback for an approval that already connected reports an error; the live connection wins.
  useEffect(() => {
    if (!callbackResult || loading) return;
    const alreadyConnected = connectors.some((item) => item.systemType === "CLIO_MANAGE" && item.active);
    queueMicrotask(() => {
      if (callbackResult === "connected") {
        setNotice({ text: "Clio authorization completed.", error: false });
      } else if (!alreadyConnected) {
        setNotice({ text: "Clio authorization did not complete. Please try again.", error: true });
      }
      setCallbackResult(null);
    });
  }, [callbackResult, loading, connectors]);

  useEffect(() => {
    if (!syncMonitorUid) return;
    let active = true;
    let attempts = 0;
    let timer = 0;
    const poll = async () => {
      attempts += 1;
      try {
        const latest = await dataRoomApi.listPmsConnectors();
        if (!active) return;
        const status = latest.find((item) => item.uid === syncMonitorUid)?.lastSyncStatus?.toUpperCase();
        if (status && !["SUBMITTED", "PENDING", "PROCESSING", "IN_PROGRESS"].includes(status)) {
          setNotice({
            text: status === "FAILED"
              ? "Sync failed. Review the Data Warehouse import record for details."
              : status === "REVIEW_REQUIRED"
                ? "Import finished with rows held for review. Open the Data Warehouse import record."
                : status === "COMPLETED" || status === "SUCCESS" || status === "SUCCEEDED"
                  ? "Sync completed. The latest import result is available in the Data Warehouse."
                  : `Sync status: ${status}. Check the Data Warehouse import record.`,
            error: status === "FAILED",
          });
          setSyncMonitorUid(null);
          setHistoryVersion((value) => value + 1);
          await refetch();
          return;
        }
      } catch {
        // Keep polling through a transient list request failure; the import itself may still be running.
      }
      if (attempts >= 20) {
        if (active) {
          setNotice({ text: "Import is still processing. Check the Data Warehouse import status shortly.", error: false });
          setSyncMonitorUid(null);
          await refetch();
        }
        return;
      }
      if (active) timer = window.setTimeout(() => void poll(), 1500);
    };
    timer = window.setTimeout(() => void poll(), 1500);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [syncMonitorUid, refetch]);

  async function connect() {
    if (!settings?.configured || !settings.region || !datasetUid) return;
    setBusy("connect"); setNotice(null);
    try {
      const { authorizationUrl } = await dataRoomApi.authorizeClioManage({ datasetUid, region: settings.region, displayName: "Clio Manage" });
      const url = new URL(authorizationUrl);
      // The authorization response must only direct the browser to a known Clio host.
      if (url.protocol !== "https:" || !["app.clio.com", "eu.app.clio.com", "ca.app.clio.com", "au.app.clio.com"].includes(url.hostname)) throw new Error("Unexpected authorization address");
      window.location.assign(url.toString());
    } catch {
      setNotice({ text: "Could not start Clio authorization. Check your saved settings and try again.", error: true });
      setBusy(null);
    }
  }

  async function action(uid: string, operation: "test" | "sync") {
    setBusy(uid); setNotice(null);
    try {
      if (operation === "test") {
        const result = await dataRoomApi.testPmsConnector(uid);
        setNotice({ text: result.reachable ? "Connection test passed." : "Connection test failed. Check the Clio authorization and try again.", error: !result.reachable });
      } else {
        const result = await dataRoomApi.syncPmsConnectorNow(uid);
        const status = result.lastSyncStatus?.toUpperCase() ?? "UNKNOWN";
        const failed = status === "FAILED";
        const submitted = ["SUBMITTED", "PENDING", "PROCESSING", "IN_PROGRESS"].includes(status);
        const complete = ["COMPLETED", "COMPLETE", "SUCCESS", "SUCCEEDED"].includes(status);
        const text = failed
          ? "Sync failed. Review the latest sync status below."
          : submitted
            ? "Sync submitted for processing. Check the Data Warehouse import status for the result."
            : complete
              ? "Sync completed. Review the latest sync status below."
              : `Sync status: ${status}. Check the Data Warehouse import status for the result.`;
        setNotice({ text, error: failed });
        if (submitted) setSyncMonitorUid(uid);
        setHistoryVersion((value) => value + 1);
        await refetch();
      }
    } catch { setNotice({ text: operation === "sync" ? "Could not complete the sync." : "Could not test the connection.", error: true }); }
    finally { setBusy(null); }
  }

  const categoryLabel = connectorCategoryLabel(connectorCategoryOf("CLIO_MANAGE"));

  return <section className="rounded-[2rem] border border-border/60 bg-surface p-6 shadow-sm sm:p-8" aria-labelledby="clio-connection-title">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h2 id="clio-connection-title" className="text-lg font-bold tracking-tight text-ink">Connect your account</h2>
        <p className="mt-1 max-w-xl text-sm text-ink/60">Pick a time entries dataset, then authorize access in Clio. eBilling platform mappings and invoice coverage are managed separately.</p>
      </div>
      <Badge>Read only</Badge>
    </div>

    <div className="mt-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
      {loading ? <div role="status" aria-busy="true"><span className="sr-only">Loading datasets</span><Skeleton className="h-3 w-28" /><Skeleton className="mt-2.5 h-11 w-full rounded-xl" /></div> : <Select
        id="clio-dataset"
        label="Destination dataset"
        ariaLabel="Destination dataset"
        options={eligible.map((item) => ({ value: item.uid, label: item.name }))}
        value={datasetUid}
        onChange={setDatasetUid}
        placeholder={eligible.length === 0 ? "No time entries dataset yet" : "Select a time entries dataset"}
      />}
      <Button onClick={() => void connect()} disabled={!settings?.configured || !datasetUid || busy !== null} className="py-2.5">{busy === "connect" ? "Opening Clio…" : "Connect to Clio Manage"}</Button>
    </div>
    <p className="mt-2 min-h-4 pl-1 text-xs text-ink/55">{loading ? null : !settings?.configured ? "Save your app credentials above first." : <>Need one? <Link href="/settings/data-room" className="font-semibold text-ink underline underline-offset-2 hover:text-ink/70">Create a time entries dataset in the Data Warehouse</Link>.</>}</p>

    {notice && <div role={notice.error ? "alert" : "status"} className="mt-5"><Alert variant={notice.error ? "error" : "success"} message={notice.text} /></div>}

    <div className="mt-6">
      {loading ? <div aria-busy="true"><span className="sr-only">Loading connections…</span><div className="h-20 animate-pulse rounded-2xl bg-field" /></div>
        : clio.length === 0 ? <EmptyState title="No Clio connection yet" description="Authorize your Clio account to start syncing." icon={<HiOutlineLink className="h-5 w-5" />} />
        : <div className="flex flex-col gap-6">{clio.map((item) => <div key={item.uid}><article className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-field/30 p-4 sm:p-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-white"><Image src="/clio-gem-blue.png" alt="Clio" width={25} height={25} /></span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-bold text-ink">{item.displayName}</h3><Badge>{categoryLabel}</Badge></div>
              <p className="mt-1 text-xs text-ink/60">{datasets.find((dataset) => dataset.uid === item.datasetUid)?.name || "Time entries dataset"} · {item.active ? "Active" : "Inactive"}</p>
              <p className="mt-1 text-xs text-ink/60">Last sync: {item.lastSyncStatus || "Not yet run"}{item.lastSyncedAt ? ` · ${formatDateTime(item.lastSyncedAt)}` : ""}</p>
              {item.lastSyncMessage && <p className="mt-1 text-xs text-ink/60">{item.lastSyncMessage}</p>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={busy !== null} onClick={() => void action(item.uid, "test")}>Test connection</Button>
            <Button disabled={busy !== null} onClick={() => void action(item.uid, "sync")}>Sync now</Button>
          </div>
        </article>
        <ClioSyncHistory connectorUid={item.uid} refreshKey={historyVersion} />
        </div>)}</div>}
    </div>
  </section>;
}
