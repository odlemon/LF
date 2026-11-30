/** The backend's check of a scenario fee against the fees of its comparable matters (in confidenceDrivers). */
export interface ComparableFeeCheck {
  position: "BELOW" | "WITHIN" | "ABOVE";
  scenarioFee: number;
  comparableMinFee: number;
  comparableMaxFee: number;
  comparableCount: number;
  note?: string;
}

/** The fee check when the scenario fee falls outside its comparables' range, otherwise null. */
export function comparableFeeWarning(rawDrivers: string | null | undefined): ComparableFeeCheck | null {
  if (!rawDrivers) return null;
  try {
    const check = (JSON.parse(rawDrivers) as { comparableFeeCheck?: ComparableFeeCheck } | null)?.comparableFeeCheck;
    if (!check || (check.position !== "BELOW" && check.position !== "ABOVE")) return null;
    return check;
  } catch {
    return null;
  }
}
