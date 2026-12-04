"use client";

import { useEffect, useState } from "react";
import { getClientGuidelineTerms, type FrontDoorClientTerm } from "@/lib/api/modules/front-door.api";
import { intakeApi } from "@/lib/api/modules/intake.api";

/**
 * The client's guideline terms on the intake page, above the conversation, so pricing sees the caps by level,
 * staffing limit, budget and approval thresholds and billing increment before any scenario exists. Every term
 * carries the clause it comes from; the clause text is one click away.
 */
export function IntakeGuidelineTerms({
  clientProfileUid,
  className = "",
  requestUid,
  expectedStartDate = null,
  onExpectedStartDateChange,
}: {
  clientProfileUid: string;
  className?: string;
  /** With a request, the card shows and edits when the matter starts; terms are read as at that date (BR-1.1). */
  requestUid?: string;
  expectedStartDate?: string | null;
  onExpectedStartDateChange?: (date: string | null) => void;
}) {
  // Terms are held with the client and date they were read for, so a change of either shows the skeleton again.
  const loadKey = `${clientProfileUid}|${expectedStartDate ?? ""}`;
  const [loaded, setLoaded] = useState<{ key: string; terms: FrontDoorClientTerm[] } | null>(null);
  const terms = loaded?.key === loadKey ? loaded.terms : null;
  const [openChoice, setOpenChoice] = useState<boolean | null>(null);
  const [quotes, setQuotes] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dateError, setDateError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const key = `${clientProfileUid}|${expectedStartDate ?? ""}`;
    getClientGuidelineTerms(clientProfileUid, controller.signal, expectedStartDate)
      .then((result) => setLoaded({ key, terms: result }))
      .catch(() => {
        if (!controller.signal.aborted) setLoaded({ key, terms: [] });
      });
    return () => controller.abort();
  }, [clientProfileUid, expectedStartDate]);

  const saveDate = async (value: string) => {
    if (!requestUid) return;
    setSaving(true);
    setDateError(null);
    try {
      const updated = await intakeApi.setExpectedStartDate(requestUid, value || null);
      onExpectedStartDateChange?.(updated.expectedStartDate ?? null);
    } catch {
      setDateError("Couldn't save the start date. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const startDate = requestUid ? (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-border px-4 py-2 text-xs text-ink/60">
      <label htmlFor={`start-${requestUid}`} className="font-semibold text-ink">
        Matter starts
      </label>
      <input
        id={`start-${requestUid}`}
        type="date"
        value={expectedStartDate ?? ""}
        disabled={saving}
        onChange={(event) => void saveDate(event.target.value)}
        className="rounded-lg border border-border bg-surface px-2 py-1 text-xs text-ink"
      />
      <span>
        {expectedStartDate
          ? expectedStartDate > new Date().toISOString().slice(0, 10)
            ? `Terms in force on ${formatDay(expectedStartDate)}`
            : "Date has passed, so today's terms apply"
          : "Not set, so today's terms apply"}
      </span>
      {dateError && <span role="alert" className="font-semibold text-ink">{dateError}</span>}
    </div>
  ) : null;

  if (terms === null) {
    return <div className={`h-14 animate-pulse rounded-2xl bg-field ${className}`} aria-busy="true" aria-label="Loading the client's guideline terms" />;
  }
  if (terms.length === 0) {
    return (
      <div className={`rounded-2xl border border-border bg-surface ${className}`}>
        <p className="px-4 py-3 text-xs text-ink/60">
          No published guideline is in force for this client
          {expectedStartDate ? ` on ${formatDay(expectedStartDate)}` : " today"}, so pricing is not checked against
          guideline terms.
        </p>
        {startDate}
      </div>
    );
  }

  // A short guideline reads at a glance, so it stays open; a long one starts collapsed behind its header.
  const open = openChoice ?? terms.length <= 3;
  const setOpen = (update: (value: boolean) => boolean) => setOpenChoice(update(open));

  return (
    <section aria-labelledby="intake-guideline-terms" className={`rounded-2xl border border-border bg-surface ${className}`}>
      <div className="flex items-center justify-between gap-3 px-4 py-2.5">
        <h2 id="intake-guideline-terms" className="min-w-0 truncate text-sm font-bold text-ink">
          Client guideline
          <span className="ml-2 font-medium text-ink/50">
            {terms.length} {terms.length === 1 ? "term" : "terms"}
          </span>
        </h2>
        <div className="flex shrink-0 items-center gap-3">
          {open && (
            <button type="button" onClick={() => setQuotes((value) => !value)} className="text-xs font-medium text-ink/55 underline-offset-2 hover:text-ink hover:underline">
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
      {startDate}
    </section>
  );
}

function formatDay(iso: string): string {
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
