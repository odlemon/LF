"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { HiChevronRight } from "react-icons/hi";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { getBatch, listBatches } from "@/lib/api/modules/preflight.api";
import { saveBatchResultsCsv } from "./preflight-download";
import {
  ActionError, Button, EmptyNote, IncompleteCoverageChip, Pager, PanelHeader, QueryFeedback, StatusBadge, TableCard, Uid,
  focusRingClassName, humanLabel, labelClassName, money, panelClassName, tableHeadRowClassName, tdClassName, thClassName,
  useBillingAction, useBillingClients, useLazyBillingQuery,
} from "./billing-ui";
import type { Batch, BatchDetail, BatchItem } from "./preflight.types";
import { formatDate } from "@/lib/utils/format";

type Clients = ReturnType<typeof useBillingClients>;
type ItemFilter = "ALL" | "HOLD" | "REVIEW" | "READY" | "INCOMPLETE";

const RECENT_PAGE_SIZE = 10;

function batchTitle(batch: Batch) {
  return batch.label?.trim() || `Batch of ${batch.fileCount} ${batch.fileCount === 1 ? "file" : "files"}`;
}

/** Results of one batch: totals, the files that were not checked, and one row per checked invoice. */
export function BatchBoard({ uid, initial, refreshKey, clients, onOpenCheck, onClose }: {
  uid: string;
  /** The create response, shown without refetching the batch that was just made. */
  initial?: BatchDetail;
  /** Bump to refetch (item state is read live, so partner rulings and new revisions show up). */
  refreshKey: number;
  clients: Clients;
  onOpenCheck: (checkUid: string) => void;
  onClose: () => void;
}) {
  const seed = useRef(initial);
  const fetcher = useCallback((signal: AbortSignal) => {
    const seeded = seed.current;
    if (seeded?.batch.uid === uid) {
      seed.current = undefined;
      return Promise.resolve(seeded);
    }
    return getBatch(uid, signal);
  }, [uid]);
  const query = useLazyBillingQuery(true, fetcher, refreshKey);
  const download = useBillingAction();
  const [filter, setFilter] = useState<ItemFilter>("ALL");
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [uid]);

  const detail = query.data;

  const closeButton = <Button variant="secondary" onClick={onClose}>Close</Button>;
  if (!detail) {
    return (
      <section ref={sectionRef} aria-label="Batch results" className={`${panelClassName} scroll-mt-6 space-y-4`}>
        <PanelHeader title="Batch results" actions={closeButton} />
        <QueryFeedback {...query} />
      </section>
    );
  }

  const { batch, items, totals } = detail;
  const notChecked = items.filter((item) => item.status === "NOT_CHECKED");
  const checked = items.filter((item) => item.status !== "NOT_CHECKED");
  const matches = (item: BatchItem) => filter === "ALL"
    || (filter === "INCOMPLETE" ? !item.fullyChecked : item.effectiveVerdict === filter);
  const visible = checked.filter(matches);
  const filters: { value: ItemFilter; label: string; count: number }[] = [
    { value: "ALL", label: "All", count: checked.length },
    { value: "HOLD", label: "Hold", count: checked.filter((item) => item.effectiveVerdict === "HOLD").length },
    { value: "REVIEW", label: "Review", count: checked.filter((item) => item.effectiveVerdict === "REVIEW").length },
    { value: "READY", label: "Ready", count: checked.filter((item) => item.effectiveVerdict === "READY").length },
    { value: "INCOMPLETE", label: "Incomplete coverage", count: checked.filter((item) => !item.fullyChecked).length },
  ];
  const stats: [string, number][] = [
    ["Hold", totals.hold], ["Review", totals.review], ["Ready", totals.ready],
    ["Not checked", totals.notChecked], ["Awaiting partner", totals.awaitingReview], ["Incomplete coverage", totals.incompleteCoverageCount],
  ];
  const reasonLabel = (item: BatchItem) => totals.notCheckedByReason.find((reason) => reason.reasonCode === item.reasonCode)?.label
    ?? (item.reasonCode ? humanLabel(item.reasonCode) : "Not checked");
  const interrupted = items.length < batch.fileCount;

  return (
    <section ref={sectionRef} aria-label="Batch results" className={`${panelClassName} scroll-mt-6 space-y-4`}>
      <PanelHeader
        eyebrow="Batch check"
        title={batchTitle(batch)}
        description={<>Created {formatDate(batch.createdAt)}{batch.createdByName ? ` by ${batch.createdByName}` : ""} · {batch.fileCount} {batch.fileCount === 1 ? "file" : "files"}. Verdicts are the current state of each check.</>}
        actions={<>
          <Button variant="secondary" disabled={download.busy} onClick={() => void download.run(() => saveBatchResultsCsv(batch.uid))}>Download results (CSV)</Button>
          {closeButton}
        </>}
      />
      <QueryFeedback {...query} />
      <ActionError message={download.error} />

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {stats.map(([label, count]) => (
          <div key={label} className="rounded-2xl border border-border bg-field/40 px-4 py-3">
            <dt className={labelClassName}>{label}</dt>
            <dd className="mt-1 text-xl font-bold tabular-nums text-ink">{count.toLocaleString()}</dd>
          </div>
        ))}
      </dl>

      {totals.exposureByCurrency.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className={labelClassName}>Potential exposure</span>
          <ul aria-label="Potential exposure by currency" className="flex flex-wrap gap-2">
            {totals.exposureByCurrency.map((entry) => (
              <li key={entry.currency} className="inline-flex h-7 shrink-0 items-center whitespace-nowrap rounded-full border border-border bg-field/40 px-3 text-xs font-semibold tabular-nums text-ink">
                {money(entry.exposure, entry.currency)} <span className="font-normal text-ink/60">· {entry.currency} · {entry.invoices} {entry.invoices === 1 ? "invoice" : "invoices"}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {interrupted && <Alert variant="warning" message={`This batch was interrupted: ${items.length} of ${batch.fileCount} files were processed.`} />}

      {totals.notChecked > 0 && (
        <div className="space-y-3">
          <Alert variant="warning" message={totals.notChecked === 1 ? "1 file was not checked" : `${totals.notChecked} files were not checked`} />
          <TableCard className="border-dashed">
            <table aria-label="Files not checked" className="w-full min-w-[560px] border-collapse text-left text-sm">
              <thead>
                <tr className={tableHeadRowClassName}><th scope="col" className={thClassName}>File</th><th scope="col" className={thClassName}>Reason</th><th scope="col" className={thClassName}>Detail</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {notChecked.map((item) => (
                  <tr key={item.uid}>
                    <td className={`${tdClassName} break-all font-semibold text-ink`}>{item.fileName}{item.invoiceReference && <span className="mt-0.5 block text-xs font-normal text-ink/60">{item.invoiceReference}</span>}</td>
                    <td className={`${tdClassName} text-ink/80`}>{reasonLabel(item)}</td>
                    <td className={`${tdClassName} text-ink/70`}>{item.reasonMessage ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableCard>
        </div>
      )}

      {checked.length > 0 && <>
        <div role="group" aria-label="Filter batch invoices" className="flex flex-wrap gap-2">
          {filters.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={filter === option.value}
              onClick={() => setFilter(option.value)}
              className={`inline-flex h-7 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-full border px-3 text-xs font-bold transition-colors ${focusRingClassName} ${filter === option.value ? "border-ink bg-ink text-on-primary" : "border-border bg-field text-ink/70 hover:bg-hover hover:text-ink"}`}
            >
              {option.label} <span className="ml-1 tabular-nums opacity-70">{option.count}</span>
            </button>
          ))}
        </div>

        {visible.length === 0 ? <EmptyNote>No invoices in this batch match the filter.</EmptyNote> : (
          <TableCard>
            <table aria-label="Batch invoices" className="w-full min-w-[860px] border-collapse text-left text-sm">
              <thead>
                <tr className={tableHeadRowClassName}>
                  <th scope="col" className={thClassName}>File</th>
                  <th scope="col" className={thClassName}>Invoice</th>
                  <th scope="col" className={thClassName}>Client</th>
                  <th scope="col" className={thClassName}>Verdict</th>
                  <th scope="col" className={`${thClassName} text-right`}>Findings</th>
                  <th scope="col" className={`${thClassName} text-right`}>Potential exposure</th>
                  <th scope="col" className={thClassName}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visible.map((item) => {
                  const superseded = item.latest === false;
                  const openUid = superseded ? item.latestCheckUid ?? item.checkUid : item.checkUid;
                  const clientName = item.clientName ?? clients.find((client) => client.uid === item.clientProfileUid)?.name;
                  return (
                    <tr key={item.uid} className="transition-colors hover:bg-field/50">
                      <td className={`${tdClassName} max-w-[220px] break-all text-ink/80`}>{item.fileName}</td>
                      <td className={tdClassName}>
                        <span className="font-semibold text-ink">{item.invoiceReference ?? "—"}{item.revision != null ? ` · rev ${item.revision}` : ""}</span>
                        {(item.status === "UNCHANGED" || superseded) && <div className="mt-1 flex flex-wrap gap-1.5">
                          {item.status === "UNCHANGED" && <span title="The same file was already checked; no new check was made."><Badge>Unchanged</Badge></span>}
                          {superseded && <span title="A newer revision of this invoice exists."><Badge>Superseded</Badge></span>}
                        </div>}
                      </td>
                      <td className={`${tdClassName} text-ink/80`}>{clientName ?? (item.clientProfileUid ? <Uid>{item.clientProfileUid}</Uid> : "—")}</td>
                      <td className={tdClassName}>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.effectiveVerdict && <StatusBadge status={item.effectiveVerdict} />}
                          {item.awaitingReview && <Badge>Awaiting partner</Badge>}
                          {!item.fullyChecked && <IncompleteCoverageChip gaps={item.coverageGaps} />}
                        </div>
                        {item.automatedVerdict && item.automatedVerdict !== item.effectiveVerdict && <span className="mt-1 block text-xs text-ink/50">Automated: {humanLabel(item.automatedVerdict)}</span>}
                      </td>
                      <td className={`${tdClassName} text-right tabular-nums text-ink/80`}>{item.findingCount ?? "—"}</td>
                      <td className={`${tdClassName} text-right font-semibold tabular-nums`}>{item.exposure != null && item.currency ? money(item.exposure, item.currency) : "—"}</td>
                      <td className={`${tdClassName} text-right`}>{openUid && <Button variant="secondary" onClick={() => onOpenCheck(openUid)}>Open</Button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableCard>
        )}
      </>}
    </section>
  );
}

/** Collapsible list of the firm's batches, newest first; loaded when first expanded. */
export function RecentBatches({ refreshKey, activeUid, onOpen }: {
  /** Bump to refetch (e.g. after a new batch was checked). */
  refreshKey: number;
  activeUid?: string;
  onOpen: (uid: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  const [offset, setOffset] = useState(0);
  const fetcher = useCallback((signal: AbortSignal) => listBatches({ limit: RECENT_PAGE_SIZE, offset }, signal), [offset]);
  const query = useLazyBillingQuery(opened, fetcher, refreshKey);
  const id = useId();
  const page = query.data;

  return (
    <section aria-label="Recent batches" className="border-t border-border pt-4">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => { setOpen(!open); if (!open) setOpened(true); }}
          className={`flex cursor-pointer items-center gap-2.5 rounded-lg py-1 pr-2 text-left text-sm font-bold text-ink hover:text-ink/70 ${focusRingClassName}`}
        >
          <HiChevronRight aria-hidden="true" className={`h-4 w-4 shrink-0 text-ink/50 transition-transform duration-200 ${open ? "rotate-90" : ""}`} />
          Recent batches
        </button>
      </h3>
      <div id={id} hidden={!open} className="mt-3 space-y-3">
        {opened && <QueryFeedback {...query} />}
        {page && page.items.length === 0 && <EmptyNote>No batches have been checked yet.</EmptyNote>}
        {page && page.items.length > 0 && (
          <ul className="divide-y divide-border rounded-2xl border border-border">
            {page.items.map(({ batch, checked, unchanged, notChecked }) => (
              <li key={batch.uid} className={`flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${activeUid === batch.uid ? "bg-field" : ""}`}>
                <div className="min-w-0 text-sm">
                  <p className="wrap-anywhere font-bold text-ink">{batchTitle(batch)}</p>
                  <p className="mt-0.5 text-xs tabular-nums text-ink/60">
                    {formatDate(batch.createdAt)}{batch.createdByName ? ` · ${batch.createdByName}` : ""} · {batch.fileCount} {batch.fileCount === 1 ? "file" : "files"} · {checked} checked · {unchanged} unchanged · {notChecked} not checked
                  </p>
                </div>
                <Button variant="secondary" className="shrink-0 self-start sm:self-center" aria-label={`Open batch ${batchTitle(batch)}`} onClick={() => onOpen(batch.uid)}>Open</Button>
              </li>
            ))}
          </ul>
        )}
        {page && (offset > 0 || offset + RECENT_PAGE_SIZE < page.total) && (
          <Pager
            summary={<>Showing {offset + 1}–{Math.min(offset + RECENT_PAGE_SIZE, page.total)} of {page.total}</>}
            previousLabel="Newer batches"
            nextLabel="Older batches"
            previousDisabled={query.loading || offset === 0}
            nextDisabled={query.loading || offset + RECENT_PAGE_SIZE >= page.total}
            onPrevious={() => setOffset(Math.max(0, offset - RECENT_PAGE_SIZE))}
            onNext={() => setOffset(offset + RECENT_PAGE_SIZE)}
          />
        )}
      </div>
    </section>
  );
}
