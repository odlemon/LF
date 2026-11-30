import type { BillingRoute } from "./preflight.types";

/**
 * Help text for the Billing route field, for the route actually selected. It used to say
 * "Unknown is recorded explicitly" whatever was chosen.
 */
export function billingRouteHelp(route: BillingRoute, scope: "single" | "batch"): string {
  const prefix = scope === "batch" ? "Applies to every file. " : "";
  switch (route) {
    case "EBILLING":
      return `${prefix}Name the e-billing platform; coverage is checked against that platform's rules and identifiers.`;
    case "MANUAL":
      return `${prefix}Submitted by hand to the client: no platform-specific checks apply.`;
    default:
      return `${prefix}Recorded as unknown until someone verifies how this client is billed. Choose a route if you know it.`;
  }
}
