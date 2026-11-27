"use client";

import { useCallback, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Select } from "@/components/ui/Select";
import {
  acceptLearnedSuggestion, dismissLearnedSuggestion, listLearnedSuggestions, type LearnedSource,
} from "@/lib/api/modules/outcome-feedback.api";
import {
  ActionError, Button, EmptyNote, PanelHeader, QueryFeedback, helpClassName, insetClassName, labelClassName,
  useBillingAction, useBillingClients, useLazyBillingQuery,
} from "./billing-ui";

const SOURCE_LABELS: Record<LearnedSource, string> = {
  LEDGER_REJECTION: "Recurring rejection",
  LEDGER_REDUCTION: "Recurring reduction",
  FINDING_ON_OUTCOME: "Finding on rejected or reduced invoices",
  RECURRING_DISCREPANCY: "Recurring rate discrepancy",
};

/**
 * Stage 6: suggested rules learned from billing outcomes. Never published automatically: accepting creates a DRAFT
 * guideline version (latest rules plus this one) that still needs the normal review and publish step.
 */
export function LearnedSuggestionsPanel({ clients, canWrite, onDraftCreated }: {
  clients: ReturnType<typeof useBillingClients>;
  canWrite: boolean;
  onDraftCreated: () => void;
}) {
  const [clientUid, setClientUid] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [message, setMessage] = useState<string>();
  const action = useBillingAction();
  const load = useCallback((signal: AbortSignal) => listLearnedSuggestions(clientUid, signal), [clientUid]);
  const query = useLazyBillingQuery(!!clientUid, load, refreshKey);
  const options = [{ value: "", label: "Choose a client" }, ...clients.map((client) => ({ value: client.uid, label: client.name }))];

  return (
    <section className={`${insetClassName} space-y-4`} aria-labelledby="learned-suggestions-title">
      <PanelHeader
        as="h3"
        eyebrow="Learned from outcomes"
        title={<span id="learned-suggestions-title">Suggested rules</span>}
        description="Patterns from rejections, reductions and rate discrepancies over the last 12 months. Suggestions only: accepting creates a draft, never a published rule."
      />
      <div className="max-w-sm">
        <Select ariaLabel="Client" options={options} value={clientUid} onChange={(value) => { setClientUid(value); setMessage(undefined); }} />
      </div>
      {message && <p role="status" className="text-sm font-semibold text-ink">{message}</p>}
      <ActionError message={action.error} />
      {!clientUid ? null : !query.data ? <QueryFeedback loading={query.loading} error={query.error} reload={query.reload} /> : query.data.suggestions.length === 0 ? (
        <EmptyNote>No recurring pattern reaches {query.data.minimumInvoices} invoices for this client{query.data.decidedCount > 0 ? ` (${query.data.decidedCount} already decided)` : ""}.</EmptyNote>
      ) : (
        <ul className="space-y-3">
          {query.data.suggestions.map((item) => (
            <li key={item.key} className="min-w-0 rounded-[2rem] border border-border bg-surface p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="neutral" className="whitespace-nowrap">{SOURCE_LABELS[item.source]}</Badge>
                <Badge variant="warning" className="whitespace-nowrap">Suggested · not published</Badge>
                <span className="text-xs text-ink/55 tabular-nums">{item.invoiceCount} invoice{item.invoiceCount === 1 ? "" : "s"}</span>
              </div>
              <p className="mt-2 break-words font-semibold text-ink">{item.title}</p>
              <p className={`${helpClassName} mt-1 break-words`}>{item.rationale}</p>
              {item.invoiceReferences.length > 0 && (
                <p className="mt-1 break-words text-xs text-ink/55 tabular-nums">{item.invoiceReferences.join(", ")}</p>
              )}
              <p className={`${labelClassName} mt-3`}>Proposed rule · {item.proposedRule.kind.replaceAll("_", " ").toLowerCase()}</p>
              {canWrite && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button className="h-9" disabled={action.busy} onClick={() => action.run(async () => {
                    const decision = await acceptLearnedSuggestion(clientUid, item.key);
                    setMessage(`Draft guideline created (${decision.guidelineUid?.slice(0, 8)}). Review and publish it as usual.`);
                    setRefreshKey((key) => key + 1);
                    onDraftCreated();
                  })}>Accept as draft</Button>
                  <Button className="h-9" variant="secondary" disabled={action.busy} onClick={() => action.run(async () => {
                    await dismissLearnedSuggestion(clientUid, item.key);
                    setMessage("Suggestion dismissed.");
                    setRefreshKey((key) => key + 1);
                  })}>Dismiss</Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
