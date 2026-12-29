"use client";

import { isAxiosError } from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import type { FormEvent } from "react";
import { HiOutlineDocumentText } from "react-icons/hi";
import { Drawer } from "@/components/ui/Drawer";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Textarea, fieldClassName } from "@/components/ui/Input";
import { useAuth } from "@/hooks/useAuth";
import { usePermission } from "@/hooks/usePermission";
import { activate, agree, amend, getAgreement, getAgreementHistory, importAgreement, listAgreements, listRatebookGrades, returnToDraft, withdraw } from "@/lib/api/modules/ratebook.api";
import { PERMISSIONS } from "@/lib/utils/permissions";
import { AgreedNotLivePanel } from "./AgreedNotLivePanel";
import { AwaitingImportPanel } from "./AwaitingImportPanel";
import { AgreementForm } from "./AgreementForm";
import { ApprovedTimekeepersSection } from "./ApprovedTimekeepersSection";
import { ClientCoverageStrip } from "./ClientCoverageStrip";
import { CommercialTermsSection } from "./CommercialTermsSection";
import { ClientNumberDrift } from "./ClientNumberDrift";
import { RateImportDrawer } from "./RateImportDrawer";
import { RateResolutionTool } from "./RateResolutionTool";
import { RateTermsSection } from "./RateTermsSection";
import { RateCardExportButtons } from "./ExportButtons";
import { agreementRateRequestLink } from "./clientRateRequestLink";
import {
  ActionError, Button, Detail, Field, PanelHeader, QueryFeedback, StatusBadge, TableCard, Timeline, TimelineItem, Uid, checkboxClassName,
  eyebrowClassName, fieldText, focusRingClassName, gridClassName, helpClassName, humanLabel, insetClassName, labelClassName, linkClassName,
  panelClassName, tableHeadRowClassName, tdClassName, thClassName, useBillingAction, useBillingClients, useBillingQuery,
} from "./billing-ui";
import { RATE_TYPE_LABELS, type RateImportResult, type RatebookAgreement, type RatebookHistoryEvent } from "./ratebook.types";
import { PersonName } from "./PersonName";
import { bySeniority, gradeLabel, gradeLabelMap, type GradeLabels } from "./gradeLabels";
import { formatDate, formatDateTime } from "@/lib/utils/format";
import { formatDate as fmtDate } from "@/lib/utils/format";

const SOURCE_LABELS: Partial<Record<RatebookAgreement["source"], string>> = { RATE_IMPORT: "Rate schedule import" };
const HISTORY_ACTION_LABELS: Partial<Record<RatebookHistoryEvent["action"], string>> = {
  CREATED: "Agreement created",
  IMPORTED_FROM_ENGAGEMENT: "Rates agreed by the client acknowledging the engagement pack",
  TERMS_UPDATED: "Terms updated",
  AGREED: "Rates agreed",
  ACTIVATED: "Confirmed live",
  RETURNED_TO_DRAFT: "Returned to draft",
  IMPORTED_FROM_RATE_FILE: "Imported from rate file",
  RATE_TERM_ADDED: "Override or discount added",
  RATE_TERM_REMOVED: "Draft override or discount removed",
};

function agreementHref(agreement: string) {
  return { pathname: "/commercial-billing", query: { view: "ratebook", agreement } };
}

export function RatebookPanel({ agreementUid, negotiationUid }: { agreementUid?: string; negotiationUid?: string }) {
  const router = useRouter();
  const clients = useBillingClients();
  const canWrite = usePermission(PERMISSIONS.RATEBOOK_WRITE);
  const canReadNegotiation = usePermission(PERMISSIONS.NEGOTIATION_READ);
  const agreements = useBillingQuery(listAgreements);
  const action = useBillingAction();
  const [showCreate, setShowCreate] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [notice, setNotice] = useState<string>();
  // Bumped whenever an agreement changes, so the queue and "agreed, not yet live" panels never show stale rows.
  const [listVersion, setListVersion] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortBy, setSortBy] = useState("recent");
  const needle = search.trim().toLowerCase();
  const shownAgreements = (agreements.data ?? []).filter((agreement) => {
    if (statusFilter && agreement.status !== statusFilter) return false;
    if (!needle) return true;
    const client = clients.find((candidate) => candidate.uid === agreement.clientProfileUid)?.name ?? "";
    return [client, agreement.matterReference, agreement.matterTitle, agreement.externalClientNumber].some((value) => (value ?? "").toLowerCase().includes(needle));
  });
  if (sortBy !== "recent") {
    const clientName = (agreement: RatebookAgreement) => clients.find((candidate) => candidate.uid === agreement.clientProfileUid)?.name ?? agreement.externalClientNumber ?? "";
    const statusOrder = ["PROPOSED", "AGREED", "ACTIVE", "SUPERSEDED", "EXPIRED", "WITHDRAWN"];
    shownAgreements.sort((a, b) => sortBy === "client"
      ? clientName(a).localeCompare(clientName(b)) || (a.matterReference ?? "").localeCompare(b.matterReference ?? "") || a.version - b.version
      : sortBy === "start"
        ? (b.effectiveFrom ?? "").localeCompare(a.effectiveFrom ?? "")
        : statusOrder.indexOf(a.status) - statusOrder.indexOf(b.status) || clientName(a).localeCompare(clientName(b)));
  }
  const reloadAgreements = agreements.reload;
  const refreshLists = useCallback(() => {
    reloadAgreements();
    setListVersion((version) => version + 1);
  }, [reloadAgreements]);

  function openAgreement(agreement: RatebookAgreement) {
    setShowCreate(false);
    setShowImport(false);
    setNotice(undefined);
    refreshLists();
    router.replace(`/commercial-billing?view=ratebook&agreement=${encodeURIComponent(agreement.agreementUid)}`, { scroll: false });
  }

  function closeAgreement() {
    router.replace("/commercial-billing?view=ratebook", { scroll: false });
  }

  function onRatesImported(result: RateImportResult) {
    openAgreement(result.agreement);
    setNotice(result.created
      ? `Draft created from ${result.fileName} · ${result.importedRows} ${result.importedRows === 1 ? "rate" : "rates"}`
      : "This file was already imported — opened the existing draft");
  }

  return (
    <div className="space-y-6">
      {negotiationUid && canWrite && canReadNegotiation && (
        <section className={`${panelClassName} space-y-4`}>
          <PanelHeader title="This engagement is not in the Ratebook yet" description="The agreement is created on its own when the client acknowledges the engagement. This one could not be, so it is brought in here; whatever is still missing is named on the agreement." />
          <ActionError message={action.error} />
          <Button loading={action.busy} onClick={() => void action.run(async () => openAgreement(await importAgreement(negotiationUid)))}>Bring into Ratebook</Button>
        </section>
      )}
      <section className={`${panelClassName} space-y-4`}>
        <PanelHeader
          title="Ratebook agreements"
          description="Agreed client rates by matter, with every version and decision recorded. Agreements negotiated in Lysp appear here on their own when the client acknowledges the engagement."
          actions={canWrite && <>
            <Button variant="secondary" onClick={() => { setNotice(undefined); setShowImport(true); }}>Import rates from a file</Button>
            <Button onClick={() => setShowCreate(true)}>Create manual agreement</Button>
          </>}
        />
        {notice && <p role="status" className="text-sm text-ink/65">{notice}</p>}
        <RateImportDrawer isOpen={canWrite && showImport} onClose={() => setShowImport(false)} clients={clients} onImported={onRatesImported} />
        <Drawer isOpen={canWrite && showCreate} onClose={() => setShowCreate(false)} title="New manual agreement" size="lg">
          <AgreementForm clients={clients} onSaved={openAgreement} />
        </Drawer>
        <QueryFeedback {...agreements} />
        {!agreements.loading && agreements.data?.length === 0 && <EmptyState title="No Ratebook agreements found." description={canWrite ? "Agreements negotiated in Lysp appear here when the client acknowledges the engagement. Create one by hand, or import a file, for an agreement that was never negotiated here." : undefined} icon={<HiOutlineDocumentText className="h-5 w-5" />} />}
        {!!agreements.data?.length && (
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex min-w-[14rem] flex-1 flex-col gap-1 text-xs font-semibold text-ink/70">
              Search client or matter
              <Input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Client, matter reference or PMS number" />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-ink/70">
              Status
              <select className={fieldClassName} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                <option value="">All statuses</option>
                {["PROPOSED", "AGREED", "ACTIVE", "SUPERSEDED", "EXPIRED", "WITHDRAWN"].map((status) => <option key={status} value={status}>{agreementStatusLabel(status)}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-ink/70">
              Sort by
              <select className={fieldClassName} value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                <option value="recent">Most recently created</option>
                <option value="client">Client and matter</option>
                <option value="start">Start date, latest first</option>
                <option value="status">Status</option>
              </select>
            </label>
            <p role="status" className="pb-2 text-xs text-ink/60">{shownAgreements.length === agreements.data.length ? `${agreements.data.length} agreements` : `${shownAgreements.length} of ${agreements.data.length} agreements`}</p>
          </div>
        )}
        {!!agreements.data?.length && shownAgreements.length === 0 && <p className="text-sm text-ink/70">No agreement matches this search and status. Clear them to see every agreement.</p>}
        {!!shownAgreements.length && (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border sm:hidden" aria-label="Ratebook agreements">
            {shownAgreements.map((agreement) => (
              <li key={agreement.agreementUid} className={agreementUid === agreement.agreementUid ? "bg-field" : undefined}>
                <div className="space-y-2 px-5 py-4">
                  <Link href={agreementHref(agreement.agreementUid)} scroll={false} className="block rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink" aria-current={agreementUid === agreement.agreementUid ? "true" : undefined}>
                    <span className="block font-semibold text-ink">{clients.find((client) => client.uid === agreement.clientProfileUid)?.name ?? agreement.externalClientNumber ?? agreement.clientProfileUid}</span>
                    <span className="block break-all text-xs text-ink/70">{matterLabel(agreement)} · v{agreement.version}</span>
                    <span className="flex flex-wrap items-center gap-2 text-xs text-ink/70">
                      <StatusBadge status={agreement.status} label={agreementStatusLabel(agreement.status)} />
                      <span>{agreement.currency}</span>
                      <span className="tabular-nums">{agreement.effectiveFrom ? `from ${fmtDate(agreement.effectiveFrom)}${agreement.effectiveTo ? ` to ${fmtDate(agreement.effectiveTo)}` : ""}` : "No start date"}</span>
                    </span>
                  </Link>
                  {agreementRateRequestLink(agreement) && <Link href={agreementRateRequestLink(agreement)!} className={linkClassName}>Open a prefilled pricing request</Link>}
                </div>
              </li>
            ))}
          </ul>
        )}
        {!!shownAgreements.length && (
          <TableCard className="hidden sm:block">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className={tableHeadRowClassName}><th scope="col" className={thClassName}>Client and matter</th><th scope="col" className={thClassName}>Status</th><th scope="col" className={thClassName}>Currency</th><th scope="col" className={thClassName}>Effective from</th><th scope="col" className={thClassName}>Effective to</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {shownAgreements.map((agreement) => (
                  <tr key={agreement.agreementUid} className={`transition-colors ${agreementUid === agreement.agreementUid ? "bg-field" : "hover:bg-field/50"}`}>
                    <td className={tdClassName}>
                      <div className="flex flex-col items-start gap-1">
                        <Link href={agreementHref(agreement.agreementUid)} scroll={false} className={linkClassName} aria-current={agreementUid === agreement.agreementUid ? "true" : undefined}>
                          {clients.find((client) => client.uid === agreement.clientProfileUid)?.name ?? agreement.externalClientNumber ?? agreement.clientProfileUid} · {matterLabel(agreement)} · v{agreement.version}
                        </Link>
                        {agreementRateRequestLink(agreement) && <Link href={agreementRateRequestLink(agreement)!} className={linkClassName}>Open a prefilled pricing request</Link>}
                      </div>
                    </td>
                    <td className={tdClassName}><StatusBadge status={agreement.status} label={agreementStatusLabel(agreement.status)} /></td>
                    <td className={`${tdClassName} text-ink/80`}>{agreement.currency}</td>
                    <td className={`${tdClassName} tabular-nums text-ink/80`}>{agreement.effectiveFrom ? fmtDate(agreement.effectiveFrom) : "—"}</td>
                    <td className={`${tdClassName} whitespace-nowrap tabular-nums text-ink/80`}>{agreement.effectiveTo ? fmtDate(agreement.effectiveTo) : agreement.effectiveFrom ? "Open-ended" : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableCard>
        )}
      </section>
      {canWrite && canReadNegotiation && <AwaitingImportPanel clients={clients} onImported={openAgreement} refreshKey={listVersion} />}
      <AgreedNotLivePanel refreshKey={listVersion} />
      {/* The shared Drawer gives the agreement Escape-to-close, a focus trap and focus return, like every other drawer. */}
      <Drawer isOpen={!!agreementUid} onClose={closeAgreement} title="Ratebook agreement" size="3xl">
        {agreementUid && <AgreementDetails key={agreementUid} uid={agreementUid} clients={clients} onUpdated={refreshLists} onOpen={openAgreement} />}
      </Drawer>
    </div>
  );
}

function AgreementDetails({ uid, clients, onUpdated, onOpen }: {
  uid: string;
  clients: ReturnType<typeof useBillingClients>;
  onUpdated: () => void;
  onOpen: (agreement: RatebookAgreement) => void;
}) {
  const { user } = useAuth();
  const canWrite = usePermission(PERMISSIONS.RATEBOOK_WRITE);
  const canActivate = usePermission(PERMISSIONS.RATEBOOK_ACTIVATE);
  const canReadPreflight = usePermission(PERMISSIONS.PREFLIGHT_READ);
  const load = useCallback((signal: AbortSignal) => getAgreement(uid, signal), [uid]);
  const loadHistory = useCallback((signal: AbortSignal) => getAgreementHistory(uid, signal), [uid]);
  const detail = useBillingQuery(load);
  const history = useBillingQuery(loadHistory);
  const grades = useBillingQuery(listRatebookGrades);
  const labels = gradeLabelMap(grades.data);
  const action = useBillingAction();
  // Activation reports its own errors inside its form, at the bottom of the drawer; the shared
  // error sits at the top, out of view, so a rejected activation looked like nothing happened.
  const activation = useBillingAction();
  const [editing, setEditing] = useState(false);
  const [returnedToDraft, setReturnedToDraft] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [timekeeperNotice, setTimekeeperNotice] = useState<string>();

  function onTimekeepersChanged(message: string) {
    setTimekeeperNotice(message);
    detail.reload();
    onUpdated();
  }

  function onSaved() {
    setTimekeeperNotice(undefined);
    setEditing(false);
    detail.reload();
    history.reload();
    onUpdated();
  }

  const agreement = detail.data;
  if (!agreement) return <section><QueryFeedback {...detail} /></section>;
  const agreedByCurrentUser = !!user && agreement.agreedBy === user.id;
  const canEdit = agreement.status === "PROPOSED" && canWrite;
  const draftedByCurrentUser = !!user && agreement.createdBy === user.id;
  const canConfirm = canActivate && agreement.status === "AGREED" && !agreedByCurrentUser && !draftedByCurrentUser;
  const clientName = clients.find((client) => client.uid === agreement.clientProfileUid)?.name;

  function handleReturnToDraft() {
    void action.run(async () => {
      try {
        await returnToDraft(uid);
      } catch (error) {
        if (isAxiosError(error)) {
          const status = error.response?.status;
          if (status === 401 || status === 403) throw new Error("You are not authorised to return this agreement to draft. Check your access and sign in again if needed.");
          if (status === 404) throw new Error("This agreement could not be found. It may no longer be available to your firm.");
          if (status === 409) {
            detail.reload();
            onUpdated();
            throw new Error("This agreement is no longer agreed and cannot be returned to draft. Its current status is being refreshed.");
          }
        }
        throw error;
      }
      setReturnedToDraft(true);
      onSaved();
    });
  }

  function submitWithdrawal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void action.run(async () => {
      await withdraw(uid, fieldText(data, "reason"));
      setWithdrawing(false);
      onSaved();
    });
  }

  function submitActivation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void activation.run(async () => {
      await activate(uid, fieldText(data, "reason"), data.get("clientHasNoGuidelines") === "on");
      onSaved();
    });
  }

  return (
    <section aria-label="Ratebook agreement detail" className="space-y-5">
      <QueryFeedback {...detail} />
      <ActionError message={action.error} />
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <p className={eyebrowClassName}>Ratebook agreement</p>
          <div className="mt-1 flex flex-wrap items-center gap-3"><h2 className="text-xl font-bold tracking-tight text-ink">Agreement v{agreement.version}</h2><StatusBadge status={agreement.status} label={agreementStatusLabel(agreement.status)} size="md" /></div>
        </div>
        <div className="flex flex-wrap gap-2">
          <RateCardExportButtons agreementUid={uid} version={agreement.version} clientProfileUid={agreement.clientProfileUid} />
          {canEdit && <>
            <Button variant="secondary" disabled={detail.loading || action.busy} onClick={() => setEditing(!editing)} aria-expanded={editing}>{editing ? "Close draft editor" : "Edit proposed agreement"}</Button>
            {!editing && <Button disabled={detail.loading || action.busy} onClick={() => void action.run(async () => { await agree(uid); onSaved(); })}>Mark agreed</Button>}
          </>}
          {canWrite && agreement.status === "AGREED" && <Button variant="secondary" disabled={detail.loading || action.busy} onClick={handleReturnToDraft}>Return to draft</Button>}
          {canWrite && agreement.status === "ACTIVE" && !agreement.supersededFrom && <Button variant="secondary" disabled={detail.loading || action.busy} onClick={() => void action.run(async () => onOpen(await amend(uid)))}>Create amendment</Button>}
          {canWrite && (agreement.status === "PROPOSED" || agreement.status === "AGREED") && !editing && <Button variant="secondary" disabled={detail.loading || action.busy} onClick={() => setWithdrawing(!withdrawing)} aria-expanded={withdrawing}>{withdrawing ? "Keep agreement" : "Withdraw"}</Button>}
        </div>
      </div>
      {agreementRateRequestLink(agreement) && (
        <p role="status" className={helpClassName}>
          This client&apos;s rates are handled by Pricing. <Link href={agreementRateRequestLink(agreement)!} className={linkClassName}>Open a prefilled pricing request</Link>.
        </p>
      )}
      {withdrawing && (agreement.status === "PROPOSED" || agreement.status === "AGREED") && (
        <form onSubmit={submitWithdrawal} className={`${insetClassName} space-y-4`}>
          <h3 className="text-sm font-bold text-ink">Withdraw this agreement</h3>
          <p className={helpClassName}>A withdrawn agreement is kept for the record but is never enforced or shown to the client. This cannot be undone.</p>
          <fieldset disabled={action.busy || detail.loading} className="space-y-4">
            <Field label="Reason"><Textarea name="reason" rows={2} minLength={3} maxLength={2000} required /></Field>
            <Button type="submit" variant="danger" loading={action.busy}>Withdraw agreement</Button>
          </fieldset>
        </form>
      )}
      {agreement.status === "PROPOSED" && (!!agreement.missingForAgreement?.length || !agreement.externalClientNumber) && (
        <p role="status" className={helpClassName}>
          {agreement.missingForAgreement?.length ? <>Before this can be agreed: {agreement.missingForAgreement.join(", ")}.</> : null}
          {!agreement.externalClientNumber && !agreement.missingForAgreement?.some((item) => item.startsWith("client PMS number")) && `${agreement.missingForAgreement?.length ? " Also, the" : "Before this can be agreed, the"} client's PMS number must be on record (Clients & coverage).`}
        </p>
      )}
      {agreement.status === "ACTIVE" && agreement.ratesStale && agreement.ratesLoadedAt && (
        <p role="status" className="text-sm font-semibold text-ink">Rates were last confirmed loaded on {formatDate(agreement.ratesLoadedAt)}, more than 45 days ago. Confirm they are still current in the billing system.</p>
      )}
      {agreement.status === "EXPIRED" && <p className={helpClassName}>Expired{agreement.expiredAt ? ` on ${formatDate(agreement.expiredAt)}` : ""}. It still governs work dated before {fmtDate(agreement.effectiveTo)}.</p>}
      {agreement.status === "WITHDRAWN" && <p className={helpClassName}>Withdrawn{agreement.withdrawnBy ? <> by <PersonName uid={agreement.withdrawnBy} /></> : ""}{agreement.withdrawnAt ? ` on ${formatDate(agreement.withdrawnAt)}` : ""}{agreement.withdrawalReason ? `. Reason: ${agreement.withdrawalReason}` : ""}</p>}
      {canWrite && agreement.status === "AGREED" && <p className={helpClassName}>Return to draft to correct this agreement. It must be agreed again before activation.</p>}
      {returnedToDraft && agreement.status === "PROPOSED" && <p role="status" className="text-sm text-ink/65">Agreement returned to draft. Update the terms as needed, then mark it agreed again before activation.</p>}
      <dl className={`${gridClassName} lg:grid-cols-4`}>
        <Detail label="Client">{clientName ?? <Uid>{agreement.clientProfileUid}</Uid>}{agreement.externalClientNumber ? ` · ${agreement.externalClientNumber}` : ""}{clientName && <Uid className="block">{agreement.clientProfileUid}</Uid>}{agreement.externalClientNumber && <span className="mt-1 block text-xs font-normal text-ink/60">Client number as read from the client record when this version was saved. It is not entered here; correct it on the client record.</span>}{agreement.externalClientNumber && <ClientNumberDrift clientProfileUid={agreement.clientProfileUid} savedNumber={agreement.externalClientNumber} status={agreement.status} />}</Detail>
        {agreement.matterTitle && <Detail label="Matter">{agreement.matterTitle}</Detail>}
        <Detail label="Matter reference">
          {agreement.matterReference ?? "Pending"}
          {agreement.matterReference && agreement.matterReference === agreement.negotiationUid && (
            <span className={`block ${helpClassName}`}>{agreement.status === "PROPOSED" ? "The negotiation ID, used because the pricing request has no matter number. Replace it with the firm's matter number while the agreement is a draft." : agreement.status === "AGREED" ? "The negotiation ID, used because the pricing request has no matter number. Return the agreement to draft to replace it with the firm's matter number." : "The negotiation ID, used because the pricing request had no matter number."}</span>
          )}
        </Detail>
        <Detail label="Currency and effective period">{agreement.currency} · {agreement.effectiveFrom ? fmtDate(agreement.effectiveFrom) : "Start date pending"}{agreement.effectiveTo ? ` to ${fmtDate(agreement.effectiveTo)}` : ""}{agreement.supersededFrom ? ` · superseded from ${fmtDate(agreement.supersededFrom)}` : ""}</Detail>
        <Detail label="Source">{agreement.negotiationUid ? <Link href={`/negotiations/${encodeURIComponent(agreement.negotiationUid)}/engagement-pack`} className={linkClassName}>Engagement pack</Link> : SOURCE_LABELS[agreement.source] ?? humanLabel(agreement.source)}</Detail>
        <Detail label="Rate type">{agreement.rateType ? RATE_TYPE_LABELS[agreement.rateType] : "Not chosen"}</Detail>
        {agreement.agreedBy && (agreement.agreedVia === "CLIENT_ACKNOWLEDGEMENT"
          ? <>
            <Detail label="Agreed by">Client acknowledgement{agreement.agreedAt ? ` · ${formatDateTime(agreement.agreedAt)}` : ""}</Detail>
            <Detail label="Imported by">{agreement.createdBy ? <PersonName uid={agreement.createdBy} /> : <PersonName uid={agreement.agreedBy} />}{agreement.createdAt ? ` · ${formatDateTime(agreement.createdAt)}` : ""}</Detail>
          </>
          : <Detail label="Agreed by"><PersonName uid={agreement.agreedBy} />{agreement.agreedAt ? ` · ${formatDateTime(agreement.agreedAt)}` : ""}</Detail>)}
        {agreement.activatedBy && <Detail label="Rates confirmed by"><PersonName uid={agreement.activatedBy} />{agreement.activatedAt ? ` · ${formatDateTime(agreement.activatedAt)}` : ""}</Detail>}
        {agreement.publishedGuidelineAtActivation === false && <Detail label="Activated without a published guideline">{agreement.activationReason}</Detail>}
      </dl>
      <ClientCoverageStrip clientProfileUid={agreement.clientProfileUid} />
      <section aria-label="Ratebook agreement terms" className="min-w-0 space-y-4 border-t border-border pt-5">
        <CommercialTermsSection
          clientProfileUid={agreement.clientProfileUid}
          asOf={agreement.effectiveFrom ?? undefined}
          canWrite={canWrite}
          heading="Terms"
          description="Commercial terms for this client by source and audience, read at the agreement start date. Published guideline terms show their clause and quote and are read-only; manual terms show their audience flags and document reference."
        />
      </section>
      {(canReadPreflight || agreement.previousAgreementUid) && <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {canReadPreflight && <Link href={{ pathname: "/commercial-billing", query: { view: "preflight", agreement: uid } }} className={linkClassName}>View related invoice checks</Link>}
        {agreement.previousAgreementUid && <Link href={agreementHref(agreement.previousAgreementUid)} scroll={false} className={linkClassName}>Open previous agreement version</Link>}
      </div>}
      {agreement.ratesHidden ? (
        <p role="note" className={`${insetClassName} text-sm text-ink/70`}>Rates are not shown in your view of this client. Ask the pricing team for rate detail.</p>
      ) : canEdit && editing ? <div className={insetClassName}><AgreementForm agreement={agreement} clients={clients} onSaved={onSaved} gradeLabels={labels} /></div> : (
        <div className={`${insetClassName} ${gridClassName} text-sm`}>
          <RateList title="Grade rates" rates={agreement.gradeRates} labels={labels} currency={agreement.currency} />
          <RateList title="Named rates" rates={agreement.timekeeperRates} currency={agreement.currency} />
          <div><h3 className={labelClassName}>Approved timekeepers</h3><p className="mt-1.5 font-semibold">{agreement.approvedTimekeeperIds.join(", ") || "None recorded"}</p>{agreement.approvedTimekeeperCount > 0 && <p className={`mt-1 ${helpClassName}`}>Superseded by dated approvals below.</p>}</div>
          {!!Object.keys(agreement.gradeRateCandidates).length && <div>
            <h3 className={labelClassName}>Imported grade candidates</h3>
            <ul className="mt-1.5 space-y-1">{bySeniority(Object.entries(agreement.gradeRateCandidates), labels).map(([grade, values]) => <li key={grade}>{gradeLabel(grade, labels)} · {values.map((value) => formatRate(value, agreement.currency)).join(", ")}</li>)}</ul>
          </div>}
        </div>
      )}
      {timekeeperNotice && <p role="status" className="text-sm text-ink/65">{timekeeperNotice}</p>}
      <ApprovedTimekeepersSection agreement={agreement} canWrite={canWrite} onChanged={onTimekeepersChanged} />
      {!agreement.ratesHidden && <>
        <RateTermsSection agreement={agreement} canWrite={canWrite} onChanged={(message) => { onTimekeepersChanged(message); history.reload(); }} />
        <RateResolutionTool key={agreement.agreementUid} agreement={agreement} />
      </>}
      {agreement.status === "AGREED" && (agreedByCurrentUser || draftedByCurrentUser) && <p className={helpClassName}>Another authorised user must confirm the rates are loaded.</p>}
      {canConfirm && (
        <form onSubmit={submitActivation} className={`${insetClassName} space-y-4`}>
          <h3 className="text-sm font-bold text-ink">Confirm rates loaded</h3>
          <ActionError message={activation.error} />
          <fieldset disabled={activation.busy || action.busy || detail.loading} className="space-y-4">
            <label className="flex cursor-pointer items-start gap-3 text-sm font-semibold"><input type="checkbox" className={`mt-0.5 ${checkboxClassName}`} required />I confirm that these rates are loaded in the firm’s billing system.</label>
            <Field
              label="Reason for activating without a published guideline"
              hint={`Required when no published billing guideline for this client covers the start date, unless the client has none${agreement.effectiveFrom ? ` (${fmtDate(agreement.effectiveFrom)})` : ""}. Leave it blank when one is published.`}
            >
              <Textarea name="reason" rows={2} maxLength={2000} />
            </Field>
            <label className="flex cursor-pointer items-start gap-3 text-sm"><input type="checkbox" name="clientHasNoGuidelines" className={`mt-0.5 ${checkboxClassName}`} /><span><span className="font-semibold text-ink">This client has no billing guidelines</span><span className="block text-ink/60">Records it on the client’s terms, so later activations and Preflight do not ask again. No reason needed.</span></span></label>
            <Button type="submit" loading={activation.busy}>Activate agreement</Button>
          </fieldset>
        </form>
      )}
      <section aria-label="Ratebook agreement history" className="space-y-4 border-t border-border pt-5">
        <h3 className="text-sm font-bold text-ink">Agreement history</h3>
        <QueryFeedback {...history} />
        {!!history.data?.length && <Timeline>
          {history.data.map((event) => (
            <TimelineItem
              key={event.eventUid}
              title={<>{HISTORY_ACTION_LABELS[event.action] ?? humanLabel(event.action)}{event.previousStatus && event.previousStatus !== event.newStatus ? ` · ${agreementStatusLabel(event.previousStatus)} → ${agreementStatusLabel(event.newStatus)}` : ` · ${agreementStatusLabel(event.newStatus)}`}</>}
              meta={<>{formatDateTime(event.occurredAt)} · {event.action === "ACTIVATED" ? "by " : event.action === "IMPORTED_FROM_ENGAGEMENT" ? "recorded by " : ""}<PersonName uid={event.actorUid} /></>}
            >
              {event.sourceReference && (event.action === "SUPERSEDED" && /^[0-9a-f-]{36}$/i.test(event.sourceReference)
                ? <p className="text-ink/65"><Link className={linkClassName} scroll={false} href={agreementHref(event.sourceReference)}>Open the amendment that replaced this version</Link></p>
                : <p className="wrap-anywhere text-ink/65">Source reference: {event.sourceReference}</p>)}
              {event.decisionNote && <p>Reason: {event.decisionNote}</p>}
              {event.termsSnapshot && <details className="pt-1">
                <summary className={`w-fit cursor-pointer rounded-md text-xs font-bold text-ink/70 hover:text-ink ${focusRingClassName}`}>Terms at this decision · {event.termsSnapshot.currency}</summary>
                <div className="mt-2 space-y-1.5 text-xs text-ink/75">
                  <p>{event.termsSnapshot.externalClientNumber || "No external client number"} · {event.termsSnapshot.matterReference || "No matter reference"} · {event.termsSnapshot.effectiveFrom ? fmtDate(event.termsSnapshot.effectiveFrom) : "No start date"}{event.termsSnapshot.effectiveTo ? ` to ${fmtDate(event.termsSnapshot.effectiveTo)}` : " onward"}</p>
                  {!!Object.keys(event.termsSnapshot.gradeRates ?? {}).length && <p>Grade rates: {bySeniority(Object.entries(event.termsSnapshot.gradeRates), labels).map(([key, rate]) => `${gradeLabel(key, labels)} ${formatRate(rate)}`).join(" · ")}</p>}
                  {!!Object.keys(event.termsSnapshot.timekeeperRates ?? {}).length && <p>Named rates: {Object.entries(event.termsSnapshot.timekeeperRates).map(([key, rate]) => `${key} ${formatRate(rate)}`).join(" · ")}</p>}
                  <p>Approved timekeepers: {event.termsSnapshot.approvedTimekeeperIds?.join(", ") || "None"}</p>
                  {!!event.termsSnapshot.rateTerms?.length && <p className="wrap-anywhere">Overrides and discounts: {event.termsSnapshot.rateTerms.map((term) => `${term.subjectType === "ALL" ? "All grades" : term.subject} ${term.termType === "OVERRIDE" ? term.rate : `${term.discountPercent}% off standard`} from ${fmtDate(term.effectiveFrom)}`).join(" · ")}</p>}
                </div>
              </details>}
            </TimelineItem>
          ))}
        </Timeline>}
        {!history.loading && !history.error && !history.data?.length && <p className="text-sm text-ink/60">No lifecycle events found.</p>}
      </section>
    </section>
  );
}

/** The agreement lifecycle as the firm says it: proposed -> agreed -> live (ACTIVE is the stored name for live). */
export function agreementStatusLabel(status: string | null | undefined) {
  if (!status) return "Not reported";
  return status === "ACTIVE" ? "Live" : humanLabel(status);
}

/** How an agreement names its matter in a list: the matter's name when known, else its reference. */
export function matterLabel(agreement: { matterTitle?: string | null; matterReference: string | null }) {
  return agreement.matterTitle?.trim() || agreement.matterReference || "Matter pending";
}

/** An hourly rate as a rate card prints it: grouped, always two decimals ("1,062.50"), with the currency when known. */
export function formatRate(amount: number | string | null | undefined, currency?: string | null) {
  const value = Number(amount);
  if (amount == null || amount === "" || Number.isNaN(value)) return "—";
  const figure = value.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return currency ? `${currency} ${figure}` : figure;
}

function RateList({ title, rates, labels, currency }: { title: string; rates: Record<string, number>; labels?: GradeLabels; currency?: string | null }) {
  const entries = labels ? bySeniority(Object.entries(rates), labels) : Object.entries(rates);
  return <div><h3 className={labelClassName}>{title}</h3>{entries.length === 0 ? <p className="mt-1.5 text-ink/60">None recorded</p> : <ul className="mt-1.5 space-y-1">{entries.map(([id, amount]) => <li key={id} className="font-semibold tabular-nums">{labels ? <>{gradeLabel(id, labels)} <span className="font-mono text-xs font-normal text-ink/55">{id}</span></> : id} · {formatRate(amount, currency)}</li>)}</ul>}</div>;
}
