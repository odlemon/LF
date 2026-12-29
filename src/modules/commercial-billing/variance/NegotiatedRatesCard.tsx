"use client";

import { useCallback } from "react";
import { Badge } from "@/components/ui/Badge";
import { ConfidenceTooltip } from "@/components/ui/ConfidenceTooltip";
import type { PeriodParams } from "@/modules/analytics/types";
import { usePermission } from "@/hooks/usePermission";
import { PERMISSIONS } from "@/lib/utils/permissions";
import { getRateVarianceMeasures, listDiscrepancies } from "@/lib/api/modules/rate-variance.api";
import { listPreflightDisparities } from "@/lib/api/modules/outcome-feedback.api";
import Link from "next/link";
import {
  EmptyNote, PanelHeader, QueryFeedback, helpClassName, labelClassName, panelClassName, useLazyBillingQuery,
} from "../billing-ui";
import { amount, percent } from "./variance-ui";


/**
 * Stage 6, read-only: are this client's negotiated rates actually billed? Billed-rate variance measures, open
 * PMS-confirmed discrepancies and unconfirmed draft-bill disparities. Hidden without RATEBOOK_READ.
 */
export function NegotiatedRatesCard({ clientProfileUid, period }: { clientProfileUid: string; period?: PeriodParams }) {
  const canRead = usePermission(PERMISSIONS.RATEBOOK_READ);
  const load = useCallback(async (signal: AbortSignal) => {
    const [measures, open, assigned, drafts] = await Promise.all([
      getRateVarianceMeasures({ clientProfileUid, from: period?.from, to: period?.to }, signal),
      listDiscrepancies({ clientProfileUid, status: "OPEN" }, signal),
      listDiscrepancies({ clientProfileUid, status: "ASSIGNED" }, signal),
      listPreflightDisparities(clientProfileUid, signal),
    ]);
    return { measures, unresolved: [...open, ...assigned], drafts };
  }, [clientProfileUid, period?.from, period?.to]);
  const query = useLazyBillingQuery(canRead && !!clientProfileUid, load, 0, clientProfileUid);
  if (!canRead) return null;
  const data = query.data;

  return (
    <section className={panelClassName} aria-labelledby={`negotiated-rates-${clientProfileUid}`}>
      <PanelHeader
        eyebrow="Measured from billing outcomes"
        title={<span id={`negotiated-rates-${clientProfileUid}`}>Are negotiated rates billed?</span>}
        description="Billed time from PMS extracts checked against Ratebook, plus open rate findings on draft bills."
      />
      <div className="mt-4">
        {!data ? <>
          <QueryFeedback loading={query.loading} error={query.error} reload={query.reload} />
          {query.pricingRequestUrl && <Link href={query.pricingRequestUrl} className="mt-2 inline-flex rounded-sm text-sm font-semibold text-ink underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">Open a prefilled pricing request</Link>}
        </> : (
          <div className="space-y-4">
            {data.measures.currencies.length === 0 ? (
              <EmptyNote>No PMS extract uploaded for this client yet.</EmptyNote>
            ) : (
              <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                {data.measures.currencies.map((c) => (
                  <div key={c.currency} className="min-w-0 rounded-2xl border border-border bg-field/40 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className={labelClassName}>{c.currency}</p>
                      <ConfidenceTooltip level={c.confidence.level} explanation={c.confidence.confidenceExplanation} />
                    </div>
                    <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-sm tabular-nums">
                      <div><dt className={labelClassName}>Billed vs agreed</dt><dd className="truncate font-semibold">{amount(c.variance, c.currency, true)}</dd></div>
                      <div><dt className={labelClassName}>Realisation</dt><dd className="font-semibold">{percent(c.realization)}</dd></div>
                      <div><dt className={labelClassName}>Lines at agreed rate</dt><dd className="font-semibold">{c.confidence.linesWithAgreedRate} / {c.confidence.linesTotal}</dd></div>
                      <div><dt className={labelClassName}>Matched realization invoices</dt><dd className="font-semibold">{c.confidence.invoicesIncluded} / {c.confidence.invoicesInScope} combined extract and ledger references</dd></div>
                      <div><dt className={labelClassName}>Ledger reconciled</dt><dd className="font-semibold">{c.confidence.ledgerReconciled} / {c.confidence.ledgerInvoices}</dd></div>
                    </dl>
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Badge variant={data.unresolved.length > 0 ? "error" : "success"} className="whitespace-nowrap">
                {data.unresolved.length} open discrepanc{data.unresolved.length === 1 ? "y" : "ies"} (PMS)
              </Badge>
              <Badge variant={data.drafts.items.length > 0 ? "warning" : "neutral"} className="whitespace-nowrap">
                {data.drafts.items.length} draft-bill finding{data.drafts.items.length === 1 ? "" : "s"} · not confirmed in PMS
              </Badge>
            </div>
            <p className={helpClassName}>Amounts stay in their own currency and are never converted.</p>
          </div>
        )}
      </div>
    </section>
  );
}
