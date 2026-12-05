"use client";

import { useContext } from "react";
import { HiOutlineShieldCheck } from "react-icons/hi";
import { Button } from "@/components/ui/Button";
import { AuthContext } from "@/context/AuthContext";
import type { AiPolicyDeniedError } from "@/lib/api/modules/client-ai-policy.api";

/*
 * R10: shown in place of an error when the AI gateway declines a request because of the client's
 * AI policy. It is a decision the firm recorded, not a failure, so the tone is calm: what happened,
 * why, and the manual way forward.
 */

/** Window event a notice raises when it cannot call its surface's hook directly (detail: { surface }). */
export const AI_POLICY_MANUAL_EVENT = "lysp:ai-policy-manual";

const REASON_COPY: Record<AiPolicyDeniedError["reason"], { title: string; body: string }> = {
  POLICY_UNKNOWN: {
    title: "No AI policy on record for this client",
    body: "Until the client's position on AI is recorded, Lysp does not send its data to a model.",
  },
  POLICY_NOT_PERMITTED: {
    title: "This client has not permitted AI",
    body: "The client's recorded AI policy rules out AI processing of its data.",
  },
  PROVIDER_NOT_LOCAL: {
    title: "This client allows self-hosted AI only",
    body: "The active AI provider is not marked self-hosted, so it cannot be used for this client.",
  },
  HIERARCHY_UNRESOLVED: {
    title: "This client's group structure could not be resolved",
    body: "Lysp could not tell safely which parent policies apply, so AI is not used on this client's data. Check the client's parent links.",
  },
  CLIENT_RESTRICTED: {
    title: "This client is on the firm's restricted list",
    body: "The firm has restricted this client from all AI use, whatever its recorded policy says.",
  },
};

/** The headline wording of a reason, for "recorded earlier as" lines. */
export function reasonTitle(reason: AiPolicyDeniedError["reason"]): string {
  return (REASON_COPY[reason] ?? REASON_COPY.POLICY_UNKNOWN).title;
}

export function AiPolicyNotice({
  denial,
  manualPath,
  continueLabel = "Continue manually",
  onContinue,
  className = "",
  neutral = false,
  inheritedFromName,
  titleOverride,
  manualPermission,
  recordedEarlier,
}: {
  /** Permission the manual path needs; without it the button is replaced by a short line. */
  manualPermission?: string;
  /** Small muted note: what the saved refusal said when it differs from the live reason. */
  recordedEarlier?: string | null;
  /** Replaces the headline, for a standing the gateway has not refused yet. */
  titleOverride?: string;
  /** Set when the block comes from a parent client's policy. */
  inheritedFromName?: string | null;
  denial: AiPolicyDeniedError;
  /** One sentence on what to do by hand, in this surface's terms. */
  manualPath: string;
  continueLabel?: string;
  onContinue?: () => void;
  className?: string;
  /** For the client portal: no firm-internal policy wording, one neutral sentence. */
  neutral?: boolean;
}) {
  const auth = useContext(AuthContext);
  const lacksManualPermission = Boolean(onContinue && manualPermission && !(auth?.user?.permissions ?? []).includes(manualPermission));
  const base = REASON_COPY[denial.reason] ?? REASON_COPY.POLICY_UNKNOWN;
  const copy = titleOverride
    ? { title: titleOverride, body: "" }
    : neutral
    ? { title: "AI assistance isn't available for this proposal.", body: "Please contact the firm." }
    : inheritedFromName
      ? denial.reason === "CLIENT_RESTRICTED"
        ? { title: `${inheritedFromName} is on the firm's restricted list, so AI is off for this client`, body: "The firm has restricted AI use for that client, and this client follows it, whatever its own recorded policy says." }
        : { title: base.title, body: `The AI policy of ${inheritedFromName} applies to this client, so AI is off for it.` }
      : base;
  return (
    <div
      role="status"
      className={`min-w-0 rounded-[2rem] border border-border/70 bg-surface p-4 shadow-sm sm:p-5 ${className}`}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-field text-ink/70">
          <HiOutlineShieldCheck className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink/60">{neutral ? "AI assistance" : "Client AI policy"}</p>
          <p className="mt-1 text-sm font-bold text-ink">{copy.title}</p>
          <p className="mt-1 text-xs leading-5 text-ink/60">
            {neutral ? copy.body : `${copy.body} ${manualPath}`}
          </p>
          {recordedEarlier && <p className="mt-1 text-[11px] text-ink/50">Recorded earlier as: {recordedEarlier}</p>}
          {lacksManualPermission && (
            <p className="mt-3 text-xs text-ink/60">Ask a team member with request edit access to build the scope by hand.</p>
          )}
          {onContinue && !lacksManualPermission && (
            <div className="mt-3">
              <Button variant="secondary" onClick={onContinue}>
                {continueLabel}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
