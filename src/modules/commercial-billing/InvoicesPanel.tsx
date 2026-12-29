"use client";

import { outstandingDisplay } from "./invoiceOutstanding";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { HiOutlineDocumentText } from "react-icons/hi";
import { Badge } from "@/components/ui/Badge";
import { Drawer } from "@/components/ui/Drawer";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { usePermission } from "@/hooks/usePermission";
import { PERMISSIONS } from "@/lib/utils/permissions";
import { ClioBillCheck } from "./ClioBillCheck";
import { listInvoices } from "@/lib/api/modules/preflight.api";
import { formatDate } from "@/lib/utils/format";
import {
  Detail, EmptyNote, Pager, PanelHeader, QueryFeedback, SelectField, StatusBadge, TableCard, gridClassName, helpClassName,
  labelClassName, linkClassName, money, numericTdClassName, panelClassName, tableHeadRowClassName, tdClassName, thClassName,
  useBillingQuery,
} from "./billing-ui";
import type { InvoiceListItem, InvoiceListSource } from "./preflight.types";

const PAGE_SIZE = 25;

const SOURCE_OPTIONS: { value: InvoiceListSource; label: string }[] = [
  { value: "ALL", label: "All invoices" },
  { value: "PREFLIGHT", label: "Checked in Lysp" },
  { value: "CLIO", label: "Clio billing history" },
];

/** A status is offered for one source only; ALL statuses is always available. */
const STATUS_OPTIONS: { value: string; label: string; source?: "PREFLIGHT" | "CLIO" }[] = [
  { value: "ALL", label: "All statuses" },
  { value: "HOLD", label: "Hold", source: "PREFLIGHT" },
  { value: "REVIEW", label: "Review", source: "PREFLIGHT" },
  { value: "READY", label: "Ready", source: "PREFLIGHT" },
  { value: "PAID", label: "Paid", source: "CLIO" },
  { value: "PART_PAID", label: "Part paid", source: "CLIO" },
  { value: "PARTIAL", label: "Partial", source: "CLIO" },
  { value: "OUTSTANDING", label: "Outstanding", source: "CLIO" },
];

function statusOptionsFor(source: InvoiceListSource) {
  return STATUS_OPTIONS.filter((option) => !option.source || source === "ALL" || option.source === source);
}

/** Dates arrive as YYYY-MM-DD; formatDate reads them as local dates, so the day never shifts. */
function dateText(value: string | null) {
  return formatDate(value);
}

/** Money with the row's own currency. A missing amount or currency is an em dash, never zero. */
/** The Outstanding cell: the amount owed, or "Credit £800.00" when more was received than invoiced. */
function outstandingText(item: InvoiceListItem, withLabel: boolean) {
  const shown = outstandingDisplay(item.outstandingAmount, item.creditAmount);
  const amount = amountText(shown.amount, item.currency);
  return shown.label === "Credit" || withLabel ? `${shown.label} ${amount}` : amount;
}

function amountText(amount: string | null, currency: string | null) {
  if (amount == null || currency == null || currency === "") return "—";
  const value = Number(amount);
  if (!Number.isFinite(value)) return "—";
  try {
    return money(value, currency);
  } catch {
    return `${amount} ${currency}`;
  }
}

export function InvoicesPanel() {
  const [source, setSource] = useState<InvoiceListSource>("ALL");
  const [status, setStatus] = useState("ALL");
  const [searchDraft, setSearchDraft] = useState("");
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<InvoiceListItem>();
  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(searchTimer.current), []);

  const load = useCallback((signal: AbortSignal) => listInvoices({
    source,
    q: query || undefined,
    status: status === "ALL" ? undefined : status,
    limit: PAGE_SIZE,
    offset,
  }, signal), [source, query, status, offset]);
  const invoices = useBillingQuery(load);

  function onSearchChange(value: string) {
    setSearchDraft(value);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      setQuery(value.trim());
      setOffset(0);
    }, 300);
  }

  function onSourceChange(value: string) {
    const next = value as InvoiceListSource;
    setSource(next);
    setOffset(0);
    if (!statusOptionsFor(next).some((option) => option.value === status)) setStatus("ALL");
  }

  function onStatusChange(value: string) {
    setStatus(value);
    setOffset(0);
  }

  const page = invoices.data;
  const items = page?.items ?? [];
  const total = page?.total ?? 0;
  const filtered = source !== "ALL" || status !== "ALL" || query !== "";
  const from = items.length === 0 ? 0 : offset + 1;
  const to = offset + items.length;

  return (
    <section aria-label="Invoices" className={`${panelClassName} space-y-4`}>
      <PanelHeader
        title="Invoices"
        description="Every invoice in one list: invoices checked in Lysp and invoices imported from Clio billing history."
      />

      <div className="grid gap-4 md:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor="invoices-search" className={labelClassName}>Search invoices</label>
          <Input
            id="invoices-search"
            type="search"
            value={searchDraft}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Invoice, client or matter"
            autoComplete="off"
          />
        </div>
        <SelectField
          label="Source"
          ariaLabel="Filter by source"
          options={SOURCE_OPTIONS}
          value={source}
          onChange={onSourceChange}
        />
        <SelectField
          label="Status"
          ariaLabel="Filter by status"
          options={statusOptionsFor(source)}
          value={status}
          onChange={onStatusChange}
        />
      </div>

      <QueryFeedback {...invoices} />

      {!invoices.loading && !invoices.error && page && items.length === 0 && !filtered && (
        <EmptyState
          title="No invoices yet"
          description="Invoices appear here once a draft invoice is checked in Lysp, or when Clio billing history is imported."
          icon={<HiOutlineDocumentText className="h-5 w-5" />}
        />
      )}
      {!invoices.loading && !invoices.error && page && items.length === 0 && filtered && (
        <EmptyNote>No invoices match this search or filter. Clear the search or choose All invoices and All statuses.</EmptyNote>
      )}

      {items.length > 0 && (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border sm:hidden" aria-label="Invoices">
          {items.map((item) => (
            <li key={item.id} className="space-y-2 px-5 py-4">
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0">
                  <InvoiceOpenLink item={item} onOpen={setSelected} className={`${linkClassName} block max-w-full truncate text-left`} />
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-ink">{amountText(item.totalAmount, item.currency)}</span>
              </span>
              <span className="block truncate text-xs text-ink/70">{item.clientName ?? "Client not recorded"}{item.matterReference ? ` · ${item.matterReference}` : ""}</span>
              <span className="flex flex-wrap items-center gap-1.5">
                <Badge>{item.sourceLabel}</Badge>
                <StatusBadge status={item.status} />
              </span>
              <span className="block text-xs tabular-nums text-ink/70">
                {outstandingText(item, true)} · Dated {dateText(item.invoiceDate)}
                {item.dueDate ? ` · Due ${dateText(item.dueDate)}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}

      {items.length > 0 && (
        <TableCard className="hidden sm:block">
          <table aria-label="Invoices" className="w-full min-w-[1080px] border-collapse text-left text-sm">
            <thead>
              <tr className={tableHeadRowClassName}>
                <th scope="col" className={thClassName}>Invoice</th>
                <th scope="col" className={thClassName}>Client</th>
                <th scope="col" className={thClassName}>Matter</th>
                <th scope="col" className={thClassName}>Source</th>
                <th scope="col" className={`${thClassName} text-right`}>Amount</th>
                <th scope="col" className={`${thClassName} text-right`}>Outstanding</th>
                <th scope="col" className={thClassName}>Status</th>
                <th scope="col" className={thClassName}>Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((item) => (
                <tr key={item.id} className="transition-colors hover:bg-field/50">
                  <td className={tdClassName}>
                    <InvoiceOpenLink item={item} onOpen={setSelected} className={`${linkClassName} block max-w-[14rem] cursor-pointer truncate whitespace-nowrap text-left`} />
                    {item.revision != null && <span className="mt-0.5 block whitespace-nowrap text-xs tabular-nums text-ink/50">Revision {item.revision}</span>}
                  </td>
                  <td className={`${tdClassName} min-w-[11rem] max-w-[16rem] text-ink/80`}>
                    {item.clientName ? <span className="line-clamp-2 break-words" title={item.clientName}>{item.clientName}</span> : <span className="text-ink/50">—</span>}
                  </td>
                  <td className={`${tdClassName} min-w-[9rem] max-w-[12rem] text-ink/80`}>
                    {item.matterReference ? <span className="line-clamp-2 break-words" title={item.matterReference}>{item.matterReference}</span> : <span className="text-ink/50">—</span>}
                  </td>
                  <td className={`${tdClassName} whitespace-nowrap`}>
                    <Badge>{item.sourceLabel}</Badge>
                  </td>
                  <td className={`${numericTdClassName} font-semibold text-ink`}>{amountText(item.totalAmount, item.currency)}</td>
                  <td className={`${numericTdClassName} text-ink/80`}>{outstandingText(item, false)}</td>
                  <td className={`${tdClassName} whitespace-nowrap`}>
                    <StatusBadge status={item.status} />
                  </td>
                  <td className={`${tdClassName} whitespace-nowrap text-ink/80`}>
                    {dateText(item.invoiceDate)}
                    {item.dueDate && <span className="mt-0.5 block text-xs text-ink/50">Due {dateText(item.dueDate)}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      )}

      {page && total > 0 && (
        <Pager
          summary={`Showing ${from} to ${to} of ${total}`}
          onPrevious={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
          onNext={() => setOffset(offset + PAGE_SIZE)}
          previousDisabled={offset === 0}
          nextDisabled={offset + PAGE_SIZE >= total}
        />
      )}

      <Drawer
        isOpen={!!selected}
        onClose={() => setSelected(undefined)}
        title={selected ? `Invoice ${selected.invoiceReference}` : "Invoice"}
        size="lg"
      >
        {selected && <ClioInvoiceDetail item={selected} />}
      </Drawer>
    </section>
  );
}

/** A PREFLIGHT row opens its check page (lines, findings, ledger); a CLIO row opens the detail panel. */
function InvoiceOpenLink({ item, onOpen, className }: { item: InvoiceListItem; onOpen: (item: InvoiceListItem) => void; className: string }) {
  if (item.source === "PREFLIGHT" && item.checkUid) {
    return (
      <Link
        href={{ pathname: "/commercial-billing", query: { view: "preflight", check: item.checkUid } }}
        title={`${item.invoiceReference} · open check`}
        className={className}
      >
        {item.invoiceReference}
      </Link>
    );
  }
  return (
    <button
      type="button"
      title={`${item.invoiceReference} · view details`}
      aria-haspopup="dialog"
      className={`${className} cursor-pointer`}
      onClick={() => onOpen(item)}
    >
      {item.invoiceReference}
    </button>
  );
}

function ClioInvoiceDetail({ item }: { item: InvoiceListItem }) {
  const canReadRates = usePermission(PERMISSIONS.RATEBOOK_READ);
  const canWrite = usePermission(PERMISSIONS.PREFLIGHT_WRITE);
  return (
    <div className="space-y-5">
      <p className={helpClassName}>Line detail is available for invoices checked in Lysp. Imported Clio invoices show their totals and payment status.</p>
      <dl className={gridClassName}>
        <Detail label="Invoice reference">{item.invoiceReference}</Detail>
        <Detail label="Client">{item.clientName ?? "—"}</Detail>
        <Detail label="Matter">{item.matterReference ?? "—"}</Detail>
        <Detail label="Source">{item.sourceLabel}</Detail>
        <Detail label="Currency">{item.currency ?? "—"}</Detail>
        <Detail label="Status"><StatusBadge status={item.status} /></Detail>
        <Detail label="Total">{amountText(item.totalAmount, item.currency)}</Detail>
        <Detail label="Paid">{amountText(item.paidAmount, item.currency)}</Detail>
        <Detail label={outstandingDisplay(item.outstandingAmount, item.creditAmount).label}>{amountText(outstandingDisplay(item.outstandingAmount, item.creditAmount).amount, item.currency)}</Detail>
        <Detail label="Invoice date">{dateText(item.invoiceDate)}</Detail>
        <Detail label="Due date">{dateText(item.dueDate)}</Detail>
      </dl>
      {canReadRates && <ClioBillCheck key={item.id} invoiceReference={item.invoiceReference} canWrite={canWrite} />}
    </div>
  );
}
