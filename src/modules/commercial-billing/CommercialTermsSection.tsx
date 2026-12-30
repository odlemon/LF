"use client";

import { useCallback, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Input, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import {
  addClientCommercialTerm,
  getClientCommercialTerms,
  updateClientCommercialTerm,
} from "@/lib/api/modules/client-coverage.api";
import {
  ActionError, Button, EmptyNote, Field, QueryFeedback, checkboxClassName, fieldText,
  gridClassName, helpClassName, humanLabel, labelClassName, useBillingAction, useBillingQuery,
} from "./billing-ui";
import type {
  CommercialTerms,
  GuidelineCommercialTerm,
  ManualCommercialTerm,
  SaveManualCommercialTerm,
} from "./client-coverage.types";
import { PersonName } from "./PersonName";
import { formatDate, formatDateTime } from "@/lib/utils/format";
import { routedPricingRequestLink } from "./clientRateRequestLink";

/**
 * REQ-052: commercial terms shown by source and audience. Published guideline terms cite their clause and quote
 * and are read-only in Ratebook. Manual terms carry audience flags and a required document reference and can be
 * added or edited by a Ratebook writer.
 */
export function CommercialTermsSection({ clientProfileUid, asOf, canWrite, heading = "Terms", description }: {
  clientProfileUid: string;
  asOf?: string;
  canWrite: boolean;
  heading?: string;
  description?: string;
}) {
  const load = useCallback(
    (signal: AbortSignal) => getClientCommercialTerms(clientProfileUid, asOf, signal),
    [clientProfileUid, asOf],
  );
  const terms = useBillingQuery(load);
  const [editing, setEditing] = useState<ManualCommercialTerm | "new" | null>(null);
  const [notice, setNotice] = useState<string>();

  function onSaved(message: string) {
    setEditing(null);
    setNotice(message);
    terms.reload();
  }

  const data = terms.data;
  const pricingRequestUrl = routedPricingRequestLink(data?.ratesRouted === true, data?.pricingRequestUrl, clientProfileUid);
  return <section aria-label="Commercial terms" className="min-w-0 space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h4 className="text-base font-bold text-ink">{heading}</h4>
        <p className={`mt-1 max-w-3xl ${helpClassName}`}>{description ?? "Commercial terms by source and audience, read at the selected date. Published guideline terms are read-only in Ratebook."}</p>
      </div>
      {canWrite && <Button variant="secondary" aria-haspopup="dialog" onClick={() => { setNotice(undefined); setEditing("new"); }}>Add manual term</Button>}
    </div>
    {notice && <p role="status" className="text-sm text-ink/65">{notice}</p>}
    <QueryFeedback {...terms} />
    {data && <>
      {data.ratesRouted ? <div role="note" className="rounded-2xl border border-border bg-field/40 p-4 text-sm text-ink/80">
        <p>Commercial terms for this routed client are handled by {data.pricingTeamName || "Pricing"}.</p>
        {pricingRequestUrl && <Link href={pricingRequestUrl} className="mt-2 inline-flex rounded-sm font-semibold text-ink underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">Open a prefilled pricing request</Link>}
      </div> : <>
        <GuidelineTerms terms={data} />
        <ManualTerms terms={data} canWrite={canWrite} onEdit={(term) => { setNotice(undefined); setEditing(term); }} />
      </>}
    </>}
    <Modal
      isOpen={editing !== null && canWrite}
      onClose={() => setEditing(null)}
      title={editing === "new" ? "Add manual commercial term" : "Edit manual commercial term"}
      size="xl"
    >
      {editing && <CommercialTermForm
        clientProfileUid={clientProfileUid}
        existing={editing === "new" ? null : editing}
        onCancel={() => setEditing(null)}
        onSaved={onSaved}
      />}
    </Modal>
  </section>;
}

function GuidelineTerms({ terms }: { terms: CommercialTerms }) {
  return <div aria-label="Published guideline terms" className="min-w-0 space-y-3 rounded-2xl border border-border bg-field/40 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0">
        <h5 className="text-sm font-bold text-ink">From published guidelines</h5>
        <p className={`mt-0.5 ${helpClassName}`}>Clause and quote are read from the published guideline and cannot be edited in Ratebook.</p>
      </div>
      <Badge>Read-only</Badge>
    </div>
    {terms.guidelineStatus === "MISSING" && <EmptyNote>No published guideline covers this client on {formatDate(terms.asOf)}.</EmptyNote>}
    {terms.guidelineStatus === "AMBIGUOUS" && <p role="note" className="rounded-2xl border border-border bg-surface px-4 py-3 text-sm text-ink/75">More than one published guideline covers this client on {formatDate(terms.asOf)}. Every applicable version is listed with its clause and quote; Lysp does not choose between them.</p>}
    {terms.guidelineStatus === "PUBLISHED" && terms.guidelineTerms.length === 0 && <EmptyNote>The published guideline has no clauses that map to commercial terms.</EmptyNote>}
    {terms.guidelineTerms.length > 0 && <ul className="space-y-2">
      {terms.guidelineTerms.map((term, index) => <li key={`${term.guidelineUid}:${term.code}:${index}`}>
        <GuidelineTermCard term={term} />
      </li>)}
    </ul>}
  </div>;
}

function GuidelineTermCard({ term }: { term: GuidelineCommercialTerm }) {
  return <article className="min-w-0 space-y-2 rounded-2xl border border-border bg-surface p-4 text-sm">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <p className={labelClassName}>Guideline v{term.guidelineVersion} · {humanLabel(term.code)}</p>
        <h6 className="mt-1 font-bold text-ink">{term.title}</h6>
      </div>
      <Badge>Guideline source</Badge>
    </div>
    <p className="leading-6 text-ink/80">{term.statement}</p>
    {term.quote && <blockquote className="border-l-2 border-ink/25 pl-3 text-ink/70">
      <p className="italic">“{term.quote}”</p>
      {term.clause && <footer className="mt-1 text-xs text-ink/55">{term.clause}{term.documentReference ? ` · ${term.documentReference}` : ""}</footer>}
    </blockquote>}
    {!term.quote && term.clause && <p className="text-xs text-ink/55">{term.clause}{term.documentReference ? ` · ${term.documentReference}` : ""}</p>}
    {(term.effectiveFrom || term.effectiveTo) && <p className="text-xs text-ink/55">Effective {term.effectiveFrom ? formatDate(term.effectiveFrom) : "unknown"}{term.effectiveTo ? ` to ${formatDate(term.effectiveTo)}` : " onward"}</p>}
  </article>;
}

function ManualTerms({ terms, canWrite, onEdit }: {
  terms: CommercialTerms;
  canWrite: boolean;
  onEdit: (term: ManualCommercialTerm) => void;
}) {
  return <div aria-label="Manual commercial terms" className="min-w-0 space-y-3 rounded-2xl border border-border bg-field/40 p-4">
    <div className="min-w-0">
      <h5 className="text-sm font-bold text-ink">Manual terms</h5>
      <p className={`mt-0.5 ${helpClassName}`}>Recorded terms with audience flags and the document they come from. At least one audience must apply.</p>
    </div>
    {terms.manualTerms.length === 0 && <EmptyNote>No manual commercial terms recorded for this client.</EmptyNote>}
    {terms.manualTerms.length > 0 && <ul className="space-y-2">
      {terms.manualTerms.map((term) => <li key={term.uid}>
        <article className="min-w-0 space-y-2 rounded-2xl border border-border bg-surface p-4 text-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h6 className="font-bold text-ink wrap-anywhere">{term.title}</h6>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {term.audienceInternal && <Badge>Internal</Badge>}
                {term.audienceClientFacing && <Badge>Client-facing</Badge>}
              </div>
            </div>
            {canWrite && <Button variant="secondary" aria-haspopup="dialog" onClick={() => onEdit(term)}>Edit</Button>}
          </div>
          <p className="leading-6 text-ink/80 wrap-anywhere">{term.termText}</p>
          <p className="text-xs text-ink/65 wrap-anywhere"><span className={labelClassName}>Document reference</span>{" "}{term.documentReference}</p>
          <p className="text-xs text-ink/55">Recorded by <PersonName uid={term.recordedBy} />{term.recordedAt ? ` · ${formatDateTime(term.recordedAt)}` : ""}</p>
          {term.updatedAt && <p className="text-xs text-ink/55">Updated{term.updatedBy ? " by " : ""}{term.updatedBy && <PersonName uid={term.updatedBy} />} · {formatDateTime(term.updatedAt)}</p>}
        </article>
      </li>)}
    </ul>}
  </div>;
}

function CommercialTermForm({ clientProfileUid, existing, onCancel, onSaved }: {
  clientProfileUid: string;
  existing: ManualCommercialTerm | null;
  onCancel: () => void;
  onSaved: (message: string) => void;
}) {
  const action = useBillingAction();
  const [audienceInternal, setAudienceInternal] = useState(existing ? existing.audienceInternal : true);
  const [audienceClientFacing, setAudienceClientFacing] = useState(existing ? existing.audienceClientFacing : false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void action.run(async () => {
      if (!audienceInternal && !audienceClientFacing) {
        throw new Error("Choose at least one audience flag: internal, client-facing or both.");
      }
      const input: SaveManualCommercialTerm = {
        title: fieldText(form, "title"),
        termText: fieldText(form, "termText"),
        audienceInternal,
        audienceClientFacing,
        documentReference: fieldText(form, "documentReference"),
      };
      if (existing) {
        await updateClientCommercialTerm(clientProfileUid, existing.uid, input);
        onSaved("Manual commercial term updated.");
      } else {
        await addClientCommercialTerm(clientProfileUid, input);
        onSaved("Manual commercial term recorded.");
      }
    });
  }

  return <form onSubmit={submit} className="space-y-5">
    <ActionError message={action.error} />
    <p className={helpClassName}>Guideline-sourced terms are read-only. This manual term is stored against the client with the document it came from.</p>
    <fieldset disabled={action.busy} className="space-y-5">
      <Field label="Title · required">
        <Input name="title" required maxLength={200} autoComplete="off" defaultValue={existing?.title ?? ""} placeholder="e.g. Travel time" />
      </Field>
      <Field label="Term · required">
        <Textarea name="termText" required rows={3} minLength={3} maxLength={2000} defaultValue={existing?.termText ?? ""} placeholder="State the commercial term in words" />
      </Field>
      <fieldset className="min-w-0 space-y-2">
        <legend className={`pl-1 ${labelClassName}`}>Audience · choose at least one</legend>
        <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
          <label className="flex cursor-pointer items-start gap-2 text-sm font-semibold text-ink">
            <input type="checkbox" checked={audienceInternal} onChange={(event) => setAudienceInternal(event.target.checked)} className={`mt-0.5 ${checkboxClassName}`} />
            <span>Internal<span className="block text-xs font-normal text-ink/60">Visible to the firm&apos;s pricing and billing teams</span></span>
          </label>
          <label className="flex cursor-pointer items-start gap-2 text-sm font-semibold text-ink">
            <input type="checkbox" checked={audienceClientFacing} onChange={(event) => setAudienceClientFacing(event.target.checked)} className={`mt-0.5 ${checkboxClassName}`} />
            <span>Client-facing<span className="block text-xs font-normal text-ink/60">May be shared with the client</span></span>
          </label>
        </div>
      </fieldset>
      <div className={gridClassName}>
        <Field label="Document reference · required" className="sm:col-span-2" hint="Engagement letter clause, client email or instruction this term comes from.">
          <Input name="documentReference" required maxLength={512} autoComplete="off" defaultValue={existing?.documentReference ?? ""} placeholder="e.g. Engagement letter clause 7" />
        </Field>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={action.busy}>{existing ? "Save changes" : "Save term"}</Button>
        <Button type="button" variant="secondary" onClick={onCancel} disabled={action.busy}>Cancel</Button>
      </div>
    </fieldset>
  </form>;
}
