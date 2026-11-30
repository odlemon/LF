import { isAwaitingDecision, type PricingScenario } from "./types.ts";

type ReviewScenario = Pick<PricingScenario, "id" | "status" | "preferred" | "currentStageApproverPermission">;

/** The scenario a reviewer opens: the one named in ?review=, else the preferred one, else the first awaiting a decision. */
export function reviewTarget<T extends Partial<ReviewScenario> & Pick<ReviewScenario, "id" | "status">>(
  scenarios: T[],
  reviewUid: string | null,
): T | undefined {
  return (
    (reviewUid ? scenarios.find((s) => s.id === reviewUid) : undefined) ??
    scenarios.find((s) => s.preferred) ??
    scenarios.find((s) => isAwaitingDecision(s.status)) ??
    scenarios[0]
  );
}

/**
 * Whether the page opens the decision view (Approve / Reject / Return) rather than the editing workspace.
 * A partner who is not an admin always reviews. Anyone else who is not an admin reviews when the scenario waits
 * at a stage whose approver permission they hold, so Finance gets the decision controls at the Finance stage.
 */
export function opensReviewView(
  roles: string[],
  permissions: string[],
  scenario: Partial<ReviewScenario> | undefined,
): boolean {
  if (roles.includes("SUPER_ADMIN") || roles.includes("ADMIN")) return false;
  if (roles.includes("PARTNER")) return true;
  const required = scenario?.currentStageApproverPermission;
  return !!scenario && isAwaitingDecision(scenario.status) && !!required && permissions.includes(required);
}

/** Who a scenario is with: the stage name ("Finance") after the first stage, the assigned partner at the first. */
export function stageOwnerLabel(
  scenario: Pick<PricingScenario, "currentStageSequence" | "currentStageName" | "assignedPartnerName">,
): string | null {
  if ((scenario.currentStageSequence ?? 1) > 1 && scenario.currentStageName) return scenario.currentStageName;
  return scenario.assignedPartnerName ?? null;
}
