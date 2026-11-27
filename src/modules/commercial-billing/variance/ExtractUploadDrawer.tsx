"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Drawer } from "@/components/ui/Drawer";
import { Input } from "@/components/ui/Input";
import { uploadBilledRateExtract } from "@/lib/api/modules/rate-variance.api";
import {
  ActionError, Button, ClientField, Field, fieldText, fileInputClassName, focusRingClassName, helpClassName, insetClassName,
  labelClassName, useBillingAction, useBillingClients,
} from "../billing-ui";
import type { ExtractRunDetail, VarianceKind } from "./rate-variance.types";
import { KIND_LABELS } from "./variance-ui";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const TEMPLATE_CSV = "matter_reference,timekeeper_id,grade,service_date,hours,billed_rate,currency,invoice_reference,source_row_id\r\n"
  + "M-007,TK001,Partner,2026-10-01,1.5,650,GBP,INV-1001,PMS-88231\r\n"
  + "M-007,,Associate,2026-10-02,3,400,GBP,INV-1001,PMS-88232\r\n";
const KIND_ORDER: VarianceKind[] = ["MATCH", "OVER", "UNDER", "NO_AGREED_RATE", "AMBIGUOUS", "CURRENCY_MISMATCH"];

function downloadTemplate() {
  const url = URL.createObjectURL(new Blob([TEMPLATE_CSV], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "billed-rate-extract-template.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function ExtractUploadDrawer({ isOpen, onClose, clients, defaultClientUid, onUploaded }: {
  isOpen: boolean;
  onClose: () => void;
  clients: ReturnType<typeof useBillingClients>;
  defaultClientUid?: string;
  onUploaded: () => void;
}) {
  // The Drawer unmounts its children when closed, so each open starts from a clean form.
  return (
    <Drawer isOpen={isOpen} onClose={onClose} title="Upload billed-rate extract" size="lg">
      <UploadForm clients={clients} defaultClientUid={defaultClientUid} onUploaded={onUploaded} onClose={onClose} />
    </Drawer>
  );
}

function UploadForm({ clients, defaultClientUid, onUploaded, onClose }: {
  clients: ReturnType<typeof useBillingClients>;
  defaultClientUid?: string;
  onUploaded: () => void;
  onClose: () => void;
}) {
  const action = useBillingAction();
  const [result, setResult] = useState<{ detail: ExtractRunDetail; created: boolean }>();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    const clientProfileUid = fieldText(form, "clientProfileUid");
    void action.run(async () => {
      if (!clientProfileUid) throw new Error("Choose a client.");
      if (!(file instanceof File) || !file.size) throw new Error("Choose a non-empty CSV file.");
      if (file.size > MAX_FILE_BYTES) throw new Error("The file is larger than 5 MB. Split the extract into smaller files.");
      setResult(await uploadBilledRateExtract(clientProfileUid, file));
      onUploaded();
    });
  }

  if (result) {
    const { run } = result.detail;
    return (
      <div className="space-y-5">
        <Alert
          variant={result.created ? "success" : "info"}
          message={result.created
            ? `Stored ${run.lineCount} line${run.lineCount === 1 ? "" : "s"}; ${run.discrepancyCount} need${run.discrepancyCount === 1 ? "s" : ""} the rates team.`
            : "This file was already uploaded for the client. Nothing new was stored; the earlier run is shown."}
        />
        <dl className={`${insetClassName} grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3`}>
          {KIND_ORDER.map((kind) => (
            <div key={kind} className="min-w-0">
              <dt className={labelClassName}>{KIND_LABELS[kind]}</dt>
              <dd className="mt-1 text-lg font-bold tabular-nums text-ink">{run.kindCounts[kind] ?? 0}</dd>
            </div>
          ))}
        </dl>
        <p className={`${helpClassName} break-all`}>Digest {run.fileDigest.slice(0, 16)}… · parser {run.parserVersion}</p>
        <div className="flex flex-wrap gap-2 border-t border-border pt-5">
          <Button onClick={onClose}>Done</Button>
          <Button variant="secondary" onClick={() => setResult(undefined)}>Upload another</Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <ActionError message={action.error} />
      <fieldset disabled={action.busy} className="space-y-5">
        <ClientField clients={clients} defaultValue={defaultClientUid} />
        <div className="space-y-1.5">
          <Field
            label="PMS extract (CSV)"
            hint={<>Columns <code className="break-all">matter_reference, timekeeper_id, grade, service_date, hours, billed_rate, currency, invoice_reference, source_row_id</code>. Give a timekeeper or a grade on each row.</>}
          >
            <Input type="file" name="file" accept=".csv,text/csv" required className={fileInputClassName} />
          </Field>
          <button type="button" onClick={downloadTemplate} className={`w-fit cursor-pointer rounded-sm pl-1 text-xs font-semibold text-ink/60 underline underline-offset-4 hover:text-ink ${focusRingClassName}`}>Download template</button>
        </div>
        <p className={helpClassName}>
          Each line is checked against the agreed rate in Ratebook. Rates are never converted between currencies. A file with any invalid row is not stored, and uploading the same file twice stores it once.
        </p>
        <p className={helpClassName}>You will not be able to resolve discrepancies from an extract you upload: a second person on the rates team does that.</p>
        <div className="border-t border-border pt-5">
          <Button type="submit" loading={action.busy}>Upload and check</Button>
        </div>
      </fieldset>
    </form>
  );
}
