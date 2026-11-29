"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Alert } from "@/components/ui/Alert";
import { usePermission } from "@/hooks/usePermission";
import { PERMISSIONS } from "@/lib/utils/permissions";
import { RatebookPanel } from "./RatebookPanel";
import { PreflightPanel } from "./PreflightPanel";
import { ClientCoveragePanel } from "./ClientCoveragePanel";
import { PreflightReportsPanel } from "./reports/PreflightReportsPanel";
import { RateVariancePanel } from "./variance/RateVariancePanel";
import { ApprovalsNeededPanel } from "./approvals/ApprovalsNeededPanel";
import { InvoicesPanel } from "./InvoicesPanel";

type View = "ratebook" | "preflight" | "invoices" | "approvals" | "clients" | "reports" | "variance";

export function CommercialBillingWorkspace({ view, agreementUid, negotiationUid, clientUid, checkUid, runUid }: {
  view?: View;
  agreementUid?: string;
  negotiationUid?: string;
  /** Pre-selects a client in Clients & coverage (linked from the Ratebook coverage strip). */
  clientUid?: string;
  /** Opens a check in Preflight (linked from Billing controls). */
  checkUid?: string;
  /** Opens a guideline reading in Preflight (linked from Billing controls). */
  runUid?: string;
}) {
  const canReadRatebook = usePermission(PERMISSIONS.RATEBOOK_READ);
  const canReadPreflight = usePermission(PERMISSIONS.PREFLIGHT_READ);
  const activeView = view ?? (canReadRatebook ? "ratebook" : "preflight");
  const canReadActiveView = activeView === "preflight" || activeView === "invoices" || activeView === "reports" || activeView === "approvals" ? canReadPreflight : canReadRatebook;
  const views: { id: View; label: string; visible: boolean }[] = [
    { id: "ratebook", label: "Ratebook", visible: canReadRatebook },
    { id: "preflight", label: "Preflight", visible: canReadPreflight },
    { id: "invoices", label: "Invoices", visible: canReadPreflight },
    { id: "approvals", label: "Approvals needed", visible: canReadPreflight },
    { id: "clients", label: "Clients & coverage", visible: canReadRatebook },
    { id: "reports", label: "Reports", visible: canReadPreflight },
    { id: "variance", label: "Rate variance", visible: canReadRatebook },
  ];
  const navRef = useRef<HTMLElement>(null);

  // On narrow screens the switcher scrolls sideways; keep the active view in sight.
  useEffect(() => {
    const nav = navRef.current;
    const active = nav?.querySelector<HTMLElement>(`[data-view="${activeView}"]`);
    if (!nav || !active) return;
    const overflowLeft = active.offsetLeft < nav.scrollLeft;
    const overflowRight = active.offsetLeft + active.offsetWidth > nav.scrollLeft + nav.clientWidth;
    if (overflowLeft || overflowRight) {
      nav.scrollTo({ left: active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2, behavior: "auto" });
    }
  }, [activeView, canReadRatebook, canReadPreflight]);

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-[1400px] flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Commercial Billing</h1>
        <p className="mt-1 text-sm text-ink/60">Manage agreed rates and review draft invoices before submission.</p>
      </div>
      {(canReadRatebook || canReadPreflight) && (
        <nav ref={navRef} aria-label="Commercial Billing views" className="scrollbar-none relative flex w-fit max-w-full flex-nowrap gap-1 overflow-x-auto overscroll-x-contain scroll-smooth rounded-full border border-border bg-field p-1">
          {views.filter(({ visible }) => visible).map(({ id, label }) => (
            <Link
              key={id}
              data-view={id}
              href={{ pathname: "/commercial-billing", query: { view: id } }}
              aria-current={activeView === id ? "page" : undefined}
              className={`inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-xs font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${activeView === id ? "bg-ink text-on-primary" : "text-ink/65 hover:bg-hover hover:text-ink"}`}
            >
              {label}
            </Link>
          ))}
        </nav>
      )}
      {!canReadActiveView ? (
        <Alert variant="warning" message="You do not have access to this Commercial Billing view." />
      ) : activeView === "ratebook" ? (
        <RatebookPanel agreementUid={agreementUid} negotiationUid={negotiationUid} />
      ) : activeView === "approvals" ? (
        <ApprovalsNeededPanel />
      ) : activeView === "reports" ? (
        <PreflightReportsPanel />
      ) : activeView === "variance" ? (
        <RateVariancePanel />
      ) : activeView === "invoices" ? (
        <InvoicesPanel />
      ) : activeView === "clients" ? (
        <ClientCoveragePanel key={clientUid ?? "all"} initialClientUid={clientUid} />
      ) : (
        <PreflightPanel key={`${agreementUid ?? "all"}-${checkUid ?? ""}-${runUid ?? ""}`} agreementUid={agreementUid} initialCheckUid={checkUid} initialRunUid={runUid} />
      )}
    </div>
  );
}
