/**
 * What the Outstanding column shows for one invoice. The register never sends a negative outstanding amount:
 * money received above the total arrives as creditAmount and is shown as a credit, not as "-£800.00".
 */
export type OutstandingDisplay = { label: "Outstanding" | "Credit"; amount: string | null };

export function outstandingDisplay(outstandingAmount: string | null, creditAmount: string | null | undefined): OutstandingDisplay {
  if (creditAmount != null && Number(creditAmount) > 0) return { label: "Credit", amount: creditAmount };
  if (outstandingAmount != null && Number(outstandingAmount) < 0) {
    return { label: "Credit", amount: String(-Number(outstandingAmount)) };
  }
  return { label: "Outstanding", amount: outstandingAmount };
}
