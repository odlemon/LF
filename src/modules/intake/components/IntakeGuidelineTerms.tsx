"use client";

import { useEffect, useState } from "react";
import { getClientGuidelineTerms, type FrontDoorClientTerm } from "@/lib/api/modules/front-door.api";

/**
 * The client's guideline terms on the intake page, above the conversation, so pricing sees the caps by level,
 * staffing limit, budget and approval thresholds and billing increment before any scenario exists. Every term
 * carries the clause it comes from; the clause text is one click away.
 */
export function IntakeGuidelineTerms({ clientProfileUid, className = "" }: { clientProfileUid: string; className?: string }) {
  const [terms, setTerms] = useState<FrontDoorClientTerm[] | null>(null);
  const [open, setOpen] = useState(true);
  const [quotes, setQuotes] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setTerms(null);
    getClientGuidelineTerms(clientProfileUid, controller.signal).then(setTerms).catch(() => {
      if (!controller.signal.aborted) setTerms([]);
    });
    return () => controller.abort();
  }, [clientProfileUid]);

  if (terms === null) {
    return <div className={`h-14 animate-pulse rounded-2xl bg-field ${className}`} aria-busy="true" aria-label="Loading the client's guideline terms" />;
  }
  if (terms.length === 0) {
    return (
      <p className={`rounded-2xl border border-border bg-surface px-4 py-3 text-xs text-ink/60 ${className}`}>
        No published guideline for this client, so no guideline terms constrain this pricing.
      </p>
    );
  }

  return (
    <section aria-labelledby="intake-guideline-terms" className={`rounded-2xl border border-border bg-surface ${className}`}>
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink/55">The client&apos;s guideline</p>
          <h2 id="intake-guideline-terms" className="text-sm font-bold text-ink">
            What this pricing has to respect · {terms.length} {terms.length === 1 ? "term" : "terms"}
          </h2>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {open && (
            <button type="button" onClick={() => setQuotes((value) => !value)} className="text-xs font-semibold text-ink/60 underline-offset-2 hover:text-ink hover:underline">
              {quotes ? "Hide clause text" : "Show clause text"}
            </button>
          )}
          <button type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)} className="text-xs font-bold text-ink underline underline-offset-2">
            {open ? "Hide" : "Show"}
          </button>
        </div>
      </div>
      {open && (
        <ul className="grid max-h-72 grid-cols-1 gap-px overflow-y-auto border-t border-border bg-border sm:grid-cols-2">
          {terms.map((term, index) => (
            <li key={`${term.code}-${index}`} className="bg-surface px-4 py-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-xs font-semibold text-ink">{term.title}</p>
                {term.clause && <span className="shrink-0 text-[11px] font-semibold text-ink/55">{shortClause(term.clause)}</span>}
              </div>
              <p className="mt-0.5 text-xs leading-5 text-ink/80">{term.statement}</p>
              {quotes && term.quote && <p className="mt-1 text-[11px] leading-4 text-ink/55">&ldquo;{term.quote}&rdquo;</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** "Clause 2.2 - Hourly rate cap (partner): USD 1150" reads as "Clause 2.2" beside a title that already says the rest. */
export function shortClause(clause: string): string {
  const match = clause.match(/^(Clause\s+[\w.]+)/i);
  return match ? match[1] : clause;
}
