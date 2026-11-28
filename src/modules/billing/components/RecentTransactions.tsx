"use client";

import React, { useCallback, useState, useEffect } from "react";
import { apiErrorMessage } from "@/lib/apiError";
import { billingApi } from "@/lib/api/modules/billing.api";
import { TransactionTable } from "@/modules/billing/components/TransactionTable";
import { Pagination } from "@/components/ui/Pagination";
import type { CreditTransaction } from "@/modules/billing/types";

interface RecentTransactionsProps {
  pageSize?: number;
  title?: string;
  subtitle?: string;
}

export function RecentTransactions({
  pageSize = 10,
  title = "Recent transactions",
  subtitle = "Ledger",
}: RecentTransactionsProps) {
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [totalElements, setTotalElements] = useState(0);
  const [page, setPage] = useState(0);
  // The page whose first fetch has settled; any other key means it is still loading.
  const requestKey = `${page}:${pageSize}`;
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);
  const loading = settledKey !== requestKey || reloading;
  const [fetchError, setError] = useState<string | null>(null);
  // Each fetch clears the previous error while it runs.
  const error = loading ? null : fetchError;

  const fetchPage = useCallback(
    (targetPage: number) =>
      billingApi.getTransactions(targetPage, pageSize).then(
        (data) => {
          setTransactions(data.content);
          setTotalElements(data.totalElements);
          setError(null);
        },
        (err: unknown) => setError(apiErrorMessage(err, "Failed to load recent transactions"))
      ),
    [pageSize]
  );

  const load = (targetPage: number) => {
    setReloading(true);
    return fetchPage(targetPage).finally(() => setReloading(false));
  };

  useEffect(() => {
    void fetchPage(page).finally(() => setSettledKey(requestKey));
  }, [fetchPage, page, requestKey]);

  const totalPages = Math.max(1, Math.ceil(totalElements / pageSize));

  return (
    <div className="animate-fade-in-up">
      <div className="mb-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/60">{subtitle}</p>
        <h3 className="mt-1 text-base font-semibold tracking-tight text-ink">{title}</h3>
      </div>
      {error ? (
        <div className="rounded-[2rem] border border-border/60 bg-surface p-6 text-center shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
          <p className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p>
          <button
            onClick={() => void load(page)}
            className="mt-3 text-xs font-semibold text-ink/60 underline underline-offset-4 hover:text-ink py-1.5"
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          <TransactionTable
            transactions={transactions}
            loading={loading}
            onRefresh={() => void load(page)}
          />
          {!loading && transactions.length > 0 && (
            <div className="mt-2">
              <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
