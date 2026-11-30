"use client";

import { useCallback, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { getActionList } from "@/lib/api/modules/preflight.api";
import { saveActionListCsv } from "./preflight-download";
import {
  ActionError, Button, CollapsibleSection, EmptyNote, QueryFeedback, StatusBadge, findingLineLabel, helpClassName, humanLabel,
  labelClassName, money, useBillingAction, useLazyBillingQuery,
} from "./billing-ui";
import type { ActionItem } from "./preflight.types";
import { formatDate as fmtDate } from "@/lib/utils/format";

/** Open findings of one revision grouped by owner; loaded when the section is first expanded. */
export function ActionListSection({ checkUid, invoiceReference, revision, refreshKey }: {
  checkUid: string;
  invoiceReference: string;
  revision: number;
  /** Bump to refetch (e.g. after a manual-review request, decision or withdrawal is saved). */
  refreshKey: number;
}) {
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  const fetcher = useCallback((signal: AbortSignal) => getActionList(checkUid, signal), [checkUid]);
  const query = useLazyBillingQuery(opened, fetcher, refreshKey);
  const download = useBillingAction();
  const list = query.data;

  return (
    <CollapsibleSection
      title="Action list"
      open={open}
      onOpenChange={(next) => { setOpen(next); if (next) setOpened(true); }}
      badge={list && <span className="text-xs tabular-nums text-ink/60">{list.openCount} open · exposure {money(list.exposure, list.currency)}{(list.acceptedExposure ?? 0) > 0 ? ` · expected write-down ${money(list.acceptedExposure ?? 0, list.currency)}` : ""}</span>}
    >
      <div className="space-y-4">
        <QueryFeedback {...query} />
        {list && <>
          <ActionError message={download.error} />
          {!list.latest && <p className={helpClassName}>A newer revision of this invoice exists. This list reflects revision {list.revision}.</p>}
          {list.openCount === 0
            ? <EmptyNote>Nothing to action — this revision has no open findings.</EmptyNote>
            : <div className="flex justify-start sm:justify-end">
              <Button variant="secondary" disabled={download.busy} onClick={() => void download.run(() => saveActionListCsv(checkUid, invoiceReference, revision))}>Download action list (CSV)</Button>
            </div>}

          {list.groups.map((group) => (
            <article key={group.owner} className="rounded-2xl border border-border bg-surface">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border bg-field/40 px-4 py-3">
                <h4 className="text-sm font-bold text-ink">{humanLabel(group.owner)} <span className="ml-1 tabular-nums text-ink/50">{group.count}</span></h4>
                <p className="text-xs tabular-nums text-ink/60">Exposure {money(group.exposure, list.currency)}</p>
              </div>
              <ul className="divide-y divide-border">
                {group.items.map((item, index) => (
                  <li key={`${item.code}-${item.ruleUid ?? ""}-${item.lineNumber}-${index}`} className="flex items-start gap-3 px-4 py-3 text-sm">
                    <StatusBadge status={item.effectiveSeverity} className="mt-0.5 shrink-0" />
                    <div className="min-w-0 space-y-1">
                      <p className="text-ink/80">{item.message}</p>
                      <p className="font-bold text-ink">Next: {item.nextAction ?? item.suggestedAction}</p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink/60">
                        <span>{findingLineLabel(item.lineNumber, item.lineReference)}{item.exposure > 0 ? ` · ${money(item.exposure, list.currency)}` : ""}</span>
                        <ReviewChip item={item} />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </article>
          ))}

          {list.resolved.length > 0 && <div className="space-y-2">
            <h4 className={labelClassName}>Resolved by partner review or approval <span className="font-normal">· {list.resolved.length}</span></h4>
            <ul className="divide-y divide-border rounded-2xl border border-border text-sm text-ink/60">
              {list.resolved.map((item, index) => (
                <li key={`${item.code}-${item.ruleUid ?? ""}-${item.lineNumber}-${index}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
                  <div className="min-w-0">
                    <p>{item.message}</p>
                    <p className="mt-0.5 text-xs">{findingLineLabel(item.lineNumber, item.lineReference)}{item.reviewerName ? ` · ${item.reviewerName}` : ""}</p>
                  </div>
                  <Badge variant="success">{item.manualReviewState === "VERIFIED_COMPLIANT" ? "Verified" : "Approved"}</Badge>
                </li>
              ))}
            </ul>
          </div>}

          {!!list.acceptedExceptions?.length && <div className="space-y-2">
            <h4 className={labelClassName}>Accepted by partner exception <span className="font-normal">· {list.acceptedExceptions.length} · expected write-down {money(list.acceptedExposure ?? 0, list.currency)}</span></h4>
            <ul className="divide-y divide-border rounded-2xl border border-border text-sm text-ink/60">
              {list.acceptedExceptions.map((item, index) => (
                <li key={`${item.findingKey ?? item.code}-${item.lineNumber}-${index}`} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-4 py-3">
                  <div className="min-w-0 space-y-0.5">
                    <p>{item.message}</p>
                    <p className="text-xs">{findingLineLabel(item.lineNumber, item.lineReference)}{item.exceptionReviewerName ? ` · ${item.exceptionReviewerName}` : ""}{item.exceptionExpiresOn ? ` · expires ${fmtDate(item.exceptionExpiresOn)}` : ""}{item.carriedFromCheckUid ? " · carried forward" : ""}</p>
                    {item.exceptionConditions && <p className="text-xs">Conditions: {item.exceptionConditions}</p>}
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums text-ink/80">{money(item.exposure, list.currency)}</span>
                </li>
              ))}
            </ul>
          </div>}
        </>}
      </div>
    </CollapsibleSection>
  );
}

function ReviewChip({ item }: { item: ActionItem }) {
  const exceptionPending = item.exceptionState === "PENDING" || item.exceptionPending === true;
  if (item.manualReviewState === "NONE") {
    if (!exceptionPending && item.exceptionState !== "DECLINED" && item.exceptionState !== "EXPIRED") return null;
    const approver = item.exceptionReviewerName ? ` · ${item.exceptionReviewerName}` : "";
    return (
      <span className="flex flex-wrap items-center gap-1.5">
        {item.exceptionState === "DECLINED" && <Badge variant="error">Exception declined{approver}</Badge>}
        {item.exceptionState === "EXPIRED" && <Badge>Exception expired</Badge>}
        {exceptionPending && <Badge>Exception pending{item.exceptionState === "PENDING" ? approver : ""}</Badge>}
      </span>
    );
  }
  const reviewer = item.reviewerName ? ` · ${item.reviewerName}` : "";
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {item.manualReviewState === "NOT_COMPLIANT" && <Badge variant="error">Not compliant{reviewer}</Badge>}
      {item.manualReviewState === "VERIFIED_COMPLIANT" && <Badge variant="success">Verified{reviewer}</Badge>}
      {(item.manualReviewState === "PENDING" || item.reviewPending) && <Badge>Awaiting partner{item.manualReviewState === "PENDING" ? reviewer : ""}</Badge>}
    </span>
  );
}
