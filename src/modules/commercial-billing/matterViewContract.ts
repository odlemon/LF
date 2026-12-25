export interface MatterFinancials {
  currency: string;
  clientReductions: number;
  writeDowns: number;
  writeOffs: number;
  unclassifiedReductions: number;
  rejectionEvents: number;
}

/** The current Matter View API always returns an array, including when the matter has no adjustments. */
export function requireMatterFinancials(value: unknown): MatterFinancials[] {
  if (!Array.isArray(value)) {
    throw new Error("Matter totals were missing from the server response. Refresh and try again.");
  }
  return value as MatterFinancials[];
}
