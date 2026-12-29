"use client";

import { useCallback, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { comparePairedPdf, getPairedPdf, type PairedPdfComparison } from "@/lib/api/modules/billing-controls.api";
import {
  ActionError, Button, CollapsibleSection, EmptyNote, Field, QueryFeedback, fileInputClassName, helpClassName, humanLabel,
  insetClassName, labelClassName, useBillingAction, useBillingQuery,
} from "./billing-ui";
import { formatDateTime } from "@/lib/utils/format";

const STATUS_LABEL: Record<string, string> = {
  MATCHED: "Matches the checked file",
  DIFFERENCES: "Differs: bill on hold",
  NO_TEXT: "Could not be read",
  INCOMPLETE: "Comparison incomplete",
};

function StatusPill({ status }: { status: string }) {
  return <Badge variant={status === "DIFFERENCES" ? "error" : status === "MATCHED" ? "success" : "warning"}>{STATUS_LABEL[status] ?? humanLabel(status)}</Badge>;
}

/**
 * REQ-097 (D-68): compare the PDF the client will receive with the file this check read. A difference adds a
 * PAIRED_PDF_MISMATCH finding, so the bill is on hold until a corrected PDF matches or a partner accepts it.
 */
export function PairedPdfPanel({ checkUid, canWrite, isLatest, onChanged }: {
  checkUid: string;
  canWrite: boolean;
  isLatest: boolean;
  onChanged: () => void;
}) {
  const load = useCallback((signal: AbortSignal) => getPairedPdf(checkUid, signal), [checkUid]);
  const latest = useBillingQuery(load);
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<PairedPdfComparison | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const action = useBillingAction();
  const shown = result ?? latest.data ?? null;

  return (
    <CollapsibleSection
      title="Bill PDF comparison"
      ariaLabel="Bill PDF comparison"
      defaultOpen={latest.data?.status === "DIFFERENCES"}
      badge={shown ? <StatusPill status={shown.status} /> : <span className="text-xs text-ink/60">Not compared</span>}
    >
      <div className="space-y-4">
        <p className={helpClassName}>
          Upload the PDF the client will receive. Lysp reads its labelled invoice number, date, matter, total and tax and compares them with
          the checked file. A difference puts the bill on hold until a corrected PDF matches, or a partner accepts the difference as an exception.
          The PDF and compared values are not stored. Field results remain available after refresh. When a matching PDF supplies a missing tax reference, the references and source quote are retained with the comparison.
        </p>
        <QueryFeedback loading={latest.loading && !latest.data && !result} error={latest.error} reload={latest.reload} />
        {!latest.loading && !latest.error && !shown && <EmptyNote>No PDF has been compared with this check yet.</EmptyNote>}
        {shown && (
          <div className={`${insetClassName} space-y-3 text-sm`} role="status" aria-live="polite">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={shown.status} />
              <span className="text-xs text-ink/60">compared {formatDateTime(shown.comparedAt)}</span>
            </div>
            {shown.message && <p className="text-ink/80">{shown.message}</p>}
            {shown.differingFields.length > 0 && <p className="text-xs text-ink/70">Differs: {shown.differingFields.map(humanLabel).join(", ")}</p>}
            {shown.missingFields.length > 0 && <p className="text-xs text-ink/60">Could not compare: {shown.missingFields.map(humanLabel).join(", ")}</p>}
            {shown.taxEvidence && <div className="rounded-lg border border-border p-3 text-xs">
              <p className="font-semibold text-ink">Tax reference presence verified from the matching PDF</p>
              <p>Client {shown.taxEvidence.clientTaxId} · Firm {shown.taxEvidence.firmTaxId}</p>
              <p className="text-ink/70">{shown.taxEvidence.sourceQuote}</p>
              <p className="text-ink/60">Presence only. Registration validity has not been verified.</p>
            </div>}
            {shown.fields.length > 0 && (
              <ul className="divide-y divide-border rounded-2xl border border-border bg-surface text-xs">
                {shown.fields.map((f) => (
                  <li key={f.field} className="grid grid-cols-1 gap-1 px-3 py-2 sm:grid-cols-[9rem_1fr_auto] sm:items-center sm:gap-3">
                    <span className="font-semibold text-ink">{humanLabel(f.field)}</span>
                    <span className="min-w-0 wrap-anywhere tabular-nums text-ink/70">
                      {f.inFile == null && f.inPdf == null ? "Values not retained" : `File ${f.inFile ?? "—"} · PDF ${f.inPdf ?? "—"}`}
                    </span>
                    <span className={f.result === "DIFFERS" ? "font-bold text-ink" : "text-ink/60"}>{humanLabel(f.result)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {canWrite && isLatest && (
          <form className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end" onSubmit={(event) => {
            event.preventDefault();
            if (!file) return;
            void action.run(async () => {
              setResult(await comparePairedPdf(checkUid, file));
              setFile(null);
              setInputKey((value) => value + 1);
              latest.reload();
              onChanged();
            });
          }}>
            <Field label="Bill PDF" className="min-w-0 flex-1" hint="Text PDF up to 10 MB; the first five pages are read.">
              <Input key={inputKey} type="file" accept="application/pdf,.pdf" className={fileInputClassName} disabled={action.busy}
                onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
            </Field>
            <Button type="submit" disabled={!file || action.busy}>{action.busy ? "Comparing…" : "Compare PDF"}</Button>
          </form>
        )}
        {canWrite && !isLatest && <p className={helpClassName}>Open the latest revision to compare a PDF.</p>}
        <ActionError message={action.error} />
        <p className={labelClassName}>First review of labelled fields only; read the PDF before sending.</p>
      </div>
    </CollapsibleSection>
  );
}
