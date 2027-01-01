"use client";

import { PermissionGate } from "@/components/shared/PermissionGate";
import React, { useEffect, useState } from "react";
import { createClient, listClientPage } from "@/lib/api/modules/firm.api";
import { apiErrorMessage } from "@/lib/apiError";
import { getClientDirectoryContext, type ClientDirectoryContext } from "@/lib/api/modules/client-coverage.api";
import { usePermission } from "@/hooks/usePermission";
import { PERMISSIONS } from "@/lib/utils/permissions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { TableSkeleton } from "@/components/ui/TableSkeleton";
import { Pagination } from "@/components/ui/Pagination";
import { ClientFormModal } from "@/modules/firm/components/ClientFormModal";
import { ClientTierBadge } from "@/modules/firm/components/ClientTierBadge";
import type { CreateClientProfileCommand } from "@/modules/firm/types";
import Link from "next/link";
import toast from "react-hot-toast";
import { HiPlus, HiSearch, HiExternalLink } from "react-icons/hi";

const PAGE_SIZE = 10;
const DEFAULT_FILTERS = { q: "", type: "", tier: "", country: "", hasCoverageGaps: false, sort: "name,asc" };
const filterClass = "block w-full rounded-lg border border-border bg-surface px-3 py-2 font-normal text-ink";

export default function ClientsPage() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<Awaited<ReturnType<typeof listClientPage>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canReadCoverage = usePermission(PERMISSIONS.RATEBOOK_READ);
  const [directoryContext, setDirectoryContext] = useState<Record<string, ClientDirectoryContext>>({});
  const activeFilters = Boolean(filters.q || filters.type || filters.tier || filters.country || filters.hasCoverageGaps);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setError(null);
      setResult(null);
      try {
        const next = await listClientPage({
          ...filters, q: filters.q.trim(), country: filters.country.trim(), page, size: PAGE_SIZE,
        }, controller.signal);
        if (controller.signal.aborted) return;
        if (page > 0 && page >= next.totalPages) {
          setPage(Math.max(0, next.totalPages - 1));
          return;
        }
        setResult(next);
      } catch (failure) {
        if (!controller.signal.aborted) setError(apiErrorMessage(failure, "Failed to load clients"));
      }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [filters, page, refresh]);

  useEffect(() => {
    if (!canReadCoverage || !result?.clients.length) return;
    const controller = new AbortController();
    getClientDirectoryContext(result.clients.map(client => client.uid), controller.signal)
      .then(rows => {
        if (!controller.signal.aborted) setDirectoryContext(Object.fromEntries(rows.map(row => [row.clientProfileUid, row])));
      })
      .catch(() => {
        if (!controller.signal.aborted) setDirectoryContext({});
      });
    return () => controller.abort();
  }, [canReadCoverage, result]);

  function applyFilters(next: Partial<typeof DEFAULT_FILTERS>) {
    setResult(null);
    setFilters(previous => ({ ...previous, ...next }));
    setPage(0);
  }

  function changePage(nextPage: number) {
    if (nextPage === page) return;
    setResult(null);
    setPage(nextPage);
  }

  const handleSave = async (data: CreateClientProfileCommand) => {
    await createClient(data);
    setResult(null);
    setRefresh(previous => previous + 1);
    toast.success("Client registered successfully.");
    setIsModalOpen(false);
  };

  return (
    <div className="px-5 py-8 sm:px-8 max-w-[1400px] w-full mx-auto flex flex-col gap-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink tracking-tight">Clients</h1>
          <p className="text-sm text-ink/60 mt-1">Manage institutional and corporate client profiles and configure client portal parameters.</p>
        </div>
        <PermissionGate permission="CLIENT_CREATE">
          <Button
            variant="primary"
            onClick={() => setIsModalOpen(true)}
            className="self-start sm:self-center"
          >
            <HiPlus className="w-4 h-4" />
            Add Client
          </Button>
        </PermissionGate>
      </div>

      <div className="relative max-w-md w-full">
        <HiSearch className="absolute left-4 top-3 text-ink/60 w-5 h-5" />
        <input
          type="text"
          value={filters.q}
          onChange={(e) => applyFilters({ q: e.target.value })}
          aria-label="Search clients"
          placeholder="Search clients by name, contact or email..."
          className="w-full pl-11 pr-5 py-2.5 bg-surface border border-border rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all text-ink shadow-sm"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm font-semibold">Client type
          <select className={filterClass} value={filters.type} onChange={event => applyFilters({ type: event.target.value })}>
            <option value="">All types</option><option value="CORPORATE">Corporate</option>
            <option value="INDIVIDUAL">Individual</option><option value="GOVERNMENT">Government</option>
            <option value="FINANCIAL_INSTITUTION">Financial institution</option>
          </select>
        </label>
        <label className="text-sm font-semibold">Client tier
          <select className={filterClass} value={filters.tier} onChange={event => applyFilters({ tier: event.target.value })}>
            <option value="">All tiers</option><option value="STANDARD">Standard</option>
            <option value="PREFERRED">Preferred</option><option value="STRATEGIC">Strategic</option>
          </select>
        </label>
        <label className="text-sm font-semibold">Country
          <input className={filterClass} placeholder="Exact country name" value={filters.country} onChange={event => applyFilters({ country: event.target.value })} />
        </label>
        <label className="text-sm font-semibold">Sort clients
          <select className={filterClass} value={filters.sort} onChange={event => applyFilters({ sort: event.target.value })}>
            <option value="name,asc">Name A–Z</option><option value="name,desc">Name Z–A</option>
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={filters.hasCoverageGaps} onChange={event => applyFilters({ hasCoverageGaps: event.target.checked })} />
          Has coverage gaps
        </label>
        <Button variant="secondary" onClick={() => applyFilters(DEFAULT_FILTERS)}>Reset filters</Button>
        {result && <span role="status" className="text-sm text-ink/65">{result.totalElements} {result.totalElements === 1 ? "client" : "clients"}</span>}
      </div>

      {error && <Alert variant="error" message={error} />}

      {result?.clients.length === 0 ? (
        <EmptyState
          title={activeFilters ? "No clients match your filters" : "No clients registered yet"}
          description={
            activeFilters
              ? "Change or reset the filters to see more clients."
              : "Click “Add Client” to register one."
          }
        />
      ) : (
        <div className="bg-surface rounded-[2rem] border border-border/60 overflow-hidden shadow-sm flex flex-col">
          <div className="overflow-x-auto rates-scrollable">
          <table className="w-full min-w-[860px] text-left text-sm border-collapse">
            <thead>
              <tr className="bg-field text-xs font-bold text-ink/65 border-b border-border">
                <th className="px-6 py-4">Client Name</th>
                <th className="px-6 py-4">Type</th>
                <th className="px-6 py-4">Tier Level</th>
                <th className="px-6 py-4">Primary Contact</th>
                <th className="px-6 py-4">Country</th>
                <th className="px-6 py-4 text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {!result && !error ? (
                <TableSkeleton columnWidths={["w-32", "w-16", "w-20", "w-28", "w-16", "w-20"]} />
              ) : result?.clients.map((client) => {
                const context = canReadCoverage ? directoryContext[client.uid] : undefined;
                const clientHref = `/clients/${encodeURIComponent(context?.canonicalClientProfileUid ?? client.uid)}`;
                return (
                <tr key={client.uid} className="hover:bg-field/50 text-ink transition-colors">
                  <td className="px-6 py-4 font-bold">
                    <Link
                      href={clientHref}
                      className="inline-flex items-center py-1.5 -my-1.5 rounded hover:text-primary hover:underline"
                    >
                      {client.name}
                    </Link>
                    {context?.pmsClientNumber && (
                      <p className="mt-1 text-xs font-normal text-ink/65">PMS client number {context.pmsClientNumber}</p>
                    )}
                    {context?.parentClientProfileUid && (
                      <p className="mt-1 text-xs font-normal text-ink/65">Parent{" "}
                        <Link href={`/clients/${encodeURIComponent(context.parentClientProfileUid)}`} className="underline underline-offset-2">
                          {context.parentClientName || "Open client"}
                        </Link>
                      </p>
                    )}
                  </td>
                  <td className="px-6 py-4 text-xs font-semibold text-ink/65 uppercase tracking-wide">
                    {client.type.replace("_", " ")}
                  </td>
                  <td className="px-6 py-4">
                    <ClientTierBadge tier={client.tier} />
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col">
                      <span className="font-semibold text-ink text-xs">{client.contactName}</span>
                      <span className="text-[10px] text-ink/60 mt-0.5">{client.contactEmail}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-xs font-bold text-ink/65">{client.country}</td>
                  <td className="px-6 py-4 text-right">
                    <Link
                      href={clientHref}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline py-1.5 -my-1.5"
                    >
                      View Profile
                      <HiExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
          </div>
          {result && result.totalPages > 1 && (
            <div className="px-6 pb-2 shrink-0">
              <Pagination currentPage={page} totalPages={result.totalPages} onPageChange={changePage} />
            </div>
          )}
        </div>
      )}

      <ClientFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
