"use client";

import { useCallback, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import type { BadgeVariant } from "@/components/ui/Badge";
import { getRevisionDiff } from "@/lib/api/modules/preflight.api";
import {
  CollapsibleSection, EmptyNote, QueryFeedback, TableCard, findingLineLabel, focusRingClassName, helpClassName, humanLabel, labelClassName,
  linkClassName, money, tableHeadRowClassName, tdClassName, thClassName, useLazyBillingQuery,
} from "./billing-ui";
import type { FindingChange, LineChange, ValueChange } from "./preflight.types";

const LINE_CHANGE_VARIANTS: Record<LineChange["changeType"], BadgeVariant> = {
  ADDED: "success", REMOVED: "error", MODIFIED: "warning", REFERENCE_CHANGED: "neutral",
};

/** "unitRate" -> "Unit rate". */
function fieldLabel(field: string) {
  return humanLabel(field.replace(/([a-z0-9])([A-Z])/g, "$1_$2"));
}

/** What changed between this revision and the one before it; loaded when the section is first expanded. */
export function RevisionDiffSection({ checkUid, previousRevision, refreshKey }: {
  checkUid: string;
  previousRevision: number;
  /** Bump to refetch (e.g. after a manual-review request, decision or withdrawal is saved). */
  refreshKey: number;
}) {
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  const [showUnchanged, setShowUnchanged] = useState(false);
  const fetcher = useCallback((signal: AbortSignal) => getRevisionDiff(checkUid, signal), [checkUid]);
  const query = useLazyBillingQuery(opened, fetcher, refreshKey);
  const diff = query.data;
  const nothingChanged = diff && !diff.cleared.length && !diff.introduced.length && !diff.invoiceChanges.length && !diff.lineChanges.length;

  return (
    <CollapsibleSection
      title={`Changes since revision ${previousRevision}`}
      open={open}
      onOpenChange={(next) => { setOpen(next); if (next) setOpened(true); }}
      badge={diff && <span className="flex flex-wrap items-center gap-1.5">
        <Badge variant={diff.summary.clearedCount ? "success" : "neutral"}>{diff.summary.clearedCount} cleared</Badge>
        <Badge variant={diff.summary.introducedCount ? "warning" : "neutral"}>{diff.summary.introducedCount} new</Badge>
        <Badge>{diff.summary.unchangedCount} unchanged</Badge>
      </span>}
    >
      <div className="space-y-5">
        <QueryFeedback {...query} />
        {diff && <>
          {!diff.firstRevision && <div className="rounded-2xl border border-border bg-field/40 px-4 py-3 text-sm">
            <p className="font-bold text-ink">
              {diff.effectiveVerdictBefore ? humanLabel(diff.effectiveVerdictBefore) : "—"} → {humanLabel(diff.effectiveVerdictAfter)}
              {" · exposure "}
              <span className="tabular-nums">{diff.exposureBefore != null ? money(diff.exposureBefore, diff.currency) : "—"} → {money(diff.exposureAfter, diff.currency)}</span>
              {((diff.acceptedExposureBefore ?? 0) !== 0 || (diff.acceptedExposureAfter ?? 0) !== 0) && <>
                {" · expected write-down "}
                <span className="tabular-nums">{money(diff.acceptedExposureBefore ?? 0, diff.currency)} → {money(diff.acceptedExposureAfter ?? 0, diff.currency)}</span>
              </>}
            </p>
            {(diff.verdictBefore !== diff.effectiveVerdictBefore || diff.verdictAfter !== diff.effectiveVerdictAfter) && <p className="mt-1 text-xs text-ink/50">Automated: {diff.verdictBefore ? humanLabel(diff.verdictBefore) : "—"} → {humanLabel(diff.verdictAfter)}</p>}
          </div>}

          {nothingChanged && <EmptyNote>No findings were cleared or introduced, and no submitted values changed.</EmptyNote>}

          <ChangeList title="Cleared" label="Cleared" variant="success" items={diff.cleared} currency={diff.currency} />
          <ChangeList title="New in this revision" label="New" variant="warning" items={diff.introduced} currency={diff.currency} />

          {diff.invoiceChanges.length > 0 && <div className="space-y-2">
            <h4 className={labelClassName}>Invoice-level changes <span className="font-normal">· {diff.invoiceChanges.length}</span></h4>
            <ChangeTable caption="Invoice-level changes" changes={diff.invoiceChanges} />
          </div>}

          {diff.lineChanges.length > 0 && <div className="space-y-2">
            <h4 className={labelClassName}>Line changes <span className="font-normal">· {diff.lineChanges.length}</span></h4>
            <ul className="space-y-3">
              {diff.lineChanges.map((line, index) => {
                const changes = [...line.fieldChanges, ...line.referenceChanges];
                const name = `Line ${line.lineReference ?? line.lineNumberAfter ?? line.lineNumberBefore ?? "—"}`;
                return (
                  <li key={`${line.lineReference ?? ""}-${line.lineNumberBefore ?? ""}-${line.lineNumberAfter ?? ""}-${index}`} className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-bold text-ink">{name}</span>
                      <Badge variant={LINE_CHANGE_VARIANTS[line.changeType]}>{humanLabel(line.changeType)}</Badge>
                    </div>
                    {changes.length > 0 && <ChangeTable caption={`${name} changes`} changes={changes} />}
                  </li>
                );
              })}
            </ul>
          </div>}

          <div className="space-y-2">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink/70">
              <span><span className="font-bold tabular-nums text-ink">{diff.summary.unchangedCount}</span> unchanged</span>
              {diff.unchanged.length > 0 && <button type="button" aria-expanded={showUnchanged} className={`${linkClassName} ${focusRingClassName} cursor-pointer text-xs`} onClick={() => setShowUnchanged(!showUnchanged)}>{showUnchanged ? "Hide unchanged" : "Show unchanged"}</button>}
            </p>
            {showUnchanged && <ChangeList label="Unchanged" variant="neutral" items={diff.unchanged} currency={diff.currency} />}
          </div>
        </>}
      </div>
    </CollapsibleSection>
  );
}

function ChangeList({ title, label, variant, items, currency }: { title?: string; label: string; variant: BadgeVariant; items: FindingChange[]; currency: string }) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-2">
      {title && <h4 className={labelClassName}>{title} <span className="font-normal">· {items.length}</span></h4>}
      <ul className="space-y-2">
        {items.map((finding, index) => (
          <li key={`${finding.code}-${finding.ruleUid ?? ""}-${finding.lineReference ?? finding.lineNumber}-${index}`} className="flex items-start gap-3 rounded-2xl border border-border bg-surface p-3 text-sm">
            <Badge variant={variant} className="mt-0.5 shrink-0">{label}</Badge>
            <div className="min-w-0 space-y-1">
              <p className="font-semibold text-ink">{finding.message}</p>
              {finding.exceptionState === "ACCEPTED" && <p><Badge variant="primary">{finding.carriedFromCheckUid ? "Exception carried forward" : "Exception accepted"}</Badge></p>}
              <p className="text-xs text-ink/60">{findingLineLabel(finding.lineNumber, finding.lineReference)} · Owner {humanLabel(finding.owner)}{finding.exposure > 0 ? ` · ${money(finding.exposure, currency)}` : ""}</p>
              <p className={helpClassName}>{finding.explanation}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChangeTable({ caption, changes }: { caption: string; changes: ValueChange[] }) {
  return (
    <TableCard>
      <table className="w-full min-w-[420px] border-collapse text-left text-xs">
        <caption className="sr-only">{caption}</caption>
        <thead><tr className={tableHeadRowClassName}>
          <th scope="col" className={thClassName}>Field</th><th scope="col" className={thClassName}>Before</th><th scope="col" className={thClassName}>After</th>
        </tr></thead>
        <tbody className="divide-y divide-border">{changes.map((change) => <tr key={change.field}>
          <th scope="row" className={`${tdClassName} font-semibold text-ink`}>{fieldLabel(change.field)}</th>
          <td className={`${tdClassName} break-words text-ink/60`}>{change.before ?? "—"}</td>
          <td className={`${tdClassName} break-words font-semibold text-ink`}>{change.after ?? "—"}</td>
        </tr>)}</tbody>
      </table>
    </TableCard>
  );
}
