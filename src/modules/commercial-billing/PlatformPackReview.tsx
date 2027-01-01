"use client";

import { useEffect, useState } from "react";
import { CheckboxCard } from "@/components/ui/CheckboxCard";
import { Select } from "@/components/ui/Select";
import { getCheckCatalogue } from "@/lib/api/modules/check-catalogue.api";
import { getRejectionRows, type RejectionImport, type RejectionRow } from "@/lib/api/modules/billing-controls.api";
import { confirmPlatformPack, listPlatformPacks, type PlatformPackStatus } from "@/lib/api/modules/platform-packs.api";
import type { PlatformPack } from "./check-catalogue.types";
import { Button, EmptyNote } from "./billing-ui";

function errorMessage(error: unknown) {
  return (error as { response?: { data?: { message?: string } } })?.response?.data?.message
    ?? "The platform review could not be saved.";
}

/** Shown to users who can manage rejection logs. Confirmation is recorded by the API. */
export function PlatformPackReview({ imports }: { imports: RejectionImport[] }) {
  const [platform, setPlatform] = useState("");
  const [importUid, setImportUid] = useState("");
  const [rows, setRows] = useState<RejectionRow[] | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [attested, setAttested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updated, setUpdated] = useState<PlatformPackStatus | null>(null);
  const [data, setData] = useState<{ statuses: PlatformPackStatus[]; packs: PlatformPack[] } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([listPlatformPacks(controller.signal), getCheckCatalogue(controller.signal)])
      .then(([statuses, catalogue]) => setData({ statuses, packs: catalogue.platformPacks }))
      .catch((e) => { if (!controller.signal.aborted) setLoadError(errorMessage(e)); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!importUid) return;
    const controller = new AbortController();
    getRejectionRows(importUid, controller.signal)
      .then(setRows)
      .catch((e) => { if (!controller.signal.aborted) setRowError(errorMessage(e)); });
    return () => controller.abort();
  }, [importUid]);

  const status = data?.statuses.find((item) => item.platform === platform);
  const pack = data?.packs.find((item) => item.id === platform);
  const clearReview = () => {
    setAttested(false); setNotes(""); setError(null); setUpdated(null);
  };
  const save = async () => {
    if (!platform || !importUid || !attested || !notes.trim()) return;
    setBusy(true); setError(null);
    try {
      const result = await confirmPlatformPack(platform, importUid, notes.trim());
      setData((previous) => previous ? { ...previous,
        statuses: previous.statuses.map((item) => item.platform === platform ? result : item) } : previous);
      setUpdated(result); setAttested(false);
    } catch (e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  };

  return (
    <section aria-label="Platform pack review" className="space-y-4 rounded-2xl border border-border p-4">
      <div>
        <h4 className="font-bold text-ink">Review platform rules</h4>
        <p className="mt-1 text-xs text-ink/65">Confirm a pack only after reviewing a real, authorised rejection export and the source rules. Confirmation applies to this firm.</p>
      </div>
      {loadError && <p role="alert">{loadError}</p>}
      {!data && !loadError && <p role="status">Loading platform packs…</p>}
      {data && <>
        <Select ariaLabel="Platform pack" value={platform} placeholder="Choose a platform" onChange={(value) => {
          setPlatform(value); clearReview();
        }} options={data.statuses.map((item) => ({ value: item.platform, label: item.name + " · v" + item.packVersion }))} />
        {status && <p className="text-xs text-ink/65">{status.status}</p>}
        {pack && <ul className="space-y-2 text-xs">
          {pack.rules.map((rule) => <li key={rule.ruleId}><strong>{rule.ruleId} · {rule.code}</strong>
            <p>{rule.description}</p><p className="wrap-anywhere text-ink/60">{rule.source}</p></li>)}
        </ul>}
        {status && !status.confirmed && <>
          {imports.length === 0 ? <EmptyNote>Import an authorised rejection log first.</EmptyNote> :
            <Select ariaLabel="Rejection export" value={importUid} placeholder="Choose an imported export"
              onChange={(value) => { setImportUid(value); setRows(null); setRowError(null); clearReview(); }}
              options={imports.map((item) => ({ value: item.uid,
                label: item.sourceFormat + " · " + new Date(item.importedAt).toLocaleDateString() + " · " + item.rowCount + " rows · " + item.uid }))} />}
          {rowError && <p role="alert">{rowError}</p>}
          {importUid && !rows && !rowError && <p role="status">Loading exported rows…</p>}
          {rows && importUid && <div className="max-h-64 overflow-auto rounded-xl border border-border p-3 text-xs">
            <ul className="space-y-3">{rows.map((row) => <li key={row.rowNumber}>
              <strong>Row {row.rowNumber} · {row.vendor ?? "Vendor unknown"} · {row.outcome}</strong>
              <p>{row.reasonText ?? row.reasonCode ?? "No reason recorded"}</p>
              <p className="text-ink/60">{row.findingCode ?? "No mapped check"}</p>
            </li>)}</ul>
          </div>}
          {rows && importUid && <>
            <label className="block text-xs font-semibold">Source and client scope
              <textarea className="mt-1 block w-full rounded-xl border border-border bg-surface p-3" value={notes}
                maxLength={1000} onChange={(event) => setNotes(event.target.value)}
                placeholder="Record the source, version, client scope and reviewed rule mappings." />
            </label>
            <CheckboxCard label="I reviewed the real export and every rule mapping"
              checked={attested} onChange={setAttested} />
            <Button disabled={busy || !attested || !notes.trim()} onClick={() => void save()}>
              {busy ? "Confirming…" : "Confirm platform pack"}
            </Button>
          </>}
        </>}
      </>}
      {error && <p role="alert" className="text-xs">{error}</p>}
      {updated && <p role="status" className="text-xs">Confirmed {updated.name} v{updated.packVersion}.</p>}
    </section>
  );
}
