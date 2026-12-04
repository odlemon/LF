"use client";

import { useEffect, useState } from "react";
import { getClientAiStanding } from "@/lib/api/modules/restricted-clients.api";
import { onClientAiStandingChanged } from "@/lib/api/modules/ai-standing-events";
import { aiConfigApi } from "@/lib/api/modules/aiconfig.api";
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
  const [state, setState] = useState<{ uid: string; standing: ClientAiStanding | null; selfHostedAvailable: boolean | null } | null>(null);
  const [refresh, setRefresh] = useState(0);
  // Restrict, lift and record-policy actions anywhere on the page refetch every reader of the standing.
  useEffect(() => onClientAiStandingChanged(() => setRefresh((n) => n + 1)), []);
  useEffect(() => {
    if (!clientProfileUid) return;
    const controller = new AbortController();
    (async () => {
      try {
        const standing = await getClientAiStanding(clientProfileUid, controller.signal);
        let selfHostedAvailable: boolean | null = null;
        if (standing.aiUse === "LOCAL_ONLY") {
          // The standing does not say whether the active provider is self-hosted, so ask for it.
          selfHostedAvailable = await aiConfigApi.getActiveProvider().then((p) => Boolean(p?.selfHosted), () => null);
        }
        if (!controller.signal.aborted) setState({ uid: clientProfileUid, standing, selfHostedAvailable });
      } catch {
        if (!controller.signal.aborted) setState({ uid: clientProfileUid, standing: null, selfHostedAvailable: null });
      }
    })();
    return () => controller.abort();
  }, [clientProfileUid, refresh]);
  const current = clientProfileUid && state?.uid === clientProfileUid ? state : null;
  return {
    loading: Boolean(clientProfileUid) && current === null,
    standing: current?.standing ?? null,
    /** True when the standing is self-hosted-only and the active provider is known not to be self-hosted. */
    selfHostedMissing: current?.standing?.aiUse === "LOCAL_ONLY" && current.selfHostedAvailable === false,
  };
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
  const { loading, standing, selfHostedMissing } = useClientAiStanding(clientProfileUid);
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
  if (selfHostedMissing) {
    const denial: AiPolicyDeniedError = {
      code: "AI_POLICY_DENIED",
      message: "",
      reason: "PROVIDER_NOT_LOCAL",
      policy: standing.policy,
      fallback: "MANUAL",
      clientProfileUid,
    };
    return (
      <div className={className}>
        <AiPolicyNotice
          denial={denial}
          manualPath={manualPath}
          inheritedFromName={null}
          continueLabel="Scope manually"
          onContinue={manualSurface
            ? () => window.dispatchEvent(new CustomEvent(AI_POLICY_MANUAL_EVENT, { detail: { surface: manualSurface } }))
            : undefined}
          titleOverride="AI is limited to self-hosted models for this client, and no self-hosted model is configured, so AI is off."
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
