/**
 * One shared signal for "a client's AI standing changed" (restrict, lift, policy recorded). Everything on a page
 * that depends on the standing (banner, policy card, restriction card) listens and refetches, so none goes stale.
 * Any client's change triggers a refetch, because a parent's change can alter a child's inherited standing.
 */
export const AI_STANDING_CHANGED_EVENT = "lysp:ai-standing-changed";

export function notifyClientAiStandingChanged(clientProfileUid: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(AI_STANDING_CHANGED_EVENT, { detail: { clientProfileUid } }));
}

export function onClientAiStandingChanged(callback: () => void) {
  window.addEventListener(AI_STANDING_CHANGED_EVENT, callback);
  return () => window.removeEventListener(AI_STANDING_CHANGED_EVENT, callback);
}
