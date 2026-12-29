"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { HiOutlineDocumentText } from "react-icons/hi";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Drawer } from "@/components/ui/Drawer";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { useAuth } from "@/hooks/useAuth";
import { usePermission } from "@/hooks/usePermission";
import {
  createGuideline, linkGuidelineDraft, listGuidelineSourceDocuments, listGuidelines, publishGuideline, uploadGuidelineSourceDocument,
} from "@/lib/api/modules/preflight.api";
import { PERMISSIONS } from "@/lib/utils/permissions";
import { CitedPdfReview } from "./CitedPdfReview";
import { GuidelineDiff } from "./ClientPackDrafts";
import { GuidelineIngestionPanel, GuidelineLineage } from "./GuidelineIngestionPanel";
import { GuidelineRequestsPanel } from "./GuidelineRequestsPanel";
import { LearnedSuggestionsPanel } from "./LearnedSuggestionsPanel";
import {
  ActionError, Button, ClientField, Field, PanelHeader, QueryFeedback, SelectField, StatusBadge, fieldText, fileInputClassName, focusRingClassName,
  gridClassName, helpClassName, humanLabel, insetClassName, labelClassName, panelClassName, useBillingAction, useBillingClients, useBillingQuery,
} from "./billing-ui";
import { RULE_KINDS, TIMEKEEPER_LEVELS, levelLabel } from "./preflight.types";
import type { GuidelineRequest, GuidelineRule, GuidelineSourceDocument, RuleKind } from "./preflight.types";
import { clauseLabel, guidelineStatusLabel } from "./guidelineLabels";
import { saveGuidelinePdf } from "./preflight-download";
import { formatDate, formatCount } from "@/lib/utils/format";
import { formatDate as fmtDate, localToday } from "@/lib/utils/format";
import { SkeletonLines } from "@/components/ui/Skeleton";

/** The diff against the previous version of a published guideline, read only when the reviewer opens it. */
function PreviousVersionChanges({ guidelineUid }: { guidelineUid: string }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="group text-ink/80" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className={`w-fit cursor-pointer rounded-md text-xs font-bold text-ink/70 hover:text-ink ${focusRingClassName}`}>What changed from the previous version</summary>
      {open && <div className="mt-3"><GuidelineDiff guidelineUid={guidelineUid} /></div>}
    </details>
  );
}

export function GuidelinesPanel({ clients, initialRunUid }: { clients: ReturnType<typeof useBillingClients>; initialRunUid?: string }) {
  const { user } = useAuth();
  const canWrite = usePermission(PERMISSIONS.PREFLIGHT_WRITE);
  const canPublish = usePermission(PERMISSIONS.PREFLIGHT_PUBLISH);
  const guidelines = useBillingQuery(listGuidelines);
  const action = useBillingAction();
  const [showForm, setShowForm] = useState(false);
  const [draftSeed, setDraftSeed] = useState<Pick<GuidelineRequest, "uid" | "clientProfileUid" | "sourceDocumentUid" | "coverageFrom" | "coverageTo">>();
  const [requestRefreshKey, setRequestRefreshKey] = useState(0);
  const clientName = (uid: string) => clients.find((client) => client.uid === uid)?.name ?? uid;
  const sectionRef = useRef<HTMLElement>(null);

  // The sidebar's "Guidelines" link opens Preflight at #guidelines; bring this section into view once it renders.
  useEffect(() => {
    if (window.location.hash === "#guidelines") sectionRef.current?.scrollIntoView({ block: "start" });
  }, []);

  return (
    <section ref={sectionRef} id="guidelines" className={`${panelClassName} scroll-mt-6 space-y-5`}>
      <PanelHeader
        title="Client guidelines"
        description="Drafted and published billing guidelines, with the source citation for every rule."
        actions={canWrite && <Button variant="secondary" onClick={() => { setDraftSeed(undefined); setShowForm(true); }}>Draft guideline</Button>}
      />
      <Drawer isOpen={canWrite && showForm} onClose={() => { setShowForm(false); setDraftSeed(undefined); }} title="New client guideline" size="xl">
        <GuidelineForm
          key={draftSeed?.uid ?? "manual-draft"}
          clients={clients}
          initialClientUid={draftSeed?.clientProfileUid}
          initialSourceDocumentUid={draftSeed?.sourceDocumentUid ?? undefined}
          initialEffectiveFrom={draftSeed?.coverageFrom ?? undefined}
          initialEffectiveTo={draftSeed?.coverageTo ?? undefined}
          requestUid={draftSeed?.uid}
          onSaved={(linkedFromRequest) => {
            setShowForm(false);
            setDraftSeed(undefined);
            guidelines.reload();
            if (linkedFromRequest) setRequestRefreshKey((value) => value + 1);
          }}
        />
      </Drawer>
      <QueryFeedback {...guidelines} />
      <ActionError message={action.error} />
      {!guidelines.loading && guidelines.data?.length === 0 && <EmptyState title="No client guidelines have been drafted." icon={<HiOutlineDocumentText className="h-5 w-5" />} />}
      {!!guidelines.data?.length && <ul className="divide-y divide-border rounded-2xl border border-border">
        {guidelines.data.map((guideline) => (
          <li key={guideline.uid} className="space-y-3 p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-ink">{clientName(guideline.clientProfileUid)} · v{guideline.version}</span>
                  <StatusBadge status={guideline.status} label={guidelineStatusLabel(guideline, localToday())} />
                </div>
                <p className="mt-1 text-xs text-ink/60">{fmtDate(guideline.effectiveFrom)}{guideline.effectiveTo ? ` to ${fmtDate(guideline.effectiveTo)}` : " onward"}</p>
              </div>
              {canPublish && guideline.status === "DRAFT" && (guideline.createdBy === user?.id ? (
                <p className={helpClassName}>Another authorised user must publish this draft.</p>
              ) : (
                <Button variant="secondary" disabled={action.busy || guidelines.loading} onClick={() => void action.run(async () => {
                  await publishGuideline(guideline.uid);
                  guidelines.reload();
                  setRequestRefreshKey((value) => value + 1);
                })}>Publish guideline</Button>
              ))}
            </div>
            {guideline.status === "DRAFT" ? <GuidelineDiff guidelineUid={guideline.uid} /> : guideline.version > 1 && <PreviousVersionChanges guidelineUid={guideline.uid} />}
            <details className="group text-ink/80">
              <summary className={`w-fit cursor-pointer rounded-md text-xs font-bold text-ink/70 hover:text-ink ${focusRingClassName}`}>Rules and sources</summary>
              <ul className="mt-3 space-y-3">
                {guideline.rules.map((rule) => <li key={rule.uid} className={`${insetClassName} flex flex-wrap items-center gap-x-3 gap-y-2`}>
                  <span className="min-w-0 wrap-anywhere">{humanLabel(rule.kind)}{rule.taskCode ? ` (${rule.taskCode})` : ""}{rule.rateCap != null ? ` (${rule.timekeeperClass ? `${levelLabel(rule.timekeeperClass)}: ` : ""}${rule.currency} ${rule.rateCap})` : ""} · {rule.sourceDocumentReference}{rule.sourcePageNumber != null ? ` · page ${rule.sourcePageNumber}` : ""} · {clauseLabel(rule.sourceClause)}</span>
                  {rule.citationStatus && <Badge variant={rule.citationStatus === "QUOTE_FOUND_IN_PDF_TEXT" ? "success" : "warning"}>{rule.citationStatus === "QUOTE_FOUND_IN_PDF_TEXT" ? "Quote found in PDF text" : "Reference only · unverified"}</Badge>}
                  {rule.sourceDocumentUid && <CitedPdfReview key={rule.sourceDocumentUid} className="basis-full" sourceDocumentUid={rule.sourceDocumentUid} clientProfileUid={guideline.clientProfileUid} fileName={rule.sourceDocumentReference || "Guideline source PDF"} pageNumber={rule.sourcePageNumber} excerpt={rule.sourceExcerpt} />}
                  {rule.sourceDocumentUid && <Button variant="secondary" onClick={() => void action.run(async () => {
                    await saveGuidelinePdf(rule.sourceDocumentUid!, guideline.clientProfileUid, rule.sourceDocumentReference || "guideline.pdf");
                  })}>Download cited PDF</Button>}
                </li>)}
              </ul>
            </details>
            <GuidelineLineage guidelineUid={guideline.uid} />
          </li>
        ))}
      </ul>}
      <GuidelineIngestionPanel clients={clients} canWrite={canWrite} onDraftCreated={guidelines.reload} initialRunUid={initialRunUid} />
      <LearnedSuggestionsPanel clients={clients} canWrite={canWrite} onDraftCreated={guidelines.reload} />
      <GuidelineRequestsPanel
        clients={clients}
        canWrite={canWrite}
        refreshKey={requestRefreshKey}
        onDraftGuideline={(request) => {
          setDraftSeed({ uid: request.uid, clientProfileUid: request.clientProfileUid, sourceDocumentUid: request.sourceDocumentUid,
            coverageFrom: request.coverageFrom, coverageTo: request.coverageTo });
          setShowForm(true);
        }}
      />
    </section>
  );
}

function GuidelineForm({ clients, onSaved, initialClientUid, initialSourceDocumentUid, initialEffectiveFrom, initialEffectiveTo, requestUid }: {
  clients: ReturnType<typeof useBillingClients>;
  onSaved: (linkedFromRequest: boolean) => void;
  initialClientUid?: string;
  initialSourceDocumentUid?: string;
  initialEffectiveFrom?: string;
  initialEffectiveTo?: string;
  requestUid?: string;
}) {
  const [rows, setRows] = useState<{ id: number; kind: RuleKind; sourceDocumentUid: string; pageNumber: string; excerpt: string; level: string }[]>(() => [{
    id: 0, kind: RULE_KINDS[0], sourceDocumentUid: initialSourceDocumentUid ?? "", pageNumber: "", excerpt: "", level: "",
  }]);
  const nextId = useRef(1);
  const action = useBillingAction();
  const sourceAction = useBillingAction();
  const [clientUid, setClientUid] = useState(initialClientUid ?? "");
  const [savedDraftUid, setSavedDraftUid] = useState<string>();
  const [documents, setDocuments] = useState<GuidelineSourceDocument[]>([]);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [documentsError, setDocumentsError] = useState<string>();
  const [uploadedNotice, setUploadedNotice] = useState<string>();

  useEffect(() => {
    const selectedClientUid = clientUid.trim();
    if (!selectedClientUid) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setDocumentsLoading(true);
      setDocumentsError(undefined);
      listGuidelineSourceDocuments(selectedClientUid, controller.signal).then(
        (result) => { if (!controller.signal.aborted) setDocuments(result); },
        (error: unknown) => { if (!controller.signal.aborted) setDocumentsError(error instanceof Error ? error.message : "Could not load source PDFs."); },
      ).finally(() => { if (!controller.signal.aborted) setDocumentsLoading(false); });
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [clientUid]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void action.run(async () => {
      const rules: GuidelineRule[] = rows.map(({ id, kind }) => ({
        kind,
        sourceClause: fieldText(data, `clause-${id}`),
        ...(fieldText(data, `source-document-${id}`) ? {
          sourceDocumentUid: fieldText(data, `source-document-${id}`),
          sourcePageNumber: Number(fieldText(data, `page-${id}`)),
        } : { sourceDocumentReference: fieldText(data, `source-${id}`) }),
        sourceExcerpt: fieldText(data, "excerpt-" + id),
        ...(kind === "BLOCKED_TASK_CODE" ? { taskCode: fieldText(data, `task-${id}`) } : {}),
        ...(kind === "HOURLY_RATE_CAP" ? { rateCap: Number(fieldText(data, `cap-${id}`)), currency: fieldText(data, `currency-${id}`).toUpperCase(), timekeeperClass: rows.find((row) => row.id === id)?.level || null } : {}),
      }));
      const draft = savedDraftUid ? { uid: savedDraftUid } : await createGuideline({
        clientProfileUid: fieldText(data, "clientProfileUid"),
        effectiveFrom: fieldText(data, "effectiveFrom"),
        effectiveTo: fieldText(data, "effectiveTo") || undefined,
        rules,
      });
      if (requestUid) {
        try {
          await linkGuidelineDraft(requestUid, draft.uid);
        } catch {
          setSavedDraftUid(draft.uid);
          throw new Error(`Draft ${draft.uid} was saved, but the request link failed. Retry the link before closing this form.`);
        }
      }
      onSaved(Boolean(requestUid));
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      {requestUid && <p className={helpClassName}>Started from request <span className="break-all font-mono text-[11px] text-ink/50">{requestUid}</span>. The received PDF and coverage dates are prefilled; verify them and the cited rules. Another authorised user must publish the saved draft.</p>}
      <ActionError message={action.error} />
      {requestUid && savedDraftUid ? <div className="space-y-3">
        <div role="status"><Alert variant="warning" message={`Draft ${savedDraftUid} is saved. Link it to the request before continuing.`} /></div>
        <Button type="button" loading={action.busy} onClick={() => void action.run(async () => {
          await linkGuidelineDraft(requestUid, savedDraftUid);
          onSaved(true);
        })}>Retry linking saved draft</Button>
      </div> : <fieldset disabled={action.busy || Boolean(initialSourceDocumentUid && !documents.some((document) => document.uid === initialSourceDocumentUid))} className="space-y-6">
        {requestUid && initialSourceDocumentUid && !documents.some((document) => document.uid === initialSourceDocumentUid)
          && <SkeletonLines label="Loading the received client PDF" lines={2} />}
        <div className={gridClassName}>
          <ClientField clients={clients} value={clientUid} readOnly={Boolean(requestUid)} onChange={(value) => {
            setClientUid(value);
            setDocuments([]);
            setDocumentsError(undefined);
            setDocumentsLoading(false);
            setUploadedNotice(undefined);
          }} />
        </div>
        <div className={gridClassName}>
          <Field label="Effective from"><Input name="effectiveFrom" type="date" defaultValue={initialEffectiveFrom ?? ""} required /></Field>
          <Field label="Effective to"><Input name="effectiveTo" type="date" defaultValue={initialEffectiveTo ?? ""} /></Field>
        </div>
        <section className={`${insetClassName} space-y-3`} aria-label="Guideline source documents">
          <div>
            <h4 className="text-sm font-bold text-ink">Source PDFs for this client</h4>
            <p className={`mt-1 ${helpClassName}`}>Citations are checked against text extracted from the selected page (1-based, may differ from printed pagination). Scanned pages are not OCR’d; use a manual reference for those.</p>
          </div>
          <Field label="Upload a guideline PDF" hint={!clientUid.trim() ? "Choose a client first." : undefined}><Input type="file" accept="application/pdf,.pdf" className={fileInputClassName} disabled={!clientUid.trim() || sourceAction.busy} onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (!file || !clientUid.trim()) return;
            setUploadedNotice(undefined);
            void sourceAction.run(async () => {
              const uploaded = await uploadGuidelineSourceDocument(clientUid.trim(), file);
              setDocuments((current) => [uploaded, ...current.filter((document) => document.uid !== uploaded.uid)]);
              setUploadedNotice(`${uploaded.originalFileName} PDF validated · ${formatCount(uploaded.pageCount, "page")}`);
            });
          }} /></Field>
          <ActionError message={sourceAction.error || documentsError} />
          {documentsLoading && <SkeletonLines label="Loading client PDFs" />}
          {uploadedNotice && <p role="status" className="text-sm font-semibold text-ink/75">{uploadedNotice}</p>}
          {documents.length > 0 && <ul className="divide-y divide-border rounded-2xl border border-border bg-surface text-sm">
            {documents.map((document) => <li key={document.uid} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <span className="min-w-0"><strong className="break-all">{document.originalFileName}</strong><span className="block text-xs text-ink/60">{formatCount(document.pageCount, "page")} · {formatBytes(document.sizeBytes)} · {formatDate(document.uploadedAt)}</span></span>
              <Button type="button" variant="secondary" disabled={sourceAction.busy} onClick={() => void sourceAction.run(async () => {
                await saveGuidelinePdf(document.uid, document.clientProfileUid, document.originalFileName);
              })}>Download PDF</Button>
            </li>)}
          </ul>}
        </section>
        {rows.map((row, index) => {
          const { id, kind } = row;
          const selectedDocument = documents.find((document) => document.uid === row.sourceDocumentUid);
          return (
            <fieldset key={id} className={`${insetClassName} min-w-0 space-y-4`}>
              <legend className={`float-left w-full ${labelClassName}`}>Rule {index + 1}</legend>
              <div className={`${gridClassName} clear-both`}>
                <SelectField label="Rule kind" value={kind} options={RULE_KINDS.map((value) => ({ value, label: humanLabel(value) }))} onChange={(value) => {
                  const selectedKind = value as RuleKind;
                  setRows((current) => current.map((item) => item.id === id ? { ...item, kind: selectedKind } : item));
                }} />
                <SelectField
                  label="Source document"
                  name={`source-document-${id}`}
                  disabled={Boolean(requestUid) && id === 0}
                  value={row.sourceDocumentUid}
                  options={[{ value: "", label: "Enter a document reference manually" }, ...documents.map((document) => ({ value: document.uid, label: `${document.originalFileName} · ${formatCount(document.pageCount, "page")}` }))]}
                  onChange={(value) => setRows((current) => current.map((item) => item.id === id ? { ...item, sourceDocumentUid: value, pageNumber: "", excerpt: "" } : item))}
                />
                {kind === "MANUAL_REVIEW_REQUIRED" && <div role="note" className="rounded-2xl border border-border bg-surface p-3 text-sm text-ink/70 sm:col-span-2">
                  <strong className="mb-1 block text-ink">Manual rule · always REVIEW</strong>
                  <p>This obligation is retained with its source citation. Lysp does not evaluate it or record a manual approval in this workflow, so it cannot become PASS here.</p>
                </div>}
                {kind === "RATE_ADJUSTMENT_BASIS" && <div role="note" className="rounded-2xl border border-border bg-surface p-3 text-sm text-ink/70 sm:col-span-2">
                  <strong className="mb-1 block text-ink">Rate calculation source</strong>
                  <p>This source explains how to compare an adjusted fee with the agreed rate. The numeric cap still comes from the rate agreement; this source adds citation and does not create a separate invoice hold.</p>
                </div>}
                {row.sourceDocumentUid ? <>
                  <Field label="Source page (1-based PDF viewer page)"><Input name={`page-${id}`} type="number" min="1" max={selectedDocument?.pageCount} step="1" required value={row.pageNumber} onChange={(event) => {
                    const value = event.currentTarget.value;
                    setRows((current) => current.map((item) => item.id === id ? { ...item, pageNumber: value } : item));
                  }} /></Field>
                  <Field label="Verbatim source excerpt"><Input name={"excerpt-" + id} maxLength={2000} required value={row.excerpt} onChange={(event) => {
                    const value = event.currentTarget.value;
                    setRows((current) => current.map((item) => item.id === id ? { ...item, excerpt: value } : item));
                  }} /></Field>
                  {selectedDocument && <CitedPdfReview
                    key={row.sourceDocumentUid}
                    className="sm:col-span-2"
                    sourceDocumentUid={row.sourceDocumentUid}
                    clientProfileUid={clientUid.trim()}
                    fileName={selectedDocument.originalFileName}
                    pageNumber={Number(row.pageNumber)}
                    excerpt={row.excerpt}
                  />}
                </> : <Field label="Source document reference"><Input name={`source-${id}`} placeholder="For example, OCG 2026" required /></Field>}
                <Field label="Source clause"><Input name={`clause-${id}`} required /></Field>
                {kind === "BLOCKED_TASK_CODE" && <Field label="Blocked task code"><Input name={`task-${id}`} required /></Field>}
                {kind === "HOURLY_RATE_CAP" && <>
                  <Field label="Hourly rate cap"><Input name={`cap-${id}`} type="number" min="0" step="any" required /></Field>
                  <Field label="Cap currency"><Input name={`currency-${id}`} pattern="[A-Za-z]{3}" maxLength={3} required /></Field>
                  <SelectField label="Applies to" value={rows.find((row) => row.id === id)?.level ?? ""}
                    options={[{ value: "", label: "Every timekeeper" }, ...TIMEKEEPER_LEVELS.map((level) => ({ value: level, label: levelLabel(level) }))]}
                    onChange={(value) => setRows((current) => current.map((item) => item.id === id ? { ...item, level: value } : item))} />
                </>}
              </div>
              {rows.length > 1 && <Button variant="secondary" onClick={() => setRows((current) => current.filter((item) => item.id !== id))}>Remove rule {index + 1}</Button>}
            </fieldset>
          );
        })}
        <div className="flex flex-wrap gap-2 border-t border-border pt-5">
          <Button type="submit" loading={action.busy}>Save guideline draft</Button>
          <Button variant="secondary" onClick={() => {
            const id = nextId.current++;
            setRows((current) => [...current, { id, kind: RULE_KINDS[0], sourceDocumentUid: "", pageNumber: "", excerpt: "", level: "" }]);
          }}>Add rule</Button>
        </div>
      </fieldset>}
    </form>
  );
}

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

