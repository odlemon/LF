"use client";

import { isAxiosError } from "axios";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import {
  correctOutcomeProposal, getOutcomeImport, importOutcomeExport, importOutcomeNotifications, listOutcomeImports, recordImportedOutcome,
  resolveOutcomeInvoice, searchOutcomeInvoices, skipImportedOutcome,
} from "@/lib/api/modules/outcome-import.api";
import type {
  OutcomeImportBatch, OutcomeImportDetail, OutcomeImportRow, OutcomeInvoiceCandidate, OutcomeProposalCorrection,
} from "@/lib/api/modules/outcome-import.api";
import { LEDGER_EVENT_TYPES, type LedgerEventType } from "./ledger.types";

type Draft = { invoiceReference: string; type: string; amount: string; currency: string; occurredOn: string; reasonText: string };

function message(error: unknown) {
  if (isAxiosError<{ message?: string; detail?: string }>(error)) {
    return error.response?.data?.message || error.response?.data?.detail || `The request failed${error.response?.status ? ` (HTTP ${error.response.status})` : ""}.`;
  }
  return error instanceof Error ? error.message : "The action could not be completed.";
}

function outcomeLabel(type: string | null) {
  return type ? type.toLowerCase().replaceAll("_", " ").replace(/^./, (first) => first.toUpperCase()) : "Unrecognised status";
}

function badgeVariant(status: OutcomeImportRow["status"]): "success" | "warning" | "neutral" {
  return status === "RECORDED" ? "success" : status === "NEEDS_REVIEW" ? "warning" : "neutral";
}

function asDraft(row: OutcomeImportRow): Draft {
  return {
    invoiceReference: row.invoiceReference ?? "", type: row.type ?? "", amount: row.amount == null ? "" : String(row.amount), currency: row.currency ?? "",
    occurredOn: row.occurredOn ?? "", reasonText: row.reasonText ?? "",
  };
}

function formatDate(value: string) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString();
}

export function OutcomeImportPanel({ canWrite }: { canWrite: boolean }) {
  const [batches, setBatches] = useState<OutcomeImportBatch[]>([]);
  const [selectedUid, setSelectedUid] = useState<string>();
  const [detail, setDetail] = useState<OutcomeImportDetail>();
  const [version, setVersion] = useState(0);
  const [sourceSystem, setSourceSystem] = useState("");
  const [file, setFile] = useState<File>();
  const [notificationText, setNotificationText] = useState("");
  const [fileInputKey, setFileInputKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<Record<string, Draft>>({});
  const [searches, setSearches] = useState<Record<string, string>>({});
  const [candidates, setCandidates] = useState<Record<string, OutcomeInvoiceCandidate[]>>({});
  const [skipReasons, setSkipReasons] = useState<Record<string, string>>({});
  const [confirmingRecord, setConfirmingRecord] = useState<string>();
  const [page, setPage] = useState(0);

  const loadBatches = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      setBatches(await listOutcomeImports(signal));
      setError(undefined);
    } catch (failure) {
      if (!signal?.aborted) setError(message(failure));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadBatches(controller.signal);
    return () => controller.abort();
  }, [loadBatches]);

  useEffect(() => {
    if (!selectedUid) {
      setDetail(undefined);
      return;
    }
    const controller = new AbortController();
    getOutcomeImport(selectedUid, controller.signal).then(setDetail).catch((failure: unknown) => {
      if (!controller.signal.aborted) setError(message(failure));
    });
    return () => controller.abort();
  }, [selectedUid, version]);

  const rows = detail?.rows ?? [];
  const pageSize = 20;
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const visibleRows = useMemo(() => rows.slice(page * pageSize, (page + 1) * pageSize), [rows, page]);

  async function upload() {
    if (!file || !sourceSystem.trim() || !canWrite || uploading) return;
    setUploading(true);
    setError(undefined);
    try {
      const result = await importOutcomeExport(file, sourceSystem.trim());
      setSelectedUid(result.batch.uid);
      setDetail(result);
      setPage(0);
      setFile(undefined);
      setFileInputKey((value) => value + 1);
      await loadBatches();
    } catch (failure) {
      setError(message(failure));
    } finally {
      setUploading(false);
    }
  }

  async function uploadNotifications() {
    if (!notificationText.trim() || !sourceSystem.trim() || !canWrite || uploading) return;
    setUploading(true);
    setError(undefined);
    try {
      const result = await importOutcomeNotifications(sourceSystem.trim(), notificationText);
      setSelectedUid(result.batch.uid);
      setDetail(result);
      setPage(0);
      setNotificationText("");
      await loadBatches();
    } catch (failure) {
      setError(message(failure));
    } finally {
      setUploading(false);
    }
  }

  async function runRow(rowUid: string, action: () => Promise<unknown>): Promise<boolean> {
    setRowErrors((previous) => ({ ...previous, [rowUid]: "" }));
    try {
      await action();
      setVersion((current) => current + 1);
      await loadBatches();
      return true;
    } catch (failure) {
      setRowErrors((previous) => ({ ...previous, [rowUid]: message(failure) }));
      return false;
    }
  }

  async function findInvoices(row: OutcomeImportRow) {
    if (!selectedUid) return;
    const query = searches[row.uid] ?? row.invoiceReference ?? "";
    try {
      const result = await searchOutcomeInvoices(selectedUid, row.uid, query);
      setCandidates((previous) => ({ ...previous, [row.uid]: result }));
      setRowErrors((previous) => ({ ...previous, [row.uid]: result.length ? "" : "No matching invoices found. Check the reference before recording this row." }));
    } catch (failure) {
      setRowErrors((previous) => ({ ...previous, [row.uid]: message(failure) }));
    }
  }

  function saveCorrection(row: OutcomeImportRow) {
    if (!selectedUid) return;
    const draft = editing[row.uid] ?? asDraft(row);
    const correction: OutcomeProposalCorrection = {
      invoiceReference: draft.invoiceReference.trim(),
      type: draft.type as LedgerEventType,
      amount: draft.amount.trim() ? Number(draft.amount) : null,
      currency: draft.currency.trim() || null,
      occurredOn: draft.occurredOn || null,
      reasonText: draft.reasonText.trim() || null,
    };
    void runRow(row.uid, () => correctOutcomeProposal(selectedUid, row.uid, correction)).then((saved) => {
      if (saved) setEditing((previous) => { const next = { ...previous }; delete next[row.uid]; return next; });
    });
  }

  return (
    <section className="min-w-0 rounded-[2rem] border border-border/60 bg-surface p-5 shadow-sm sm:p-6" aria-labelledby="outcome-import-title">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink/60">Outcome review</p>
          <h2 id="outcome-import-title" className="mt-1 text-lg font-bold tracking-tight text-ink">Import e-billing outcomes</h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-ink/65">
            Review every CSV row before it reaches the invoice ledger. The original file is discarded after parsing; the reviewed outcome fields and decisions remain available here.
          </p>
        </div>
        {detail && <Badge variant="info">{detail.batch.rowCount.toLocaleString()} rows</Badge>}
      </div>

      {canWrite && <div className="mt-5 grid min-w-0 gap-3 rounded-2xl border border-border bg-field/40 p-4 sm:grid-cols-[minmax(10rem,0.8fr)_minmax(12rem,1.2fr)_auto] sm:items-end">
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="pl-1 text-[10px] font-bold uppercase tracking-wider text-ink/60">Platform</span>
          <Input value={sourceSystem} onChange={(event) => setSourceSystem(event.target.value)} maxLength={64} placeholder="Enter the source platform" aria-label="Platform name" />
        </label>
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="pl-1 text-[10px] font-bold uppercase tracking-wider text-ink/60">Outcome export CSV</span>
          <Input key={fileInputKey} type="file" accept=".csv,text/csv" className="!h-auto min-h-9 rounded-2xl py-1.5 file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-ink file:px-3 file:py-1 file:text-xs file:font-bold file:text-on-primary" onChange={(event) => setFile(event.target.files?.[0])} aria-label="Choose outcome export CSV" />
        </label>
        <Button onClick={() => void upload()} loading={uploading} disabled={!file || !sourceSystem.trim() || uploading}>
          {uploading ? "Importing…" : "Import for review"}
        </Button>
      </div>}

      {canWrite && <div className="mt-3 grid min-w-0 gap-3 rounded-2xl border border-border bg-field/40 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <label className="flex min-w-0 flex-col gap-1.5"><span className="pl-1 text-[10px] font-bold uppercase tracking-wider text-ink/60">Paste platform notifications</span><Textarea rows={3} maxLength={200000} value={notificationText} onChange={(event) => setNotificationText(event.target.value)} aria-label="Paste outcome notification text" /></label>
        <Button variant="secondary" onClick={() => void uploadNotifications()} loading={uploading} disabled={!notificationText.trim() || uploading}>Review notifications</Button>
      </div>}

      {error && <p role="alert" className="mt-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}

      <div className="mt-5 grid min-w-0 gap-4 xl:grid-cols-[minmax(15rem,0.65fr)_minmax(0,1.35fr)]">
        <div className="min-w-0 rounded-2xl border border-border bg-field/35 p-4">
          <h3 className="text-sm font-bold text-ink">Recent imports</h3>
          {loading ? <p className="mt-3 text-sm text-ink/60">Loading imports…</p> : batches.length === 0 ? (
            <p className="mt-3 text-sm leading-6 text-ink/60">No outcome exports have been imported yet.</p>
          ) : <div className="mt-3 space-y-2">
            {batches.map((batch) => <button key={batch.uid} type="button" onClick={() => { setSelectedUid(batch.uid); setPage(0); }}
              className={`flex min-w-0 w-full items-start justify-between gap-3 rounded-2xl border p-3 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${selectedUid === batch.uid ? "border-ink/30 bg-surface" : "border-border bg-surface/60 hover:bg-surface"}`}>
              <span className="min-w-0"><span className="block truncate text-sm font-semibold text-ink">{batch.fileName}</span><span className="mt-1 block text-xs text-ink/60">{batch.sourceSystem} · {formatDate(batch.importedAt)}</span></span>
              <span className="shrink-0 text-right text-xs tabular-nums text-ink/65">{batch.recordedRows}/{batch.rowCount}<span className="block">recorded</span></span>
            </button>)}
          </div>}
        </div>

        <div className="min-w-0">
          {!selectedUid ? <div className="flex min-h-40 items-center justify-center rounded-2xl border border-dashed border-border px-5 text-center text-sm text-ink/60">Choose a recent import or upload a CSV to review its rows.</div> : !detail ? (
            <div className="flex min-h-40 items-center justify-center rounded-2xl border border-border text-sm text-ink/60">Loading outcome rows…</div>
          ) : <>
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
              <div className="min-w-0"><h3 className="truncate text-sm font-bold text-ink">{detail.batch.fileName}</h3><p className="mt-1 text-xs text-ink/60">{detail.batch.sourceSystem} · {detail.rows.length.toLocaleString()} visible rows · {detail.batch.recordedRows} recorded · {detail.batch.skippedRows} skipped</p></div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" disabled={page === 0} onClick={() => setPage((value) => Math.max(0, value - 1))}>Previous</Button>
                <span className="text-xs tabular-nums text-ink/60">{page + 1}/{pageCount}</span>
                <Button variant="secondary" disabled={page + 1 >= pageCount} onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))}>Next</Button>
              </div>
            </div>
            <div className="mt-3 space-y-3">
              {visibleRows.length === 0 ? <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-ink/60">No visible review rows in this import.</p> : visibleRows.map((row) => {
                const draft = editing[row.uid];
                return <article key={row.uid} className="min-w-0 rounded-2xl border border-border bg-surface p-4">
                  <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-wider text-ink/55">Export row {row.rowNumber}</p><h4 className="mt-1 break-words text-sm font-bold text-ink">{row.invoiceReference || "Invoice reference missing"}</h4></div>
                    <div className="flex max-w-full flex-wrap items-center gap-2"><Badge variant={badgeVariant(row.status)}>{row.status.replaceAll("_", " ")}</Badge><Badge variant={row.matchStatus === "MATCHED" ? "success" : "warning"}>{row.matchStatus.replaceAll("_", " ")}</Badge></div>
                  </div>
                  <div className="mt-3 grid min-w-0 gap-x-4 gap-y-2 text-sm sm:grid-cols-2 xl:grid-cols-4">
                    <p className="min-w-0 break-words"><span className="block text-[10px] font-bold uppercase tracking-wider text-ink/55">Outcome</span><span className="font-semibold">{outcomeLabel(row.type)}</span></p>
                    <p className="min-w-0 break-words"><span className="block text-[10px] font-bold uppercase tracking-wider text-ink/55">Amount</span><span className="font-semibold tabular-nums">{row.amount == null ? "—" : `${row.amount} ${row.currency ?? "currency missing"}`}</span></p>
                    <p className="min-w-0 break-words"><span className="block text-[10px] font-bold uppercase tracking-wider text-ink/55">Outcome date</span><span className="font-semibold">{row.occurredOn ?? "Missing"}</span></p>
                    <p className="min-w-0 break-words"><span className="block text-[10px] font-bold uppercase tracking-wider text-ink/55">Matched invoice</span><span className="font-semibold">{row.invoiceUid ? `${row.invoiceClientName ?? "Client"} · ${row.invoiceCurrency ?? ""}` : "Choose a visible invoice"}</span></p>
                  </div>
                  {row.reasonText && <p className="mt-3 break-words rounded-xl bg-field/60 px-3 py-2 text-sm leading-5 text-ink/80"><span className="font-semibold">Reason: </span>{row.reasonText}</p>}
                  {row.notes.length > 0 && <ul className="mt-3 space-y-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">{row.notes.map((note, index) => <li key={`${index}-${note}`}>{note}</li>)}</ul>}
                  {row.manuallyCorrected && <p className="mt-2 text-xs font-semibold text-ink/60">Values corrected during review</p>}
                  {row.status === "SKIPPED" && row.decisionNote && <p className="mt-2 text-xs text-ink/60">Skip reason: {row.decisionNote}</p>}
                  {row.status === "RECORDED" && row.ledgerEventUid && <p className="mt-2 text-xs text-ink/60">Added to the invoice ledger.</p>}

                  {row.status === "NEEDS_REVIEW" && canWrite && <>
                    {draft && <div className="mt-4 grid min-w-0 gap-3 rounded-xl border border-border bg-field/35 p-3 sm:grid-cols-2">
                      <label className="flex min-w-0 flex-col gap-1.5 sm:col-span-2"><span className="pl-1 text-[10px] font-bold uppercase tracking-wider text-ink/60">Invoice reference</span><Input value={draft.invoiceReference} onChange={(event) => setEditing((previous) => ({ ...previous, [row.uid]: { ...draft, invoiceReference: event.target.value } }))} maxLength={128} /></label>
                      <label className="flex min-w-0 flex-col gap-1.5"><span className="pl-1 text-[10px] font-bold uppercase tracking-wider text-ink/60">Outcome type</span><Select ariaLabel="Outcome type" value={draft.type} onChange={(value) => setEditing((previous) => ({ ...previous, [row.uid]: { ...draft, type: value } }))} options={LEDGER_EVENT_TYPES.filter((type) => !["OUTCOME_VOIDED", "PAYMENT_REVERSED", "REFUND_ISSUED"].includes(type)).map((type) => ({ value: type, label: outcomeLabel(type) }))} placeholder="Choose outcome" /></label>
                      <label className="flex min-w-0 flex-col gap-1.5"><span className="pl-1 text-[10px] font-bold uppercase tracking-wider text-ink/60">Outcome date</span><Input type="date" value={draft.occurredOn} onChange={(event) => setEditing((previous) => ({ ...previous, [row.uid]: { ...draft, occurredOn: event.target.value } }))} /></label>
                      <label className="flex min-w-0 flex-col gap-1.5"><span className="pl-1 text-[10px] font-bold uppercase tracking-wider text-ink/60">Amount (when required)</span><Input inputMode="decimal" value={draft.amount} onChange={(event) => setEditing((previous) => ({ ...previous, [row.uid]: { ...draft, amount: event.target.value } }))} placeholder="0.00" /></label>
                      <label className="flex min-w-0 flex-col gap-1.5"><span className="pl-1 text-[10px] font-bold uppercase tracking-wider text-ink/60">Currency</span><Input value={draft.currency} onChange={(event) => setEditing((previous) => ({ ...previous, [row.uid]: { ...draft, currency: event.target.value.toUpperCase() } }))} maxLength={3} placeholder="GBP" /></label>
                      <label className="flex min-w-0 flex-col gap-1.5 sm:col-span-2"><span className="pl-1 text-[10px] font-bold uppercase tracking-wider text-ink/60">Reason</span><Input value={draft.reasonText} onChange={(event) => setEditing((previous) => ({ ...previous, [row.uid]: { ...draft, reasonText: event.target.value } }))} maxLength={2000} placeholder="Optional platform reason" /></label>
                      <div className="flex flex-wrap gap-2 sm:col-span-2"><Button onClick={() => saveCorrection(row)}>Save reviewed fields</Button><Button variant="secondary" onClick={() => setEditing((previous) => { const next = { ...previous }; delete next[row.uid]; return next; })}>Cancel</Button></div>
                    </div>}

                    {row.matchStatus !== "MATCHED" && <div className="mt-3 grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                      <Input value={searches[row.uid] ?? row.invoiceReference ?? ""} onChange={(event) => setSearches((previous) => ({ ...previous, [row.uid]: event.target.value }))} aria-label={`Search invoices for row ${row.rowNumber}`} placeholder="Search by invoice reference or client" />
                      <Button variant="secondary" onClick={() => void findInvoices(row)}>Find invoice</Button>
                      {(candidates[row.uid] ?? []).length > 0 && <div className="min-w-0 space-y-2 sm:col-span-2">{candidates[row.uid].map((candidate) => <div key={candidate.invoiceUid} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3 py-2"><p className="min-w-0 break-words text-xs text-ink"><span className="font-bold">{candidate.invoiceReference}</span> · {candidate.clientName ?? "Client"} · {candidate.currency}</p><Button onClick={() => selectedUid && void runRow(row.uid, () => resolveOutcomeInvoice(selectedUid, row.uid, candidate.invoiceUid))}>Match</Button></div>)}</div>}
                    </div>}
                    <div className="mt-3 flex min-w-0 flex-wrap items-center gap-2">
                      {!draft && <Button variant="secondary" onClick={() => setEditing((previous) => ({ ...previous, [row.uid]: asDraft(row) }))}>Review fields</Button>}
                      {confirmingRecord === row.uid ? <><Button onClick={() => { if (selectedUid) void runRow(row.uid, () => recordImportedOutcome(selectedUid, row.uid)); setConfirmingRecord(undefined); }}>Confirm and record</Button><Button variant="secondary" onClick={() => setConfirmingRecord(undefined)}>Cancel</Button></> : <Button disabled={!row.invoiceUid || !row.type || !row.occurredOn} onClick={() => setConfirmingRecord(row.uid)}>Record outcome</Button>}
                      <Input className="max-w-64" value={skipReasons[row.uid] ?? ""} onChange={(event) => setSkipReasons((previous) => ({ ...previous, [row.uid]: event.target.value }))} placeholder="Why skip this row?" aria-label={`Reason to skip row ${row.rowNumber}`} />
                      <Button variant="secondary" disabled={(skipReasons[row.uid] ?? "").trim().length < 3} onClick={() => selectedUid && void runRow(row.uid, () => skipImportedOutcome(selectedUid, row.uid, skipReasons[row.uid].trim()))}>Skip row</Button>
                    </div>
                    {rowErrors[row.uid] && <p role="alert" className="mt-2 text-xs font-semibold text-red-700">{rowErrors[row.uid]}</p>}
                  </>}
                </article>;
              })}
            </div>
          </>}
        </div>
      </div>
    </section>
  );
}
