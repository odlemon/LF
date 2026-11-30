"use client";

import { useEffect, useState } from "react";
import { PortalAtmosphere, PortalPageHeader } from "@/modules/client-portal/PortalChrome";
import { formatMoney, getPortalRates } from "@/lib/api/modules/clientApprovals.api";
import type { PortalGrade, PortalRates } from "@/lib/api/modules/clientApprovals.api";
import { formatDate } from "@/lib/utils/format";
import { formatDate as fmtDate } from "@/lib/utils/format";

/** A grade's name and seniority from the firm's levels; a key that is already a name, or unknown, is kept as is. */
function gradeOrder(grades: PortalGrade[]) {
  const byCode = new Map(grades.map((grade, index) => [grade.code.toUpperCase(), { name: grade.name, index }]));
  const byName = new Map(grades.map((grade, index) => [grade.name.toUpperCase(), index]));
  const name = (key: string) => byCode.get(key.toUpperCase())?.name ?? key;
  const rank = (key: string) => byCode.get(key.toUpperCase())?.index ?? byName.get(key.toUpperCase()) ?? grades.length;
  return { name, sort: (a: string, b: string) => rank(a) - rank(b) || name(a).localeCompare(name(b)) };
}

const card = "min-w-0 rounded-[2rem] border border-border/70 bg-surface p-5 sm:p-6";
const label = "text-[10px] font-bold uppercase tracking-[0.12em] text-ink/60";

export default function PortalRatesPage() {
  const [data, setData] = useState<PortalRates>();
  const [error, setError] = useState<string>();
  const grades = gradeOrder(data?.grades ?? []);

  useEffect(() => {
    getPortalRates().then(setData, () => setError("Your agreed rates could not be loaded."));
  }, []);

  return (
    <PortalAtmosphere>
      <div className="mx-auto w-full min-w-0 max-w-5xl space-y-6 px-4 py-6 sm:px-8 sm:py-8">
        <PortalPageHeader eyebrow="Rates & team" title="Your agreed team and rates"
          description="The active agreements your firm bills against, for you and your group entities. Bills are checked against these terms." />
        {error && <p className="text-sm text-red-600">{error}</p>}
        {!data && !error && <div className="h-40 animate-pulse rounded-[2rem] bg-field" />}
        {data?.agreements.length === 0 && (
          <section className={card}><p className="text-sm text-ink/60">No active agreements are recorded for your account yet.</p></section>
        )}
        {data?.agreements.map((a) => (
          <section key={a.agreementUid} className={card}>
            <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
              <div className="min-w-0">
                <p className={label}>{a.clientName ?? "Your organisation"}</p>
                <h2 className="mt-1 truncate text-base font-semibold text-ink">
                  {a.matterReference ? `Matter ${a.matterReference}` : "All matters"} · {a.currency}
                </h2>
              </div>
              <p className="text-xs tabular-nums text-ink/60">
                {a.effectiveFrom ? `From ${fmtDate(a.effectiveFrom)}` : "No start date"}{a.effectiveTo ? ` to ${fmtDate(a.effectiveTo)}` : " · no end date"} · v{a.version}
              </p>
            </div>
            {Object.keys(a.gradeRates).length > 0 && (
              <div className="mt-5">
                <p className={label}>Rates by grade</p>
                <ul className="mt-2 grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
                  {Object.entries(a.gradeRates).sort(([x], [y]) => grades.sort(x, y)).map(([grade, rate]) => (
                    <li key={grade} className="flex min-w-0 justify-between gap-3 rounded-2xl bg-field/60 px-4 py-2 text-sm">
                      <span className="truncate text-ink">{grades.name(grade)}</span>
                      <span className="font-semibold tabular-nums text-ink">{formatMoney(rate, a.currency)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {a.team.length > 0 && (
              <div className="mt-5">
                <p className={label}>Approved team</p>
                <ul className="mt-2 flex min-w-0 flex-col divide-y divide-border">
                  {a.team.map((t) => (
                    <li key={`${t.timekeeperId}-${t.effectiveFrom}`}
                      className="flex min-w-0 flex-wrap items-baseline justify-between gap-2 py-2 text-sm">
                      <span className="min-w-0 truncate">
                        <span className="font-semibold text-ink">{t.name ?? t.timekeeperId}</span>
                        {t.grade && <span className="text-ink/60"> · {grades.name(t.grade)}</span>}
                      </span>
                      <span className="tabular-nums text-ink/70">
                        {t.agreedRate != null
                          ? formatMoney(t.agreedRate, a.currency)
                          : t.grade && a.gradeRates[t.grade] != null
                            ? `${formatMoney(a.gradeRates[t.grade], a.currency)} grade rate`
                            : "Grade rate"}
                        {t.effectiveTo ? ` · until ${formatDate(t.effectiveTo)}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {a.terms.length > 0 && (
              <div className="mt-5">
                <p className={label}>Discounts and overrides</p>
                <ul className="mt-2 flex min-w-0 flex-col gap-1 text-sm text-ink/80">
                  {a.terms.map((t, i) => (
                    <li key={i} className="break-words tabular-nums">
                      {t.termType === "DISCOUNT" ? `${t.discountPercent}% discount` : `Rate ${formatMoney(t.rate, a.currency)}`}
                      {" for "}{t.subjectType === "ALL" ? "all grades" : t.subjectType === "GRADE" && t.subject ? grades.name(t.subject) : t.subject} · from {formatDate(t.effectiveFrom)}
                      {t.effectiveTo ? ` to ${formatDate(t.effectiveTo)}` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        ))}
      </div>
    </PortalAtmosphere>
  );
}
