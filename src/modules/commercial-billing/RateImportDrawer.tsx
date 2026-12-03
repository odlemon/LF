"use client";

import { isAxiosError } from "axios";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode, Ref } from "react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Drawer } from "@/components/ui/Drawer";
import { Input } from "@/components/ui/Input";
import { commitRateImport, previewRateImport, readRateImportColumns } from "@/lib/api/modules/ratebook.api";
import {
  ActionError, Button, ClientField, Field, StatusBadge, fieldText, fileInputClassName, focusRingClassName, gridClassName, helpClassName,
  insetClassName, labelClassName, money, SelectField, tdClassName, thClassName, useBillingAction, useBillingClients,
} from "./billing-ui";
import type { RateImportColumn, RateImportColumnMapping, RateImportColumns, RateImportInput, RateImportPreview, RateImportResult } from "./ratebook.types";
import { formatDate as fmtDate } from "@/lib/utils/format";

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const TEMPLATE_CSV = "timekeeper_id,timekeeper_name,grade,agreed_rate,standard_rate\r\nTK001,Ada Partner,Partner,650,800\r\nTK002,Sam Associate,Associate,400,480\r\n";
const DUPLICATE_COLUMNS = { DUPLICATE_TIMEKEEPER: "timekeeper_id", CONFLICTING_GRADE_RATE: "grade" } as const;
const COLUMN_LABELS: Record<RateImportColumn, string> = {
  timekeeper_id: "Timekeeper ID",
  grade: "Grade",
  agreed_rate: "Agreed rate",
  standard_rate: "Standard rate",
  timekeeper_name: "Timekeeper name",
};
const NOT_IN_FILE = "";
const stickyThClassName = `${thClassName} sticky top-0 z-10 border-b border-border bg-field text-xs font-bold text-ink/60`;

function downloadTemplate() {
  const url = URL.createObjectURL(new Blob([TEMPLATE_CSV], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "rate-schedule-template.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function rate(amount: number | null, currency: string) {
  if (amount == null) return "—";
  try {
    return money(amount, currency);
  } catch {
    return `${amount} ${currency}`;
  }
}

export function RateImportDrawer({ isOpen, onClose, clients, onImported }: {
  isOpen: boolean;
  onClose: () => void;
  clients: ReturnType<typeof useBillingClients>;
  onImported: (result: RateImportResult) => void;
}) {
  // The Drawer unmounts its children when closed, so every open starts from a clean form.
  return (
    <Drawer isOpen={isOpen} onClose={onClose} title="Import rates from a file" size="xl">
      <RateImportForm clients={clients} onImported={onImported} />
    </Drawer>
  );
}

function RateImportForm({ clients, onImported }: Pick<Parameters<typeof RateImportDrawer>[0], "clients" | "onImported">) {
  const action = useBillingAction();
  const [submitted, setSubmitted] = useState<{ input: RateImportInput; file: File }>();
  const [preview, setPreview] = useState<RateImportPreview>();
  const [columns, setColumns] = useState<RateImportColumns>();
  const [mapping, setMapping] = useState<RateImportColumnMapping>({});
  const [columnsState, setColumnsState] = useState<{ loading: boolean; error?: string }>({ loading: false });
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const unmappedRequired = columns ? columns.requiredColumns.filter((column) => !mapping[column]) : [];

  async function chooseFile(file: File | undefined) {
    setColumns(undefined);
    setMapping({});
    if (!file || !file.size || file.size > MAX_FILE_BYTES) {
      setColumnsState({ loading: false });
      return;
    }
    setColumnsState({ loading: true });
    try {
      const read = await readRateImportColumns(file);
      setColumns(read);
      setMapping(read.suggestedMapping);
      setColumnsState({ loading: false });
    } catch (error) {
      const message = isAxiosError(error) ? (error.response?.data as { message?: string } | undefined)?.message : undefined;
      setColumnsState({ loading: false, error: message || "The file's columns could not be read." });
    }
  }

  useEffect(() => {
    if (preview) previewHeading.current?.focus();
  }, [preview]);

  function submitPreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    void action.run(async () => {
      if (!(file instanceof File) || !file.size) throw new Error("Choose a non-empty CSV or XLSX file.");
      if (columns && unmappedRequired.length) throw new Error(`Choose the column that holds ${unmappedRequired.map((column) => COLUMN_LABELS[column]).join(", ")}.`);
      if (file.size > MAX_FILE_BYTES) throw new Error("The file is larger than 2 MB. Split the rate schedule into smaller files.");
      const input: RateImportInput = {
        clientProfileUid: fieldText(form, "clientProfileUid"),
        currency: fieldText(form, "currency").toUpperCase(),
        effectiveFrom: fieldText(form, "effectiveFrom"),
        effectiveTo: fieldText(form, "effectiveTo") || null,
        matterReference: fieldText(form, "matterReference") || null,
        externalClientNumber: fieldText(form, "externalClientNumber") || null,
        columnMapping: columns ? mapping : null,
      };
      if (input.effectiveTo && input.effectiveTo < input.effectiveFrom) throw new Error("Effective to must be on or after effective from.");
      const result = await previewRateImport(input, file);
      setSubmitted({ input, file });
      setPreview(result);
    });
  }

  function commit() {
    if (!submitted || !preview?.importable) return;
    void action.run(async () => {
      try {
        onImported(await commitRateImport(submitted.input, submitted.file, preview.digest));
      } catch (error) {
        if (isAxiosError(error) && error.response?.status === 409) {
          setPreview(undefined);
          throw new Error("The file changed since the preview. Preview it again.");
        }
        throw error;
      }
    });
  }

  return (
    <div className="space-y-6">
      <ActionError message={action.error} />

      {/* Step 1 stays mounted (hidden) during the preview so "Back" keeps every value and the chosen file. */}
      <form onSubmit={submitPreview} hidden={!!preview} className="space-y-5">
        <StepHeading step="1" title="Details and file" />
        <fieldset disabled={action.busy} className="space-y-5">
          <div className={gridClassName}>
            <ClientField clients={clients} />
            <Field label="Currency"><Input name="currency" pattern="[A-Za-z]{3}" maxLength={3} placeholder="GBP" required /></Field>
            <Field label="Effective from"><Input name="effectiveFrom" type="date" required /></Field>
            <Field label="Effective to (optional)"><Input name="effectiveTo" type="date" /></Field>
            <Field label="Matter reference (optional)" hint="Needed before the draft can be agreed."><Input name="matterReference" placeholder="M-007" /></Field>
            <Field label="External client number (optional)" hint="Needed before the draft can be agreed."><Input name="externalClientNumber" placeholder="C-300" /></Field>
          </div>
          <div className="space-y-1.5">
            <Field label="Rate schedule (CSV or XLSX)" hint={<>Use your own export: you match its columns below. Needed: timekeeper ID, grade and agreed rate. Optional: standard rate, timekeeper name. XLSX reads the first visible sheet.</>}>
              <Input type="file" name="file" accept=".csv,text/csv,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required className={fileInputClassName}
                onChange={(event) => void chooseFile(event.currentTarget.files?.[0])} />
            </Field>
            <button type="button" onClick={downloadTemplate} className={`w-fit cursor-pointer rounded-sm pl-1 text-xs font-semibold text-ink/60 underline underline-offset-4 hover:text-ink ${focusRingClassName}`}>Download template</button>
          </div>
          {columnsState.loading && <p className={helpClassName} role="status">Reading the file’s columns…</p>}
          {columnsState.error && <Alert variant="error" message={columnsState.error} />}
          {columns && <ColumnMappingFields columns={columns} mapping={mapping} onChange={setMapping} />}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-5">
            <Button type="submit" loading={action.busy} disabled={columnsState.loading || (!!columns && unmappedRequired.length > 0)}>Preview</Button>
            <p className={helpClassName}>Nothing is saved at this step.</p>
          </div>
        </fieldset>
      </form>

      {preview && submitted && (
        <section aria-label="Rate schedule preview" className="space-y-5">
          <StepHeading step="2" title="Preview" headingRef={previewHeading} meta={`${preview.fileName} · ${preview.format}`} />
          <PreviewBody preview={preview} currency={submitted.input.currency} />
          <p className={helpClassName}>Imported rates are saved as a draft. They still need to be agreed and then confirmed as loaded by a different person.</p>
          {!preview.importable && <p id="rate-import-blocked" className="text-xs font-semibold leading-5 text-ink/75">Import is unavailable until every row error and duplicate is fixed in the file. Go back, choose the corrected file and preview it again.</p>}
          <div className="flex flex-wrap gap-2 border-t border-border pt-5">
            <Button variant="secondary" disabled={action.busy} onClick={() => setPreview(undefined)}>Back</Button>
            <Button loading={action.busy} disabled={!preview.importable || action.busy} aria-describedby={preview.importable ? undefined : "rate-import-blocked"} onClick={commit}>Import as draft</Button>
          </div>
        </section>
      )}
    </div>
  );
}

/** One select per canonical column, prefilled with Lysp's suggestion; the person confirms or changes each. */
function ColumnMappingFields({ columns, mapping, onChange }: {
  columns: RateImportColumns;
  mapping: RateImportColumnMapping;
  onChange: (mapping: RateImportColumnMapping) => void;
}) {
  const used = new Set(Object.values(mapping).filter(Boolean));
  return (
    <section aria-label="Match the file's columns" className={`${insetClassName} min-w-0 space-y-4`}>
      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-sm font-bold text-ink">Match the file&apos;s columns</p>
        <p className="min-w-0 truncate text-xs text-ink/60">{columns.format} · {columns.sourceHeaders.length} {columns.sourceHeaders.length === 1 ? "column" : "columns"}</p>
      </div>
      <p className={helpClassName}>Lysp suggested a match from the header names. Check each one; nothing is read from a column you do not choose.</p>
      <div className={gridClassName}>
        {columns.canonicalColumns.map((column) => {
          const required = columns.requiredColumns.includes(column);
          const options = [
            ...(required ? [] : [{ value: NOT_IN_FILE, label: "Not in this file" }]),
            ...columns.sourceHeaders
              .filter((header) => header === mapping[column] || !used.has(header))
              .map((header) => ({ value: header, label: header })),
          ];
          return (
            <SelectField
              key={column}
              label={`${COLUMN_LABELS[column]}${required ? "" : " (optional)"}`}
              options={options}
              value={mapping[column] ?? NOT_IN_FILE}
              placeholder={required ? "Choose a column" : undefined}
              onChange={(value) => {
                const next = { ...mapping };
                if (value) next[column] = value; else delete next[column];
                onChange(next);
              }}
            />
          );
        })}
      </div>
    </section>
  );
}

function StepHeading({ step, title, meta, headingRef }: { step: string; title: string; meta?: ReactNode; headingRef?: Ref<HTMLHeadingElement> }) {
  return (
    <div className="flex min-w-0 items-baseline gap-3">
      <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-bold text-on-primary">{step}</span>
      <h3 ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="text-sm font-bold text-ink outline-none">{title}</h3>
      {meta && <span className="min-w-0 truncate text-xs text-ink/60">{meta}</span>}
    </div>
  );
}

function PreviewBody({ preview, currency }: { preview: RateImportPreview; currency: string }) {
  const problems = [
    ...preview.rowErrors.map((error) => ({ rows: String(error.rowNumber), column: error.column, message: error.message })),
    ...preview.duplicates.map((duplicate) => ({ rows: duplicate.rowNumbers.join(", "), column: DUPLICATE_COLUMNS[duplicate.type] ?? null, message: duplicate.message })),
  ];
  const conflicts = preview.existingAgreementConflicts;
  const stats = [
    ["Total rows", preview.totalRows],
    ["Valid rows", preview.validRows],
    ["Errors", preview.rowErrors.length],
    ["Duplicates", preview.duplicates.length],
  ] as const;

  return (
    <>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label} className={`${insetClassName} min-w-0`}>
            <dt className={labelClassName}>{label}</dt>
            <dd className="mt-1 text-xl font-bold tabular-nums tracking-tight text-ink">{value}</dd>
          </div>
        ))}
      </dl>

      {problems.length > 0 && (
        <div className="space-y-3">
          <div role="alert"><Alert variant="error" message="This file cannot be imported yet. Fix the rows below in the file, then preview it again." /></div>
          <ScrollTable label="Row errors and duplicates" maxHeight="max-h-64" minWidth="min-w-[480px]">
            <thead><tr><th scope="col" className={stickyThClassName}>Row</th><th scope="col" className={stickyThClassName}>Column</th><th scope="col" className={stickyThClassName}>Message</th></tr></thead>
            <tbody className="divide-y divide-border">
              {problems.map((problem, index) => (
                <tr key={index}>
                  <td className={`${tdClassName} whitespace-nowrap tabular-nums`}>{problem.rows}</td>
                  <td className={`${tdClassName} whitespace-nowrap font-mono text-xs text-ink/80`}>{problem.column ?? "—"}</td>
                  <td className={`${tdClassName} text-ink/80`}>{problem.message}</td>
                </tr>
              ))}
            </tbody>
          </ScrollTable>
        </div>
      )}

      {conflicts.length > 0 && (
        <div className="space-y-3">
          <Alert variant="warning" message={`${conflicts.length === 1 ? "An existing agreement overlaps" : `${conflicts.length} existing agreements overlap`} this period for the client. You can still import the draft.`} />
          <ul aria-label="Overlapping agreements" className="divide-y divide-border rounded-2xl border border-border">
            {conflicts.map((conflict) => (
              <li key={conflict.agreementUid} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 p-3 text-sm">
                <StatusBadge status={conflict.status} />
                <span className="font-semibold text-ink">{conflict.matterReference || "Matter pending"} · v{conflict.version} · {conflict.currency}</span>
                <span className="tabular-nums text-ink/75">{conflict.effectiveFrom ? fmtDate(conflict.effectiveFrom) : "No start date"}{conflict.effectiveTo ? ` to ${fmtDate(conflict.effectiveTo)}` : " onward"}</span>
                <span className="text-ink/75">{conflict.rateDifferences.length} rate {conflict.rateDifferences.length === 1 ? "difference" : "differences"}</span>
                {conflict.blocksActivation && <Badge variant="error">Blocks activation</Badge>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {preview.rows.length > 0 && (
        <ScrollTable label="Rates in this file" maxHeight="max-h-80" minWidth="min-w-[640px]">
          <thead>
            <tr>
              <th scope="col" className={stickyThClassName}>Row</th>
              <th scope="col" className={stickyThClassName}>Timekeeper ID</th>
              <th scope="col" className={stickyThClassName}>Name</th>
              <th scope="col" className={stickyThClassName}>Grade</th>
              <th scope="col" className={`${stickyThClassName} text-right`}>Agreed rate</th>
              <th scope="col" className={`${stickyThClassName} text-right`}>Standard rate</th>
              <th scope="col" className={stickyThClassName}>Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {preview.rows.map((row) => (
              <tr key={row.rowNumber}>
                <td className={`${tdClassName} tabular-nums text-ink/60`}>{row.rowNumber}</td>
                <td className={`${tdClassName} font-semibold text-ink`}>{row.timekeeperId ?? "—"}</td>
                <td className={`${tdClassName} text-ink/80`}>{row.timekeeperName ?? "—"}</td>
                <td className={`${tdClassName} text-ink/80`}>{row.grade ?? "—"}</td>
                <td className={`${tdClassName} whitespace-nowrap text-right font-semibold tabular-nums text-ink`}>{rate(row.agreedRate, currency)}</td>
                <td className={`${tdClassName} whitespace-nowrap text-right tabular-nums text-ink/60`}>{rate(row.standardRate, currency)}</td>
                <td className={tdClassName}><Badge variant={row.valid ? "success" : "error"}>{row.valid ? "Valid" : "Invalid"}</Badge></td>
              </tr>
            ))}
          </tbody>
        </ScrollTable>
      )}

      {preview.ignoredColumns.length > 0 && <p className={helpClassName}>Ignored columns: {preview.ignoredColumns.join(", ")}</p>}
    </>
  );
}

/** Table card that scrolls both ways inside itself, with a sticky header. Focusable so keyboard users can scroll it. */
function ScrollTable({ label, maxHeight, minWidth, children }: { label: string; maxHeight: string; minWidth: string; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-surface">
      <div role="region" aria-label={label} tabIndex={0} className={`${maxHeight} overflow-auto rates-scrollable ${focusRingClassName}`}>
        <table className={`w-full ${minWidth} border-collapse text-left text-sm`}>{children}</table>
      </div>
    </div>
  );
}
