/** The backend's check of a scenario fee against the fees of its comparable matters (in confidenceDrivers). */
export interface ComparableFeeCheck {
  position: "BELOW" | "WITHIN" | "ABOVE";
  scenarioFee: number;
  comparableMinFee: number;
  comparableMaxFee: number;
  comparableCount: number;
  note?: string;
  /** The currency the range is in: only comparables in the scenario's own currency are used, never converted. */
  currency?: string;
  /** Comparables left out because their fee is in another currency. */
  otherCurrencyLeftOut?: number;
}

/** The fee check when the scenario fee falls outside its comparables' range, otherwise null. */
export function comparableFeeWarning(
  rawDrivers: string | null | undefined,
  currentFee?: number | null,
): ComparableFeeCheck | null {
  if (!rawDrivers) return null;
  try {
    const stored = (JSON.parse(rawDrivers) as { comparableFeeCheck?: ComparableFeeCheck } | null)?.comparableFeeCheck;
    if (!stored) return null;
    // The check was taken when the scenario was built; after edits, place today's fee against the same range.
    const fee = typeof currentFee === "number" && currentFee > 0 ? currentFee : stored.scenarioFee;
    const position: ComparableFeeCheck["position"] =
      fee < stored.comparableMinFee ? "BELOW" : fee > stored.comparableMaxFee ? "ABOVE" : "WITHIN";
    const check = { ...stored, scenarioFee: fee, position };
    if (check.position !== "BELOW" && check.position !== "ABOVE") return null;
    return check;
  } catch {
    return null;
  }
}
