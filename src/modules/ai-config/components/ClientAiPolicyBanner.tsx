"use client";

import { useEffect, useState } from "react";
import { getClientAiStanding } from "@/lib/api/modules/restricted-clients.api";
import { notifyClientAiStandingChanged, onClientAiStandingChanged } from "@/lib/api/modules/ai-standing-events";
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
  HOSTED_PROVIDER: "PROVIDER_NOT_LOCAL",
};

/** The notice a live blocked standing should show (reason, inherited parent, wording), or null when AI is allowed. */
export function liveDenialFromStanding(
  standing: ClientAiStanding | null,
  selfHostedMissing: boolean,
  clientProfileUid: string,
): { denial: AiPolicyDeniedError; inheritedFromName: string | null; titleOverride?: string } | null {
  if (!standing) return null;
  if (standing.aiUse === "BLOCKED" && !selfHostedMissing) {
    return {
      denial: {
        code: "AI_POLICY_DENIED",
        message: "",
        reason: REASON[standing.blockedBy ?? "UNKNOWN"],
        policy: standing.policy,
        fallback: "MANUAL",
        clientProfileUid,
      },
      inheritedFromName: inheritedFromLabel(standing),
    };
  }
  if (selfHostedMissing) {
    return {
      denial: {
        code: "AI_POLICY_DENIED",
        message: "",
        reason: "PROVIDER_NOT_LOCAL",
        policy: standing.policy,
        fallback: "MANUAL",
        clientProfileUid,
      },
      inheritedFromName: null,
      titleOverride:
        "AI is limited to self-hosted models for this client, and no self-hosted model is configured, so AI is off.",
    };
  }
  return null;
}

/** What the standing means for a request, or null while it is unread. */
export function useClientAiStanding(clientProfileUid: string | null | undefined) {
  const [state, setState] = useState<{ uid: string; standing: ClientAiStanding | null; fetchedAt: number } | null>(null);
  const [refresh, setRefresh] = useState(0);
  // True from a (non-silent) standing-changed signal until the refetch lands: readers must not trust the old value.
  const [refreshing, setRefreshing] = useState(false);
  // Set the instant an AI_POLICY_DENIED refusal arrives, cleared only when a fresh standing has been read.
  const [refusedPending, setRefusedPending] = useState(false);
  // Restrict, lift, record-policy and refusal signals anywhere on the page refetch every reader of the standing.
  useEffect(
    () =>
      onClientAiStandingChanged((silent, refusal) => {
        if (!silent) setRefreshing(true);
        // A refusal proves AI is blocked right now: hold that until a fresh standing lands.
        if (refusal) setRefusedPending(true);
        setRefresh((n) => n + 1);
      }),
    [],
  );
  useEffect(() => {
    if (!clientProfileUid) return;
    const controller = new AbortController();
    (async () => {
      try {
        const standing = await getClientAiStanding(clientProfileUid, controller.signal);
        if (!controller.signal.aborted) setState({ uid: clientProfileUid, standing, fetchedAt: Date.now() });
      } catch {
        if (!controller.signal.aborted) setState({ uid: clientProfileUid, standing: null, fetchedAt: Date.now() });
      } finally {
        if (!controller.signal.aborted) {
          setRefreshing(false);
          setRefusedPending(false);
        }
      }
    })();
    return () => controller.abort();
  }, [clientProfileUid, refresh]);
  const current = clientProfileUid && state?.uid === clientProfileUid ? state : null;
  return {
    loading: Boolean(clientProfileUid) && current === null,
    /** A signalled change is being re-read; the standing shown is the previous one. */
    refreshing,
    /** A policy refusal arrived and the standing has not been re-read yet: AI is blocked whatever the old standing says. */
    refusedPending,
    standing: current?.standing ?? null,
    /** When the standing was last read (ms epoch), or null while unread. */
    fetchedAt: current?.fetchedAt ?? null,
    /** True when the client is self-hosted only and the active provider is hosted: the standing says so for every role. */
    selfHostedMissing: current?.standing?.blockedByHostedProvider === true,
  };
}

/** Re-reads the standing on focus, tab becoming visible and every {@code intervalMs}, so a policy changed elsewhere shows without a reload. */
export function useClientAiStandingWatch(clientProfileUid: string | null | undefined, intervalMs = 60_000) {
  useEffect(() => {
    if (!clientProfileUid) return;
    let last = Date.now();
    const recheck = () => {
      if (document.visibilityState === "hidden") return;
      if (Date.now() - last < 5_000) return;
      last = Date.now();
      notifyClientAiStandingChanged(clientProfileUid, { silent: true });
    };
    const timer = window.setInterval(recheck, intervalMs);
    window.addEventListener("focus", recheck);
    document.addEventListener("visibilitychange", recheck);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", recheck);
      document.removeEventListener("visibilitychange", recheck);
    };
  }, [clientProfileUid, intervalMs]);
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
  manualPermission,
  className = "",
}: {
  manualPermission?: string;
  clientProfileUid: string | null | undefined;
  manualSurface?: string;
  manualPath: string;
  className?: string;
}) {
  const { loading, standing, selfHostedMissing, refusedPending } = useClientAiStanding(clientProfileUid);
  if (!clientProfileUid) return null;
  if (loading || refusedPending) return <div className={`h-14 animate-pulse rounded-2xl bg-field ${className}`} aria-hidden="true" />;
  if (!standing) return null;
  const inherited = inheritedFromLabel(standing);
  if (standing.aiUse === "BLOCKED" && !selfHostedMissing) {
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
          manualPermission={manualPermission}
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
          manualPermission={manualPermission}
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
