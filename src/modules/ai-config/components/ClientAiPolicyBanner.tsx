"use client";

import { useEffect, useState } from "react";
import { getClientAiStanding } from "@/lib/api/modules/restricted-clients.api";
import type { ClientAiStanding } from "@/lib/api/modules/restricted-clients.api";
import type { AiPolicyDeniedError } from "@/lib/api/modules/client-ai-policy.api";
import { AiPolicyNotice, AI_POLICY_MANUAL_EVENT } from "./AiPolicyNotice";

/*
 * Item 2 of the acceptance test: the client's AI policy is shown before anything is typed, on the surface
 * that would otherwise send the client's brief to a model. A blocked client gets the reason and the manual way
 * forward at once, instead of a refusal after the first message.
 */

const REASON: Record<NonNullable<ClientAiStanding["blockedBy"]>, AiPolicyDeniedError["reason"]> = {
  RESTRICTED: "CLIENT_RESTRICTED",
  NOT_PERMITTED: "POLICY_NOT_PERMITTED",
  UNKNOWN: "POLICY_UNKNOWN",
};

/** What the standing means for a request, or null while it is unread. */
export function useClientAiStanding(clientProfileUid: string | null | undefined) {
  const [state, setState] = useState<{ uid: string; standing: ClientAiStanding | null } | null>(null);
  useEffect(() => {
    if (!clientProfileUid) return;
    const controller = new AbortController();
    getClientAiStanding(clientProfileUid, controller.signal)
      .then((standing) => setState({ uid: clientProfileUid, standing }))
      .catch(() => { if (!controller.signal.aborted) setState({ uid: clientProfileUid, standing: null }); });
    return () => controller.abort();
  }, [clientProfileUid]);
  const current = clientProfileUid && state?.uid === clientProfileUid ? state : null;
  return { loading: Boolean(clientProfileUid) && current === null, standing: current?.standing ?? null };
}

/** The parent client a policy is inherited from, when the backend says so. */
export function inheritedFromLabel(standing: ClientAiStanding | null): string | null {
  if (!standing) return null;
  const name = standing.inheritedFromName?.trim();
  if (name) return name;
  return standing.inheritedFrom || standing.inherited ? "a parent client" : null;
}

export function isAiBlocked(standing: ClientAiStanding | null): boolean {
  return standing?.aiUse === "BLOCKED";
}

/**
 * The policy line for a client. Blocked: the notice with the reason, plus "Scope manually" when
 * {@code manualSurface} names a surface that handles AI_POLICY_MANUAL_EVENT. Allowed or self-hosted only: one quiet line.
 */
export function ClientAiPolicyBanner({
  clientProfileUid,
  manualSurface,
  manualPath,
  className = "",
}: {
  clientProfileUid: string | null | undefined;
  manualSurface?: string;
  manualPath: string;
  className?: string;
}) {
  const { loading, standing } = useClientAiStanding(clientProfileUid);
  if (!clientProfileUid) return null;
  if (loading) return <div className={`h-14 animate-pulse rounded-2xl bg-field ${className}`} aria-hidden="true" />;
  if (!standing) return null;
  const inherited = inheritedFromLabel(standing);
  if (standing.aiUse === "BLOCKED") {
    const denial: AiPolicyDeniedError = {
      code: "AI_POLICY_DENIED",
      message: "",
      reason: REASON[standing.blockedBy ?? "UNKNOWN"],
      policy: standing.policy,
      fallback: "MANUAL",
      clientProfileUid,
    };
    return (
      <div className={className}>
        <AiPolicyNotice
          denial={denial}
          manualPath={manualPath}
          inheritedFromName={inherited}
          continueLabel="Scope manually"
          onContinue={manualSurface
            ? () => window.dispatchEvent(new CustomEvent(AI_POLICY_MANUAL_EVENT, { detail: { surface: manualSurface } }))
            : undefined}
        />
        {inherited && <InheritedPill name={inherited} />}
      </div>
    );
  }
  return (
    <p className={`text-xs text-ink/60 ${className}`} role="status">
      <span className="font-semibold text-ink/80">Client AI policy:</span>{" "}
      {standing.aiUse === "LOCAL_ONLY"
        ? "only a model the firm has marked self-hosted may be used for this client."
        : "AI may be used for this client."}
      {inherited && <InheritedPill name={inherited} />}
    </p>
  );
}

function InheritedPill({ name }: { name: string }) {
  return (
    <span className="ml-1 mt-2 inline-flex items-center rounded-full border border-border bg-field px-2.5 py-0.5 text-[11px] font-semibold text-ink/70">
      Inherited from {name}
    </span>
  );
}
