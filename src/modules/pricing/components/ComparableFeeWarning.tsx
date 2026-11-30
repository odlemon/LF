"use client";

import { comparableFeeWarning } from "../comparableFeeCheck";

function money(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString()}`;
  }
}

/** Says plainly when a scenario is priced outside the range its own comparable matters ran to. */
export function ComparableFeeWarning({ drivers, currency }: { drivers?: string | null; currency: string }) {
  const check = comparableFeeWarning(drivers);
  if (!check) return null;
  const below = check.position === "BELOW";
  return (
    <div role="alert" className="rounded-xl border border-ink/25 bg-field/60 px-4 py-3 text-sm text-ink">
      <p className="font-semibold">
        Priced {below ? "below every" : "above every"} comparable matter
      </p>
      <p className="mt-1 text-ink/70">
        This scenario is {money(check.scenarioFee, currency)}; its {check.comparableCount} comparables ran from{" "}
        {money(check.comparableMinFee, currency)} to {money(check.comparableMaxFee, currency)}.{" "}
        {below ? "Check the scope hours before approving." : "Check the scope and the rates before approving."}{" "}
        Confidence is capped while the fee sits outside that range.
      </p>
    </div>
  );
}
