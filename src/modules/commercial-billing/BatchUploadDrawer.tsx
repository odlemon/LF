"use client";

import { billingRouteHelp } from "./billingRouteHelp";
import { useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { HiX } from "react-icons/hi";
import { Alert } from "@/components/ui/Alert";
import { Drawer } from "@/components/ui/Drawer";
import { Input } from "@/components/ui/Input";
import { createBatch } from "@/lib/api/modules/preflight.api";
import {
  ActionError, Button, Field, SelectField, fileInputClassName, focusRingClassName, gridClassName,
  helpClassName, useBillingAction, useBillingClients,
} from "./billing-ui";
import type { BatchDetail, BillingRoute } from "./preflight.types";

/** Limits of POST /preflight/batches, mirrored so a batch the server would refuse is stopped before upload. */
const MAX_FILES = 200;
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_TOTAL_BYTES = 50 * 1024 * 1024;

const BILLING_ROUTE_OPTIONS = [
  { value: "UNKNOWN", label: "Unknown · not yet verified" },
  { value: "MANUAL", label: "Manual submission" },
  { value: "EBILLING", label: "E-billing platform" },
];

type Clients = ReturnType<typeof useBillingClients>;

function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function filesLabel(count: number) {
  return `${count} ${count === 1 ? "file" : "files"}`;
}

export function BatchUploadDrawer({ isOpen, clients, onClose, onCreated }: {
  isOpen: boolean;
  clients: Clients;
  onClose: () => void;
  onCreated: (batch: BatchDetail) => void;
}) {
  const [busy, setBusy] = useState(false);
  // The request is synchronous and can run for a while: the drawer stays open until it answers.
  return (
    <Drawer isOpen={isOpen} onClose={() => { if (!busy) onClose(); }} title="Check a batch of invoices" size="lg">
      <BatchUploadForm clients={clients} onBusyChange={setBusy} onCreated={onCreated} />
    </Drawer>
  );
}

function BatchUploadForm({ clients, onBusyChange, onCreated }: {
  clients: Clients;
  onBusyChange: (busy: boolean) => void;
  onCreated: (batch: BatchDetail) => void;
}) {
  const action = useBillingAction();
  const [files, setFiles] = useState<File[]>([]);
  const [label, setLabel] = useState("");
  const [deadline, setDeadline] = useState("");
  const [billingRoute, setBillingRoute] = useState<BillingRoute>("UNKNOWN");
  const [billingPlatform, setBillingPlatform] = useState("");
  const [identitySourceSystem, setIdentitySourceSystem] = useState("");
  const [clientProfileUid, setClientProfileUid] = useState("");
  const [errors, setErrors] = useState<{ files?: string; billingPlatform?: string; identitySourceSystem?: string }>({});

  const ebilling = billingRoute === "EBILLING";
  const sourceSystem = (ebilling ? billingPlatform : identitySourceSystem).trim();
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);

  function filesError(list: File[]) {
    if (list.length === 0) return "Choose at least one invoice file (CSV or LEDES).";
    if (list.length > MAX_FILES) return `A batch may contain at most ${MAX_FILES} files; ${list.length} are selected.`;
    const oversized = list.filter((file) => file.size > MAX_FILE_BYTES).length;
    if (oversized > 0) return `${filesLabel(oversized)} ${oversized === 1 ? "is" : "are"} over the 2 MB limit for one invoice file.`;
    if (list.reduce((sum, file) => sum + file.size, 0) > MAX_TOTAL_BYTES) return "The files of a batch may total at most 50 MB.";
    return undefined;
  }

  function updateFiles(next: File[]) {
    setFiles(next);
    setErrors((current) => ({ ...current, files: next.length ? filesError(next) : undefined }));
  }

  function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.currentTarget.files ?? []);
    // Cleared so the same file can be picked again after it was removed from the list.
    event.currentTarget.value = "";
    if (!picked.length) return;
    const key = (file: File) => `${file.name}|${file.size}|${file.lastModified}`;
    const known = new Set(files.map(key));
    updateFiles([...files, ...picked.filter((file) => !known.has(key(file)))]);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = {
      files: filesError(files),
      billingPlatform: ebilling && !billingPlatform.trim() ? "Enter the billing platform." : undefined,
      identitySourceSystem: !ebilling && !sourceSystem && !clientProfileUid ? "Enter the identity source system, or choose a client." : undefined,
    };
    setErrors(next);
    if (next.files) { event.currentTarget.querySelector<HTMLInputElement>("input[type=file]")?.focus(); return; }
    if (next.billingPlatform || next.identitySourceSystem) return;

    const body = new FormData();
    for (const file of files) body.append("files", file);
    if (label.trim()) body.set("label", label.trim());
    if (deadline) body.set("deadline", deadline);
    body.set("billingRoute", billingRoute);
    if (ebilling) body.set("billingPlatform", billingPlatform.trim());
    if (sourceSystem) {
      body.set("identityNamespace", ebilling ? "EBILLING" : "PMS");
      body.set("identitySourceSystem", sourceSystem);
    }
    if (clientProfileUid) body.set("clientProfileUid", clientProfileUid);

    onBusyChange(true);
    void action.run(async () => {
      try {
        onCreated(await createBatch(body));
      } finally {
        onBusyChange(false);
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <ActionError message={action.error} />
      <Alert message="Each file is checked on its own. Identity still has to be confirmed on each invoice, so new checks arrive as Review." />
      <fieldset disabled={action.busy} className="space-y-6">
        <FormSection step="1" title="Invoice files" help={<>CSV or LEDES, detected from each file&apos;s content. A CSV needs the <code className="break-all">invoice_reference</code> and <code className="break-all">currency</code> columns, plus <code className="break-all">client_identifier</code> when no client is chosen below. LEDES 1998BI carries these itself; LEDES 1998B has no currency, so check it individually. One invoice per LEDES file.</>}>
          <Field label="Invoice files" error={errors.files} hint={`Up to ${MAX_FILES} CSV or LEDES files · 2 MB each · 50 MB in total.`}>
            <Input error={Boolean(errors.files)} type="file" name="files" multiple accept=".csv,.txt,.ledes,text/csv,text/plain" onChange={addFiles} className={fileInputClassName} />
          </Field>
          {files.length > 0 && <>
            <p className="pl-1 text-xs font-semibold tabular-nums text-ink/70" role="status">{filesLabel(files.length)} selected · {fileSize(totalBytes)}</p>
            <ul aria-label="Selected files" className="max-h-64 divide-y divide-border overflow-y-auto rounded-2xl border border-border bg-surface rates-scrollable">
              {files.map((file, index) => {
                const tooLarge = file.size > MAX_FILE_BYTES;
                return (
                  <li key={`${file.name}-${file.size}-${file.lastModified}`} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink" title={file.name}>{file.name}</p>
                      <p className={tooLarge ? "text-[10px] font-bold text-red-600 dark:text-red-400" : "text-xs tabular-nums text-ink/60"}>{fileSize(file.size)}{tooLarge ? " · over the 2 MB limit" : ""}</p>
                    </div>
                    <button type="button" aria-label={`Remove ${file.name}`} onClick={() => updateFiles(files.filter((_, position) => position !== index))} className={`shrink-0 cursor-pointer rounded-lg p-1.5 text-ink/60 transition-colors hover:bg-field hover:text-ink disabled:cursor-not-allowed ${focusRingClassName}`}>
                      <HiX aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </>}
          <div className={gridClassName}>
            <Field label="Label (optional)"><Input name="label" value={label} onChange={(event) => setLabel(event.target.value)} maxLength={200} placeholder="e.g. June billing run" /></Field>
            <Field label="Submission deadline (optional)" hint="Shown on the batch board by client, platform, biller and deadline."><Input name="deadline" type="date" value={deadline} onChange={(event) => setDeadline(event.target.value)} /></Field>
          </div>
        </FormSection>

        <FormSection step="2" title="Billing route" help={billingRouteHelp(billingRoute, "batch")}>
          <div className={gridClassName}>
            <SelectField label="Billing route" name="billingRoute" value={billingRoute} options={BILLING_ROUTE_OPTIONS} onChange={(value) => {
              setBillingRoute(value as BillingRoute);
              setErrors((current) => ({ ...current, billingPlatform: undefined, identitySourceSystem: undefined }));
            }} />
            {ebilling && <Field label="Billing platform" error={errors.billingPlatform}><Input error={Boolean(errors.billingPlatform)} name="billingPlatform" value={billingPlatform} onChange={(event) => {
              setBillingPlatform(event.target.value);
              setErrors((current) => ({ ...current, billingPlatform: undefined }));
            }} required maxLength={100} placeholder="Select or enter the firm’s platform" /></Field>}
          </div>
        </FormSection>

        <FormSection step="3" title="Invoice identity" help="Identifiers in each file are resolved against firm records from this source.">
          <div className={gridClassName}>
            <Field label="Identity namespace"><Input aria-label="Identity namespace" value={ebilling ? "EBILLING" : "PMS"} readOnly /></Field>
            <Field label="Identity source system" error={errors.identitySourceSystem}><Input error={Boolean(errors.identitySourceSystem)} name="identitySourceSystem" value={ebilling ? billingPlatform : identitySourceSystem} onChange={(event) => {
              setIdentitySourceSystem(event.target.value);
              setErrors((current) => ({ ...current, identitySourceSystem: undefined }));
            }} maxLength={100} readOnly={ebilling} placeholder={ebilling ? "Synchronized from billing platform" : "e.g. Clio Manage"} /></Field>
          </div>
        </FormSection>

        <FormSection step="4" title="Client">
          {clients.length > 0
            ? <SelectField
              label="Client"
              name="clientProfileUid"
              value={clientProfileUid}
              onChange={(value) => { setClientProfileUid(value); setErrors((current) => ({ ...current, identitySourceSystem: undefined })); }}
              placeholder="Match each file to its client"
              options={[{ value: "", label: "Match each file to its client" }, ...clients.map((client) => ({ value: client.uid, label: client.name, description: client.uid }))]}
              hint="Leave empty to match each file to a client from the client identifier in the file."
            />
            : <Field label="Client" hint="Leave empty to match each file to a client from the client identifier in the file.">
              <Input name="clientProfileUid" value={clientProfileUid} onChange={(event) => { setClientProfileUid(event.target.value.trim()); setErrors((current) => ({ ...current, identitySourceSystem: undefined })); }} placeholder="Enter the client profile ID" autoComplete="off" />
            </Field>}
        </FormSection>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-5">
          <Button type="submit" loading={action.busy}>{action.busy ? `Checking ${filesLabel(files.length)}…` : "Run batch check"}</Button>
          {action.busy && <p role="status" className={helpClassName}>Files are checked one after another. Keep this page open.</p>}
        </div>
      </fieldset>
    </form>
  );
}

function FormSection({ step, title, help, children }: { step: string; title: string; help?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline gap-3">
        <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-bold text-on-primary">{step}</span>
        <h4 className="text-sm font-bold text-ink">{title}</h4>
      </div>
      {children}
      {help && <p className={helpClassName}>{help}</p>}
    </section>
  );
}
