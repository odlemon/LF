"use client";

import { localToday } from "@/lib/utils/format";
import { billingRouteHelp } from "./billingRouteHelp";
import { useEffect, useState } from "react";
import { getClientCoverage } from "@/lib/api/modules/client-coverage.api";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { previewInvoiceIdentity, uploadCheck } from "@/lib/api/modules/preflight.api";
import {
  ActionError, Button, ClientField, Field, SelectField, Uid, checkboxClassName, fieldErrorTextClassName, fieldText, fileInputClassName,
  gridClassName, helpClassName, humanLabel, insetClassName, labelClassName, useBillingAction, useBillingClients,
} from "./billing-ui";
import { IntakeBadge } from "./IntakeEvidence";
import { mergeFileValue, sameIgnoringCase, type FileFillableField } from "./invoiceFileFields";
import type { BillingRoute, InvoiceCheck, InvoiceCheckDetail, InvoiceIdentity, InvoiceIdentityPreview, InvoiceUploadInput } from "./preflight.types";
import { formatDate as fmtDate } from "@/lib/utils/format";

/** Inline messages for the required fields, keyed by field name. */
const REQUIRED_MESSAGES: Record<string, string> = {
  clientProfileUid: "Choose the client profile.",
  invoiceReference: "Enter the invoice reference.",
  currency: "Enter the three-letter invoice currency.",
  billingPlatform: "Enter the billing platform.",
  identitySourceSystem: "Enter the identity source system.",
  clientIdentifier: "Enter the client identifier.",
  file: "Choose the invoice file (CSV or LEDES).",
};

const BILLING_ROUTE_OPTIONS = [
  { value: "UNKNOWN", label: "Unknown · not yet verified" },
  { value: "MANUAL", label: "Manual submission" },
  { value: "EBILLING", label: "E-billing platform" },
];

export function InvoiceUpload({ clients, previous, previousIdentity, onChecked }: {
  clients: ReturnType<typeof useBillingClients>;
  previous?: InvoiceCheck;
  previousIdentity?: InvoiceIdentity | null;
  onChecked: (result: InvoiceCheckDetail) => void;
}) {
  const action = useBillingAction();
  const previewAction = useBillingAction();
  const [billingRoute, setBillingRoute] = useState<BillingRoute>(previous?.billingRoute ?? "UNKNOWN");
  const [billingPlatform, setBillingPlatform] = useState(previous?.billingRoute === "EBILLING"
    ? previousIdentity?.sourceSystem ?? previous.billingPlatform ?? ""
    : previous?.billingPlatform ?? "");
  const [identitySourceSystem, setIdentitySourceSystem] = useState(previousIdentity?.sourceSystem ?? (previous?.billingRoute === "EBILLING" ? previous.billingPlatform ?? "" : ""));
  // The route the client's coverage records ("Legal Tracker, covered"), offered until the user picks a route.
  const [routeChosen, setRouteChosen] = useState(Boolean(previous));
  const [routeFromCoverage, setRouteFromCoverage] = useState<string | null>(null);
  const [clientIdentifier, setClientIdentifier] = useState(previousIdentity?.clientIdentifier ?? "");
  const [entityIdentifier, setEntityIdentifier] = useState(previousIdentity?.entityIdentifier ?? "");
  const [matterIdentifier, setMatterIdentifier] = useState("");
  const [clientProfileUid, setClientProfileUid] = useState(previous?.clientProfileUid ?? "");
  const [invoiceReference, setInvoiceReference] = useState(previous?.invoiceReference ?? "");
  const [matterReference, setMatterReference] = useState(previous?.matterReference ?? "");
  const [currencyCode, setCurrencyCode] = useState(previous?.currency ?? "");
  const [identityConfirmed, setIdentityConfirmed] = useState(false);
  const [identityPreview, setIdentityPreview] = useState<InvoiceIdentityPreview>();
  const [confirmAgain, setConfirmAgain] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  // Fields the user typed by hand. A file never overwrites these; it fills only blank or file-filled fields.
  const [typedFields, setTypedFields] = useState<ReadonlySet<FileFillableField>>(() => new Set());
  // "File says X" notes under typed values that differ from the chosen file.
  const [fileNotes, setFileNotes] = useState<Partial<Record<FileFillableField, string>>>({});

  useEffect(() => {
    if (routeChosen || !clientProfileUid) return;
    const controller = new AbortController();
    const today = localToday();
    getClientCoverage(clientProfileUid, today, controller.signal).then((coverage) => {
      const covered = coverage.billingCoverage.filter((item) => item.status === "COVERED" && item.platform
        && item.effectiveFrom <= today && (!item.effectiveTo || item.effectiveTo >= today));
      const platforms = [...new Set(covered.map((item) => item.platform as string))];
      if (platforms.length !== 1) {
        setRouteFromCoverage(null);
        return;
      }
      setBillingRoute("EBILLING");
      setBillingPlatform(platforms[0]);
      setIdentitySourceSystem(platforms[0]);
      setRouteFromCoverage(platforms[0]);
    }).catch(() => {
      // Without coverage access or data the user states the route, as before.
    });
    return () => controller.abort();
  }, [clientProfileUid, routeChosen]);

  // The number on the client's record, so a file carrying a different client ID is explained by name.
  const [recorded, setRecorded] = useState<{ uid: string; number: string | null }>();
  const recordedNumber = recorded && recorded.uid === clientProfileUid ? recorded.number : null;
  useEffect(() => {
    if (!clientProfileUid) return;
    const controller = new AbortController();
    const today = localToday();
    getClientCoverage(clientProfileUid, today, controller.signal).then((coverage) => {
      const own = (coverage.externalIdentifiers ?? []).filter((item) => !item.supersededAt && item.systemNamespace === "PMS" && item.identifierType === "CLIENT"
        && item.effectiveFrom <= today && (!item.effectiveTo || item.effectiveTo >= today))
        .sort((a, b) => Number(a.clientProfileUid !== undefined && a.clientProfileUid !== clientProfileUid) - Number(b.clientProfileUid !== undefined && b.clientProfileUid !== clientProfileUid) || b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
      setRecorded({ uid: clientProfileUid, number: own?.identifierValue ?? "" });
    }).catch(() => setRecorded({ uid: clientProfileUid, number: null }));
    return () => controller.abort();
  }, [clientProfileUid]);

  /** Records a hand edit: the field now belongs to the user and its file note no longer applies. */
  function typedBy(field: FileFillableField) {
    setTypedFields((current) => current.has(field) ? current : new Set(current).add(field));
    setFileNotes((current) => {
      if (!(field in current)) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function clearFieldError(name: string) {
    setFieldErrors((current) => {
      if (!(name in current)) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
  }

  function previewFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    setIdentityPreview(undefined);
    setIdentityConfirmed(false);
    if (!file) {
      setConfirmAgain(false);
      return;
    }
    // A new file always needs a fresh attestation; say so when one was given before (this form or the previous revision).
    setConfirmAgain(Boolean(previous) || identityConfirmed);
    setFileNotes({});
    // What a file-filled field falls back to when this file has no value: the previous revision's value, or blank.
    const base: Record<FileFillableField, string> = {
      clientProfileUid: previous?.clientProfileUid ?? "",
      invoiceReference: previous?.invoiceReference ?? "",
      currency: previous?.currency ?? "",
      matterReference: previous?.matterReference ?? "",
      clientIdentifier: previous ? previousIdentity?.clientIdentifier ?? "" : "",
      entityIdentifier: previous ? previousIdentity?.entityIdentifier ?? "" : "",
    };
    const current: Record<FileFillableField, string> = {
      clientProfileUid, invoiceReference, currency: currencyCode, matterReference, clientIdentifier, entityIdentifier,
    };
    const setters: Record<FileFillableField, (value: string) => void> = {
      clientProfileUid: setClientProfileUid,
      invoiceReference: setInvoiceReference,
      currency: setCurrencyCode,
      matterReference: setMatterReference,
      clientIdentifier: setClientIdentifier,
      entityIdentifier: setEntityIdentifier,
    };
    // A corrected revision keeps the previous revision's client profile, invoice reference and currency outright.
    const revisionLocked = (field: FileFillableField) => Boolean(previous)
      && (field === "clientProfileUid" || field === "invoiceReference" || field === "currency");
    const fields = (Object.keys(setters) as FileFillableField[]).filter((field) => !revisionLocked(field));
    // Until the new file is read, values an earlier file filled go back to their base; typed values stay.
    for (const field of fields) {
      if (!typedFields.has(field)) setters[field](base[field]);
    }
    setMatterIdentifier("");
    const namespace = billingRoute === "EBILLING" ? "EBILLING" : "PMS";
    const sourceSystem = billingRoute === "EBILLING" ? billingPlatform : identitySourceSystem;
    void previewAction.run(async () => {
      if (!sourceSystem.trim()) throw new Error("Enter the identity source system before selecting the invoice file.");
      const result = await previewInvoiceIdentity(file, namespace, sourceSystem);
      setIdentityPreview(result);
      setMatterIdentifier(result.extracted.matterIdentifier ?? "");
      const mappedMatterReferences = result.dates.map((date) => date.matterStatus === "MATCHED" && (date.matterCandidates?.length ?? 0) === 1
        ? date.matterCandidates[0].matterReference
        : null);
      const oneMappedMatter = mappedMatterReferences.length > 0
        && mappedMatterReferences.every((reference) => reference != null && reference === mappedMatterReferences[0]);
      const suggestedMatter = oneMappedMatter ? mappedMatterReferences[0] : result.extracted.matterReference;

      const first = result.dates[0]?.clientCandidates;
      const oneFirmClient = first?.length === 1 && result.dates.length > 0
        && result.dates.every((date) => date.clientStatus === "MATCHED"
          && date.clientCandidates.length === 1
          && date.clientCandidates[0].clientProfileUid === first[0].clientProfileUid);
      // The client profile follows the file only when the file resolves its client ID to exactly one firm client.
      const fileClientProfile = result.extracted.clientIdentifier != null && oneFirmClient ? first[0].clientProfileUid : null;

      const fromFile: Record<FileFillableField, string | null | undefined> = {
        clientProfileUid: fileClientProfile,
        invoiceReference: result.extracted.invoiceReference,
        currency: result.extracted.currency,
        matterReference: suggestedMatter,
        clientIdentifier: result.extracted.clientIdentifier,
        entityIdentifier: result.extracted.entityIdentifier,
      };
      const notes: Partial<Record<FileFillableField, string>> = {};
      const nowFromFile: FileFillableField[] = [];
      for (const field of fields) {
        const merged = mergeFileValue({
          current: current[field],
          typed: typedFields.has(field),
          fileValue: fromFile[field],
          base: base[field],
          sameValue: field === "currency" ? sameIgnoringCase : undefined,
          describe: field === "clientProfileUid" ? () => first?.[0]?.clientName ?? "another client" : undefined,
        });
        setters[field](merged.value);
        if (merged.note) notes[field] = merged.note;
        if (merged.fromFile) {
          nowFromFile.push(field);
          clearFieldError(field);
        }
      }
      setFileNotes(notes);
      // A field the file filled is the file's again, even if the user once typed into it and cleared it.
      if (nowFromFile.length) {
        setTypedFields((typed) => {
          const next = new Set(typed);
          nowFromFile.forEach((field) => next.delete(field));
          return next;
        });
      }
    });
  }

  /**
   * Native validation bubbles are clipped by the drawer's scroll area, so required fields are checked here:
   * each one gets an inline message, and the first is scrolled into view and focused.
   */
  function showInvalidFields(formElement: HTMLFormElement) {
    const errors: Record<string, string> = {};
    let first: HTMLInputElement | undefined;
    for (const element of Array.from(formElement.elements)) {
      if (!(element instanceof HTMLInputElement) || !element.name || !element.willValidate) continue;
      const blank = element.required && element.type !== "file" && element.type !== "checkbox" && !element.value.trim();
      if ((element.checkValidity() && !blank) || errors[element.name]) continue;
      errors[element.name] = REQUIRED_MESSAGES[element.name] ?? (element.validationMessage || "Complete this field.");
      first ??= element;
    }
    setFieldErrors(errors);
    if (!first) return false;
    // The shared dropdown validates through a hidden proxy input; focus its visible trigger instead.
    const target = first.tabIndex === -1 ? first.parentElement?.querySelector("button") ?? first : first;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    target.focus({ preventScroll: true });
    return true;
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (showInvalidFields(event.currentTarget)) return;
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    void action.run(async () => {
      if (!(file instanceof File) || !file.size) throw new Error("Choose a non-empty invoice file (CSV or LEDES).");
      const route = fieldText(form, "billingRoute") as BillingRoute;
      const platform = fieldText(form, "billingPlatform");
      if (route === "EBILLING" && !platform) throw new Error("Choose the e-billing platform before running this check.");
      const sourceSystem = route === "EBILLING" ? platform : fieldText(form, "identitySourceSystem");
      const clientId = String(form.get("clientIdentifier") ?? "");
      const entityId = String(form.get("entityIdentifier") ?? "");
      const confirmed = form.get("identityConfirmed") === "on";
      if (!sourceSystem.trim()) throw new Error("Enter the identity source system.");
      if (!clientId.trim()) throw new Error("Enter the client identifier.");
      const input: InvoiceUploadInput = previous ? {
        ...previous,
        identityConfirmed: confirmed,
        identityNamespace: route === "EBILLING" ? "EBILLING" : "PMS",
        identitySourceSystem: sourceSystem,
        clientIdentifier: clientId,
        entityIdentifier: entityId || null,
        matterIdentifier: String(form.get("matterIdentifier") ?? "") || null,
        matterReference: fieldText(form, "matterReference") || null,
        billingRoute: route,
        billingPlatform: route === "EBILLING" ? platform : null,
      } : {
        clientProfileUid: fieldText(form, "clientProfileUid"),
        invoiceReference: fieldText(form, "invoiceReference"),
        identityConfirmed: confirmed,
        identityNamespace: route === "EBILLING" ? "EBILLING" : "PMS",
        identitySourceSystem: sourceSystem,
        clientIdentifier: clientId,
        entityIdentifier: entityId || null,
        matterIdentifier: String(form.get("matterIdentifier") ?? "") || null,
        matterReference: fieldText(form, "matterReference") || null,
        currency: fieldText(form, "currency").toUpperCase(),
        billingRoute: route,
        billingPlatform: route === "EBILLING" ? platform : null,
      };
      onChecked(await uploadCheck(input, file, previous?.uid));
    });
  }

  const matterReferenceField = (
    <Field label="Matter reference" hint={fileNotes.matterReference}><Input name="matterReference" value={matterReference} onChange={(event) => { setMatterReference(event.target.value); typedBy("matterReference"); setIdentityConfirmed(false); setIdentityPreview(undefined); }} /></Field>
  );

  return (
    <form onSubmit={submit} noValidate onChange={(event) => { if (event.target instanceof HTMLInputElement && event.target.name) clearFieldError(event.target.name); }} className="space-y-6">
      <ActionError message={action.error} />
      <ActionError message={previewAction.error} />
      <fieldset disabled={action.busy || previewAction.busy} className="space-y-6">
        <FormSection step="1" title="Invoice">
          {previous ? matterReferenceField : <div className={gridClassName}>
            <div className="flex min-w-0 flex-col gap-1.5">
              <ClientField clients={clients} value={clientProfileUid} onChange={(value) => {
                setClientProfileUid(value);
                typedBy("clientProfileUid");
                setIdentityConfirmed(false);
                setIdentityPreview(undefined);
                clearFieldError("clientProfileUid");
              }} />
              {fieldErrors.clientProfileUid && <p role="alert" className={fieldErrorTextClassName}>{fieldErrors.clientProfileUid}</p>}
              {fileNotes.clientProfileUid && <p className={`pl-1 ${helpClassName}`}>{fileNotes.clientProfileUid}</p>}
            </div>
            <Field label="Invoice reference" error={fieldErrors.invoiceReference} hint={fileNotes.invoiceReference}><Input error={Boolean(fieldErrors.invoiceReference)} name="invoiceReference" value={invoiceReference} onChange={(event) => { setInvoiceReference(event.target.value); typedBy("invoiceReference"); setIdentityPreview(undefined); }} required /></Field>
            {matterReferenceField}
            <Field label="Invoice currency" error={fieldErrors.currency} hint={fileNotes.currency}><Input error={Boolean(fieldErrors.currency)} name="currency" value={currencyCode} onChange={(event) => { setCurrencyCode(event.target.value); typedBy("currency"); setIdentityPreview(undefined); }} pattern="[A-Za-z]{3}" placeholder="GBP" maxLength={3} required /></Field>
          </div>}
        </FormSection>

        <FormSection step="2" title="Billing route" help={billingRouteHelp(billingRoute, "single")}>
          <div className={gridClassName}>
            <SelectField label="Billing route" name="billingRoute" value={billingRoute} options={BILLING_ROUTE_OPTIONS} onChange={(value) => {
              const route = value as BillingRoute;
              setRouteChosen(true);
              setRouteFromCoverage(null);
              setBillingRoute(route);
              setIdentityPreview(undefined);
              setIdentityConfirmed(false);
              // Switching route keeps every identity value the user typed. The source system field always shows the latest
              // value (typed, or the platform in e-billing), so going to e-billing uses it as the platform rather than an
              // older or empty platform value. Leaving e-billing keeps the source system and the hidden platform text.
              if (route === "EBILLING") {
                const platform = identitySourceSystem.trim() ? identitySourceSystem : billingPlatform;
                setBillingPlatform(platform);
                setIdentitySourceSystem(platform);
              }
            }} />
            {billingRoute === "EBILLING" && <Field label="Billing platform" error={fieldErrors.billingPlatform} hint={routeFromCoverage === billingPlatform && routeFromCoverage ? "From the client's recorded billing coverage" : undefined}><Input error={Boolean(fieldErrors.billingPlatform)} name="billingPlatform" value={billingPlatform} onChange={(event) => {
              setRouteChosen(true);
              setBillingPlatform(event.target.value);
              setIdentitySourceSystem(event.target.value);
              setIdentityPreview(undefined);
              setIdentityConfirmed(false);
            }} required maxLength={100} placeholder="Select or enter the firm’s platform" /></Field>}
          </div>
        </FormSection>

        <FormSection step="3" title="Invoice identity" help="Resolved against firm records before client-specific checks run. Unconfirmed, missing or conflicting identity keeps the result at REVIEW.">
          <div className={gridClassName}>
            <Field label="Identity namespace"><Input aria-label="Identity namespace" value={billingRoute === "EBILLING" ? "EBILLING" : "PMS"} readOnly /></Field>
            <Field label="Identity source system" error={fieldErrors.identitySourceSystem}><Input error={Boolean(fieldErrors.identitySourceSystem)} name="identitySourceSystem" value={billingRoute === "EBILLING" ? billingPlatform : identitySourceSystem} onChange={(event) => {
              setIdentitySourceSystem(event.target.value);
              setIdentityPreview(undefined);
              setIdentityConfirmed(false);
            }} required maxLength={100} readOnly={billingRoute === "EBILLING"} placeholder={billingRoute === "EBILLING" ? "Synchronized from billing platform" : "e.g. Clio Manage"} /></Field>
            <Field label="Client identifier" error={fieldErrors.clientIdentifier} hint={fileNotes.clientIdentifier}><Input error={Boolean(fieldErrors.clientIdentifier)} name="clientIdentifier" value={clientIdentifier} onChange={(event) => { setClientIdentifier(event.target.value); typedBy("clientIdentifier"); setIdentityConfirmed(false); setIdentityPreview(undefined); }} required maxLength={255} placeholder="Exact ID from the source system" /></Field>
            <Field label="Entity identifier (optional)" hint={fileNotes.entityIdentifier}><Input name="entityIdentifier" value={entityIdentifier} onChange={(event) => { setEntityIdentifier(event.target.value); typedBy("entityIdentifier"); setIdentityConfirmed(false); setIdentityPreview(undefined); }} maxLength={255} placeholder="Exact billed-entity ID, if available" /></Field>
            <Field
              label="Matter ID · exact value from the file"
              className="sm:col-span-2"
              hint="Read from the matter_identifier column of the file (a Word bill's client matter reference). Read-only here. If the file has no value, this stays blank: the check then matches the matter by the matter reference above, and flags a missing matter identifier where a mapping needs one."
            ><Input name="matterIdentifier" value={matterIdentifier} readOnly maxLength={500} placeholder={identityPreview ? "No matter ID found in this file" : "Filled when you choose the file"} /></Field>
          </div>
        </FormSection>

        <FormSection step="4" title="Invoice file" help={<>CSV, LEDES 1998B, LEDES 1998BI or Word (.docx); the format is detected from the content, never from the file name, and a file can be up to 2 MiB. CSV requires <code className="break-all">line_reference, service_date, timekeeper_id, grade, hours, unit_rate, task_code</code> and may add <code className="break-all">invoice_reference, matter_reference, matter_identifier, currency, client_identifier, entity_identifier</code>. CSV checks do not cover narratives or tax. Use LEDES for narrative checks and LEDES 1998BI for line tax checks. LEDES: one invoice per file; only fee lines are rate-checked and totals are reconciled. LEDES 1998B states no currency, so enter it above. Matter IDs are matched exactly, leading zeroes preserved. PDF, Excel and older .doc bills are not supported; save them as CSV, LEDES or .docx.</>}>
          <Field label="Invoice file" error={fieldErrors.file}><Input error={Boolean(fieldErrors.file)} type="file" name="file" accept=".csv,.txt,.ledes,.docx,text/csv,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={previewFile} required className={fileInputClassName} /></Field>
          {previewAction.busy && <p role="status" className="text-sm text-ink/60">Reading invoice values and checking firm identifier mappings…</p>}
          {/* The recorded number is the client's PMS number; on the e-billing route the ID is the platform's, so it is not compared. */}
          {billingRoute !== "EBILLING" && recordedNumber !== null && clientIdentifier.trim() !== "" && (recordedNumber === ""
            ? <p role="status" className={helpClassName}>This client has no PMS client number on its record, so the file&apos;s client ID cannot be matched to it. Add it on the client record first.</p>
            : !sameIgnoringCase(clientIdentifier.trim(), recordedNumber.trim()) && <p role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">The client ID in this file ({clientIdentifier.trim()}) is not the number on this client&apos;s record ({recordedNumber}). Check that the file belongs to this client, or correct the number on the client record; it is entered there once.</p>)}
          {identityPreview && <InvoiceIdentityPreviewCard preview={identityPreview} />}
        </FormSection>

        <label className={`${insetClassName} flex cursor-pointer items-start gap-3 text-sm`}>
          <input type="checkbox" aria-label="Identity confirmation" name="identityConfirmed" checked={identityConfirmed} onChange={(event) => { setIdentityConfirmed(event.target.checked); if (event.target.checked) setConfirmAgain(false); }} className={`mt-0.5 ${checkboxClassName}`} />
          <span>
            <span className="block font-semibold text-ink">I, as the biller, verified the client, billed entity and matter identifiers against this invoice and confirmed the selected Lysp client and matter references.</span>
            <span className={`mt-1 block ${helpClassName}`}>Leave unchecked if you cannot verify the mappings. Changing the file, client profile, matter reference or any identifier clears this confirmation.</span>
            {confirmAgain && !identityConfirmed && <span role="status" className="mt-1 block text-xs font-semibold text-ink">Confirm the identity again for this file.</span>}
          </span>
        </label>

        <div className="flex flex-wrap gap-2 border-t border-border pt-5">
          <Button type="submit" loading={action.busy}>{previous ? "Run revision check" : "Run invoice check"}</Button>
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

function InvoiceIdentityPreviewCard({ preview }: { preview: InvoiceIdentityPreview }) {
  const extracted = preview.extracted;
  const valueRows = [
    ["Invoice", extracted.invoiceReference],
    ["Matter reference", extracted.matterReference],
    ["Matter ID", extracted.matterIdentifier],
    ["Currency", extracted.currency],
    ["Client ID", extracted.clientIdentifier],
    ["Entity ID", extracted.entityIdentifier],
  ] as const;
  // Anything that is not an exact match, an explicit mismatch or simply absent needs a human look.
  const variant = (status: string) => status === "MATCHED" ? "success" : status === "NOT_PROVIDED" ? "neutral" : status === "CLIENT_MISMATCH" ? "error" : "warning";

  return (
    <section aria-label="Invoice identity preview" className="space-y-4 rounded-2xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-sm font-bold text-ink">Invoice values and firm matches</h4>
          <p className="mt-0.5 text-xs text-ink/60">{preview.lineCount} {preview.intake ? "fee lines to rate-check" : "invoice lines"} · extracted from this file</p>
          <div className="mt-2"><IntakeBadge source={preview.format} intake={preview.intake} /></div>
        </div>
        <Badge variant="warning">Preview only · biller confirmation required</Badge>
      </div>
      <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-3">
        {valueRows.map(([label, value]) => <div key={label} className="min-w-0">
          <dt className={labelClassName}>{label}</dt>
          <dd className={`mt-1 break-all font-mono text-sm ${value ? "font-semibold text-ink" : "text-ink/50"}`}>{value || "Not present in the file"}</dd>
        </div>)}
      </dl>
      <ul className="divide-y divide-border rounded-2xl border border-border">
        {preview.dates.map((date) => {
          const matterStatus = date.matterStatus ?? "NOT_PROVIDED";
          const matterCandidates = date.matterCandidates ?? [];
          return <li key={date.serviceDate} className="grid gap-3 p-3 md:grid-cols-[100px_1fr_1fr_1.25fr]">
            <div className="text-sm font-bold tabular-nums">{fmtDate(date.serviceDate)}</div>
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2"><span className={labelClassName}>Client</span><Badge variant={variant(date.clientStatus)}>{humanLabel(date.clientStatus)}</Badge></div>
              {date.clientCandidates.map((candidate) => <p key={candidate.clientProfileUid} className="text-xs text-ink/75">{candidate.clientName} <Uid className="block">{candidate.clientProfileUid}</Uid></p>)}
            </div>
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2"><span className={labelClassName}>Billed entity</span><Badge variant={variant(date.entityStatus)}>{humanLabel(date.entityStatus)}</Badge></div>
              {date.entityCandidates.map((candidate) => <p key={candidate.clientProfileUid} className="text-xs text-ink/75">{candidate.clientName} <Uid className="block">{candidate.clientProfileUid}</Uid></p>)}
            </div>
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2"><span className={labelClassName}>Matter ID</span><Badge variant={variant(matterStatus)}>{humanLabel(matterStatus)}</Badge></div>
              {matterCandidates.map((candidate) => <p key={candidate.mappingUid} className="wrap-anywhere text-xs text-ink/75">{candidate.clientName} · configured Ratebook reference <span className="font-mono font-semibold">{candidate.matterReference}</span><Uid className="mt-0.5 block">{candidate.clientProfileUid} · {candidate.effectiveFrom} — {candidate.effectiveTo || "ongoing"}</Uid></p>)}
              {matterStatus === "MATCHED" && <p className="text-[11px] text-ink/55">Exact source ID match effective on this service date.</p>}
            </div>
          </li>;
        })}
      </ul>
      <p className={helpClassName}>Exact-match preview only: no fuzzy matching, leading zeroes preserved, inclusive effective dates. Ratebook agreement coverage is checked separately, and a biller must still confirm identity before client-specific checks run.</p>
    </section>
  );
}
