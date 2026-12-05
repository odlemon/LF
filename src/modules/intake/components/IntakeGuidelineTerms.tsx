"use client";

import { useEffect, useState } from "react";
import { getClientGuidelineTerms, type FrontDoorClientTerm } from "@/lib/api/modules/front-door.api";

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
  const match = clause.match(/^(Clause\s+[\w.]+)/i);
  return match ? match[1] : clause;
}
