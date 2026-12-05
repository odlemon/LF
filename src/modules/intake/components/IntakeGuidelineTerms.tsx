"use client";

import { localToday } from "@/lib/utils/format";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getClientCoverage } from "@/lib/api/modules/client-coverage.api";
import { getClientGuidelineTerms, type FrontDoorClientTerm } from "@/lib/api/modules/front-door.api";
import {
  findParentWithGuideline,
  parentGuidelineNoticeText,
  type ParentGuidelineNotice,
} from "@/modules/pricing/parentGuidelineNotice";

/**
 * The client's guideline terms for the intake page: the caps by level, staffing limit, budget and approval
 * thresholds and billing increment, before any scenario exists. Every term carries the clause it comes from; the
 * clause text is one click away. The request page shows them inside its context bar (RequestContextBar).
 */

/**
 * The terms in force for a client as at a date, null while they load, or "error" when they could not be read (which must never read as "no guideline"). Held with the client and date they were
 * read for, so a change of either shows the loading state again instead of stale terms.
 */
export function useGuidelineTerms(
  clientProfileUid: string,
  expectedStartDate: string | null,
): FrontDoorClientTerm[] | "error" | null {
  const loadKey = `${clientProfileUid}|${expectedStartDate ?? ""}`;
  const [loaded, setLoaded] = useState<{ key: string; terms: FrontDoorClientTerm[] | "error" } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const key = `${clientProfileUid}|${expectedStartDate ?? ""}`;
    getClientGuidelineTerms(clientProfileUid, controller.signal, expectedStartDate)
      .then((result) => setLoaded({ key, terms: result }))
      .catch(() => {
        if (!controller.signal.aborted) setLoaded({ key, terms: "error" });
      });
    return () => controller.abort();
  }, [clientProfileUid, expectedStartDate]);

  return loaded?.key === loadKey ? loaded.terms : null;
}

export function GuidelineTermsList({ terms, quotes }: { terms: FrontDoorClientTerm[]; quotes: boolean }) {
  return (
    <ul className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2">
      {terms.map((term, index) => (
        <li key={`${term.code}-${index}`} className="bg-surface px-4 py-3">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xs font-semibold text-ink">{term.title}</p>
            {term.clause && (
              <span className="shrink-0 rounded-full bg-field px-2 py-0.5 text-[10px] font-semibold text-ink/60">
                {shortClause(term.clause)}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs leading-5 text-ink/75">{term.statement}</p>
          {quotes && term.quote && <p className="mt-1.5 text-[11px] leading-4 text-ink/50">&ldquo;{term.quote}&rdquo;</p>}
        </li>
      ))}
    </ul>
  );
}

export function formatDay(iso: string): string {
  const date = new Date(`${iso}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/** "Clause 2.2 - Hourly rate cap (partner): USD 1150" reads as "Clause 2.2" beside a title that already says the rest. */
export function shortClause(clause: string): string {
  const located = clause.match(/^(Page\s+\d+,\s*paragraph\s+\d+)/i);
  if (located) return located[1];
  const match = clause.match(/^(Clause\s+[\w.]+)/i);
  return match ? match[1] : clause;
}

function today(): string {
  return localToday();
}

/**
 * The nearest parent client whose guideline is in force, read only when the client has no guideline of its own
 * (`enabled`). A failed read (no permission, no hierarchy record) gives no notice, never an error: the notice
 * is a courtesy and must not block the request.
 */
export function useParentGuidelineNotice(
  clientProfileUid: string,
  expectedStartDate: string | null,
  enabled: boolean,
): ParentGuidelineNotice | null {
  const [found, setFound] = useState<{ key: string; notice: ParentGuidelineNotice | null } | null>(null);
  const asOf = expectedStartDate && expectedStartDate > today() ? expectedStartDate : today();
  const key = `${clientProfileUid}|${asOf}`;

  useEffect(() => {
    if (!enabled || !clientProfileUid) return;
    const controller = new AbortController();
    findParentWithGuideline(clientProfileUid, {
      parentOf: async (uid) => {
        const detail = await getClientCoverage(uid, asOf, controller.signal);
        const record = [...detail.hierarchy]
          .filter((h) => !h.supersededAt && h.effectiveFrom <= asOf && (!h.effectiveTo || h.effectiveTo >= asOf))
          .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
        return record ? { parentClientProfileUid: record.parentClientProfileUid, parentClientName: record.parentClientName ?? null } : null;
      },
      termCount: async (uid) => (await getClientGuidelineTerms(uid, controller.signal, asOf)).length,
    })
      .then((notice) => setFound({ key, notice }))
      .catch(() => {
        if (!controller.signal.aborted) setFound({ key, notice: null });
      });
    return () => controller.abort();
  }, [clientProfileUid, asOf, key, enabled]);

  return enabled && found?.key === key ? found.notice : null;
}

/** Names the parent client and links to its record. Pricing is unchanged: the parent's terms are not applied. */
export function ParentGuidelineNotice({ notice, className = "" }: { notice: ParentGuidelineNotice; className?: string }) {
  const text = parentGuidelineNoticeText(notice.parentClientName);
  const before = text.slice(0, text.indexOf(notice.parentClientName));
  const after = text.slice(before.length + notice.parentClientName.length);
  return (
    <p role="note" className={`text-xs leading-5 text-ink/75 ${className}`}>
      {before}
      <Link
        href={`/clients/${encodeURIComponent(notice.parentClientProfileUid)}`}
        className="font-semibold text-ink underline underline-offset-2"
      >
        {notice.parentClientName}
      </Link>
      {after}
    </p>
  );
}
