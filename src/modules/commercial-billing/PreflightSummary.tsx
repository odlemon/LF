import { helpClassName, labelClassName } from "./billing-ui";
import type { CheckSummary } from "./preflight.types";

export function PreflightSummary({ summary }: { summary: CheckSummary }) {
  const groups = [
    { label: "Activity", items: [["Invoices checked", summary.invoicesChecked], ["Checks run, including revisions", summary.checksRun]] },
    { label: "Current check verdicts", items: [["Hold", summary.currentHolds], ["Review", summary.currentReviews], ["Ready", summary.currentReady]] },
    { label: "Recorded invoice outcomes", items: [["Invoices accepted", summary.invoicesAccepted], ["Invoices rejected", summary.invoicesRejected], ["Invoices with payments recorded", summary.invoicesWithPayments]] },
  ] as const;

  return <>
    <div className="grid gap-4 md:grid-cols-3">
      {groups.map((group) => <div key={group.label} className="rounded-2xl border border-border bg-field/40 p-4">
        <h3 className={labelClassName}>{group.label}</h3>
        <dl className="mt-3 divide-y divide-border text-sm">{group.items.map(([label, count]) => <div key={label} className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0"><dt className="text-ink/70">{label}</dt><dd className="text-base font-bold tabular-nums text-ink">{typeof count === "number" ? count.toLocaleString() : "Unavailable"}</dd></div>)}</dl>
      </div>)}
    </div>
    <p className={helpClassName}>Outcome counts reflect recorded events on any revision; an outcome that was later corrected is not counted. A payment record may be partial and does not by itself mean the invoice is fully paid.</p>
  </>;
}
