/**
 * One shared signal for "a client's AI standing changed" (restrict, lift, policy recorded). Everything on a page
 * that depends on the standing (banner, policy card, restriction card) listens and refetches, so none goes stale.
 * Any client's change triggers a refetch, because a parent's change can alter a child's inherited standing.
 */
export const AI_STANDING_CHANGED_EVENT = "lysp:ai-standing-changed";

export function notifyClientAiStandingChanged(clientProfileUid: string, options?: { silent?: boolean; refusal?: boolean }) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(AI_STANDING_CHANGED_EVENT, { detail: { clientProfileUid, silent: options?.silent === true, refusal: options?.refusal === true } }),
  );
}

/** The callback learns whether the refetch is a quiet background re-check (focus / timer) rather than a real change. */
export function onClientAiStandingChanged(callback: (silent: boolean, refusal: boolean) => void) {
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<{ silent?: boolean; refusal?: boolean }>).detail;
    callback(detail?.silent === true, detail?.refusal === true);
  };
  window.addEventListener(AI_STANDING_CHANGED_EVENT, handler);
  return () => window.removeEventListener(AI_STANDING_CHANGED_EVENT, handler);
}

/** The gateway refused a call for policy reasons: the standing the page shows is stale, so every reader refetches now. */
export function reportAiPolicyRefusal(clientProfileUid: string | null | undefined) {
  notifyClientAiStandingChanged(clientProfileUid ?? "", { refusal: true });
}
