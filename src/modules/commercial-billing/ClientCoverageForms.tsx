"use client";

import { localToday } from "@/lib/utils/format";
import { useCallback, useState } from "react";
import type { FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Input, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import {
  addClientBillingCoverage,
  addClientExternalIdentifier,
  addClientHierarchy,
  addClientMatterIdentifier,
  listClientMatterIdentifiers,
} from "@/lib/api/modules/client-coverage.api";
import {
  ActionError, Button, EmptyNote, Field, QueryFeedback, SelectField, fieldText, gridClassName, helpClassName, labelClassName,
  useBillingAction, useBillingClients, useBillingQuery,
} from "./billing-ui";
import type {
  ClientMatterIdentifier,
  CreateClientBillingCoverage,
  CreateClientExternalIdentifier,
  CreateClientHierarchy,
  CreateClientMatterIdentifier,
} from "./client-coverage.types";
import { EXTERNAL_IDENTIFIER_TYPE_OPTIONS, IDENTIFIER_NAMESPACE_OPTIONS } from "./client-coverage.types";
import { PersonName } from "./PersonName";
import { formatDateTime } from "@/lib/utils/format";

export type CoverageForm = "hierarchy" | "identifier" | "billing" | null;
export const COVERAGE_FORM_LABELS = { hierarchy: "Add client hierarchy", identifier: "Add external identifier", billing: "Record billing coverage" };

export function today() {
  return localToday();
}

export function period(from: string, to?: string | null) {
  return `${from || "Start date unavailable"} — ${to || "ongoing"}`;
}

export function MatterIdentifierManagement({ clientProfileUid, canWrite, formOpen, onCloseForm, onChanged }: {
  clientProfileUid: string;
  canWrite: boolean;
  formOpen: boolean;
  onCloseForm: () => void;
  onChanged: (message?: string) => void;
}) {
  const load = useCallback((signal: AbortSignal) => listClientMatterIdentifiers(clientProfileUid, signal), [clientProfileUid]);
  const query = useBillingQuery(load);
  const action = useBillingAction();
  const [correctionUid, setCorrectionUid] = useState("");
  const activeMappings = (query.data ?? []).filter((item) => !item.supersededAt && !item.supersededBy);
  const selectedMapping = activeMappings.find((item) => item.uid === correctionUid);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const identifierValue = selectedMapping?.identifierValue ?? String(form.get("matterIdentifierValue") ?? "");
    if (!identifierValue.trim()) {
      action.run(async () => { throw new Error("Enter the exact source-system matter ID."); });
      return;
    }
    const input: CreateClientMatterIdentifier = {
      systemNamespace: selectedMapping?.systemNamespace ?? (fieldText(form, "matterNamespace") as CreateClientMatterIdentifier["systemNamespace"]),
      sourceSystem: selectedMapping?.sourceSystem ?? fieldText(form, "matterSourceSystem"),
      identifierValue: selectedMapping?.identifierValue ?? identifierValue,
      matterReference: fieldText(form, "canonicalMatterReference"),
      effectiveFrom: fieldText(form, "matterEffectiveFrom"),
      effectiveTo: fieldText(form, "matterEffectiveTo") || null,
      sourceReference: fieldText(form, "matterSourceReference"),
      supersedesUid: selectedMapping?.uid ?? null,
      correctionReason: selectedMapping ? fieldText(form, "correctionReason") : null,
    };
    void action.run(async () => {
      await addClientMatterIdentifier(clientProfileUid, input);
      query.reload();
      setCorrectionUid("");
      onChanged(selectedMapping
        ? "Matter mapping corrected. The prior version and correction reason remain in history."
        : "Matter ID mapping saved. Existing mappings and their history remain recorded.");
    });
  }

  return <section aria-label="Matter identifier mappings" className="min-w-0 space-y-4 border-t border-border pt-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h4 className="text-base font-bold text-ink">Matter ID mappings</h4>
        <p className={`mt-1 max-w-3xl ${helpClassName}`}>Links an exact PMS or e-billing matter ID to this client and a canonical Ratebook matter reference, by inclusive effective dates. No fuzzy matching or automatic merge.</p>
      </div>
      <Badge>Exact match</Badge>
    </div>
    <QueryFeedback {...query} />
    {!query.loading && !query.error && (query.data?.length ?? 0) === 0 && <EmptyNote>No matter ID mappings recorded for this client.</EmptyNote>}
    {!!query.data?.length && <ul className="grid min-w-0 gap-3 lg:grid-cols-2">
      {query.data.map((item) => <MatterIdentifierRecord key={item.uid} item={item} />)}
    </ul>}
    <Modal isOpen={formOpen && canWrite} onClose={onCloseForm} title={selectedMapping ? "Correct exact matter ID mapping" : "Add exact matter ID mapping"} size="2xl">
      <div className="space-y-5">
        <p className={helpClassName}>Keep leading zeroes; IDs are trimmed and matched as strings, and effective dates include both endpoints. The Ratebook reference does not by itself verify that an active agreement exists.</p>
        {activeMappings.length > 0 && <SelectField
          label="Correct an active mapping · optional"
          value={correctionUid}
          onChange={setCorrectionUid}
          options={[{ value: "", label: "Create a new mapping" }, ...activeMappings.map((item) => ({ value: item.uid, label: `${item.sourceSystem} · ${item.identifierValue} → ${item.matterReference} · ${period(item.effectiveFrom, item.effectiveTo)}` }))]}
        />}
        <form key={correctionUid || "new-matter-mapping"} id="matter-identifier-editor" onSubmit={submit} className="space-y-5">
          <ActionError message={action.error} />
          <fieldset disabled={action.busy} className={gridClassName}>
            <SelectField label="System namespace" name="matterNamespace" defaultValue={selectedMapping?.systemNamespace ?? "PMS"} disabled={Boolean(selectedMapping)} options={IDENTIFIER_NAMESPACE_OPTIONS} />
            <Field label="Source system"><Input name="matterSourceSystem" required maxLength={100} placeholder="e.g. Clio Manage" readOnly={Boolean(selectedMapping)} defaultValue={selectedMapping?.sourceSystem ?? ""} /></Field>
            <Field label="Exact source matter ID"><Input name="matterIdentifierValue" required maxLength={255} autoComplete="off" placeholder="e.g. 00012345" readOnly={Boolean(selectedMapping)} defaultValue={selectedMapping?.identifierValue ?? ""} /></Field>
            <Field label="Configured canonical Ratebook reference"><Input name="canonicalMatterReference" required maxLength={255} autoComplete="off" placeholder="e.g. MAT-2026-014" defaultValue={selectedMapping?.matterReference ?? ""} /></Field>
            <Field label="Effective from · inclusive"><Input name="matterEffectiveFrom" type="date" required defaultValue={selectedMapping?.effectiveFrom ?? today()} /></Field>
            <Field label="Effective to · inclusive · optional"><Input name="matterEffectiveTo" type="date" defaultValue={selectedMapping?.effectiveTo ?? ""} /></Field>
            <Field label="Source reference · required" className="sm:col-span-2"><Input name="matterSourceReference" required maxLength={512} placeholder="Export filename, signed schedule, ticket or other provenance" defaultValue={selectedMapping?.sourceReference ?? ""} /></Field>
            {selectedMapping && <Field label="Correction reason · required" className="sm:col-span-2"><Textarea name="correctionReason" rows={3} required maxLength={1000} placeholder="Explain why the prior mapping is being replaced." /></Field>}
          </fieldset>
          <div className="flex flex-wrap gap-2"><Button type="submit" loading={action.busy}>{selectedMapping ? "Save correction" : "Save matter mapping"}</Button><Button type="button" variant="secondary" onClick={onCloseForm} disabled={action.busy}>Cancel</Button></div>
        </form>
      </div>
    </Modal>
  </section>;
}

function MatterIdentifierRecord({ item }: { item: ClientMatterIdentifier }) {
  const superseded = Boolean(item.supersededAt || item.supersededBy);
  return <li className={`min-w-0 rounded-2xl border border-border p-4 ${superseded ? "bg-field/40" : "bg-surface"}`}>
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0"><p className="break-all font-mono text-sm font-bold text-ink">{item.identifierValue}</p><p className="mt-1 wrap-anywhere text-xs text-ink/60">{item.systemNamespace} · {item.sourceSystem}</p></div>
      <Badge variant={superseded ? "neutral" : "success"}>{superseded ? "Superseded · history" : "Recorded mapping"}</Badge>
    </div>
    <dl className="mt-3 grid min-w-0 gap-x-4 gap-y-3 border-t border-border pt-3 text-sm sm:grid-cols-2">
      <div className="min-w-0"><dt className={labelClassName}>Configured canonical Ratebook reference</dt><dd className="mt-1 break-all font-mono font-semibold">{item.matterReference}</dd><p className="mt-1 text-xs text-ink/55">Mapping target only; active agreement validity is checked separately.</p></div>
      <div className="min-w-0"><dt className={labelClassName}>Effective period · inclusive</dt><dd className="mt-1">{period(item.effectiveFrom, item.effectiveTo)}</dd></div>
      {item.sourceReference && <div className="min-w-0 sm:col-span-2"><dt className={labelClassName}>Source reference</dt><dd className="mt-1 wrap-anywhere">{item.sourceReference}</dd></div>}
      {item.correctionReason && <div className="min-w-0 sm:col-span-2"><dt className={labelClassName}>Correction reason recorded for this version</dt><dd className="mt-1 wrap-anywhere">{item.correctionReason}</dd></div>}
      {(item.recordedBy || item.recordedAt) && <div className="min-w-0 sm:col-span-2"><dt className={labelClassName}>Recorded</dt><dd className="mt-1 wrap-anywhere text-xs text-ink/70"><PersonName uid={item.recordedBy} fallback="Actor not supplied" />{item.recordedAt ? ` · ${formatDateTime(item.recordedAt)}` : ""}</dd></div>}
      {superseded && <div className="min-w-0 sm:col-span-2"><dt className={labelClassName}>Superseded</dt><dd className="mt-1 wrap-anywhere text-xs text-ink/70">{item.supersededBy ? "Superseded by a newer record" : "Successor not supplied"}{item.supersededAt ? ` · ${formatDateTime(item.supersededAt)}` : ""}</dd></div>}
    </dl>
  </li>;
}

export function CoverageEditor({ type, clientProfileUid, onCancel, onSaved }: { type: Exclude<CoverageForm, null>; clientProfileUid: string; onCancel: () => void; onSaved: (message: string) => void }) {
  const action = useBillingAction();
  const labels = COVERAGE_FORM_LABELS;
  const clients = useBillingClients();
  const parentOptions = clients.filter((client) => client.uid !== clientProfileUid)
    .map((client) => ({ value: client.uid, label: client.name }));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void action.run(async () => {
      const effectiveTo = fieldText(form, "effectiveTo") || null;
      const sourceReference = fieldText(form, "sourceReference") || null;
      if (type === "hierarchy") {
        const input: CreateClientHierarchy = {
          parentClientProfileUid: fieldText(form, "parentClientProfileUid"),
          effectiveFrom: fieldText(form, "effectiveFrom"),
          effectiveTo,
          sourceReference,
          changeReason: fieldText(form, "changeReason"),
        };
        await addClientHierarchy(clientProfileUid, input);
      } else if (type === "identifier") {
        const input: CreateClientExternalIdentifier = {
          systemNamespace: fieldText(form, "systemNamespace") as CreateClientExternalIdentifier["systemNamespace"],
          sourceSystem: fieldText(form, "sourceSystem"),
          identifierType: fieldText(form, "identifierType") as CreateClientExternalIdentifier["identifierType"],
          identifierValue: fieldText(form, "identifierValue"),
          effectiveFrom: fieldText(form, "effectiveFrom"),
          effectiveTo,
          sourceReference,
        };
        await addClientExternalIdentifier(clientProfileUid, input);
      } else {
        const input: CreateClientBillingCoverage = {
          platform: fieldText(form, "platform"),
          status: fieldText(form, "status") as CreateClientBillingCoverage["status"],
          effectiveFrom: fieldText(form, "effectiveFrom"),
          effectiveTo,
          changeReason: fieldText(form, "changeReason"),
          sourceReference,
        };
        await addClientBillingCoverage(clientProfileUid, input);
      }
      onSaved(`${labels[type]} saved.`);
    });
  }

  return <form id="client-coverage-editor" onSubmit={submit} className="space-y-5">
    <ActionError message={action.error} />
    <fieldset disabled={action.busy} className="space-y-5">
      {type === "hierarchy" && (parentOptions.length > 0
        ? <SelectField label="Parent client" name="parentClientProfileUid" required placeholder="Choose the parent client" options={parentOptions}
            hint="Records a relationship only. Parent rates and coverage are not copied or inherited." />
        : <Field label="Parent client profile ID" hint="Records a relationship only. Parent rates and coverage are not copied or inherited.">
          <Input name="parentClientProfileUid" required autoComplete="off" placeholder="Enter an existing client profile ID" />
        </Field>)}
      {type === "identifier" && <div className={gridClassName}>
        <SelectField label="System namespace" name="systemNamespace" required defaultValue="PMS" options={IDENTIFIER_NAMESPACE_OPTIONS} />
        <Field label="Source system"><Input name="sourceSystem" required maxLength={100} placeholder="e.g. Clio Manage" /></Field>
        <SelectField label="Identifier type" name="identifierType" required defaultValue="CLIENT" options={EXTERNAL_IDENTIFIER_TYPE_OPTIONS} />
        <Field label="Identifier value"><Input name="identifierValue" required maxLength={255} /></Field>
        <p className={`${helpClassName} sm:col-span-2`}>A new PMS client ID takes over from its start date. Drafts and new agreements read it; agreements already agreed or live keep the number they were saved with. Start it on or before the date of the first agreement or matter you will agree.</p>
      </div>}
      {type === "billing" && <div className={gridClassName}>
        <Field label="Billing platform"><Input name="platform" required maxLength={160} placeholder="Use the platform name supplied by your firm" /></Field>
        <SelectField
          label="Coverage status"
          name="status"
          required
          placeholder="Select a verified status"
          options={[
            { value: "COVERED", label: "Covered" },
            { value: "NOT_COVERED", label: "Not covered · verified gap" },
            { value: "NOT_REQUIRED", label: "Not required · needs second-user confirmation" },
          ]}
        />
        <p className={`sm:col-span-2 ${helpClassName}`}>Unknown stays unknown until verified. “Not covered” records a known gap; “not required” stays pending until another authorised user confirms.</p>
      </div>}
      <div className={gridClassName}>
        <Field label="Effective from"><Input name="effectiveFrom" type="date" required defaultValue={today()} /></Field>
        <Field label="Effective to · optional"><Input name="effectiveTo" type="date" /></Field>
        {type !== "identifier" && <Field label="Change reason"><Input name="changeReason" required maxLength={2000} placeholder="Why is this record being added?" /></Field>}
        {/* The server requires provenance for an identifier and for a Covered record; a hierarchy link may omit it. */}
        <Field label={type === "identifier" ? "Source reference · required"
          : type === "billing" ? "Source reference · required for Covered" : "Source reference · optional"}>
          <Input name="sourceReference" required={type === "identifier"} maxLength={512} placeholder="Document, ticket or source ID" />
        </Field>
      </div>
      <div className="flex flex-wrap gap-2"><Button type="submit" loading={action.busy}>Save record</Button><Button variant="secondary" onClick={onCancel} disabled={action.busy}>Cancel</Button></div>
    </fieldset>
  </form>;
}
