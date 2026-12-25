import type { StandingException } from "./preflight.types";

export type StandingExceptionLifecycle = "EFFECTIVE" | "SCHEDULED" | "EXPIRED" | "REVOKED";

export const STANDING_EXCEPTION_LIFECYCLE_LABELS: Record<StandingExceptionLifecycle, string> = {
  EFFECTIVE: "Currently effective",
  SCHEDULED: "Scheduled",
  EXPIRED: "Expired",
  REVOKED: "Revoked",
};

/**
 * REQ-095: separate the stored ACTIVE/REVOKED state from the period. An ACTIVE record can be scheduled
 * for a later start or already expired; only an effective one accepts findings on a new check.
 * Calendar dates are ISO YYYY-MM-DD, so string order matches date order.
 */
export function standingExceptionLifecycle(
  exception: Pick<StandingException, "status" | "effectiveFrom" | "effectiveTo">,
  today: string,
): StandingExceptionLifecycle {
  if (exception.status === "REVOKED") return "REVOKED";
  if (exception.effectiveTo < today) return "EXPIRED";
  if (exception.effectiveFrom > today) return "SCHEDULED";
  return "EFFECTIVE";
}
