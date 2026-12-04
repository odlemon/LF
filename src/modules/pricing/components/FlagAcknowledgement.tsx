"use client";

import { useId, useState } from "react";
import {
  acknowledgeFrontDoorFlag,
  type FrontDoorFlagAcknowledgement,
  type FrontDoorPolicyFlag,
} from "@/lib/api/modules/front-door.api";
import { ActionError, Button, focusRingClassName, useBillingAction } from "@/modules/commercial-billing/billing-ui";
import { PersonName } from "@/modules/commercial-billing/PersonName";
import { useAuth } from "@/hooks/useAuth";
import { PERMISSIONS, hasPermission } from "@/lib/utils/permissions";
import { formatDate as sharedFormatDate } from "@/lib/utils/format";

/**
 * PTP-1.7 / 1.8: a non-blocking flag must be read and acknowledged, with a reason, before the scenario is sent.
 * For an adjustment Lysp made itself the acknowledgement keeps the adjustment; for a warning it sends the
 * scenario as it stands. Blockers are never acknowledged here: they are fixed.
 */
export function FlagAcknowledgementControl({
  requestUid,
  flag,
  acknowledgement,
  onAcknowledged,
  compact = false,
}: {
  requestUid: string;
  flag: FrontDoorPolicyFlag;
  acknowledgement: FrontDoorFlagAcknowledgement | undefined;
  onAcknowledged: () => void;
  /** Inside a group that already says "acknowledge before sending": show the action alone, not the sentence. */
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const { busy, error, run } = useBillingAction();
  const fieldId = useId();
  const { user } = useAuth();
  // Mirrors the server: whoever sends the rates or edits the scenario acknowledges. A reader sees the flag is
  // pending but is not offered a control the server would refuse.
  const permissions = user?.permissions ?? [];
  const canAcknowledge =
    hasPermission(permissions, PERMISSIONS.SCENARIO_UPDATE) || hasPermission(permissions, PERMISSIONS.NEGOTIATION_CREATE);

  if (!flag.acknowledgementRequired) return null;

  if (acknowledgement) {
    return (
      <div className="mt-3 rounded-xl border border-ink/15 bg-surface px-3 py-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">
          {acknowledgement.decision === "ACCEPTED_ADJUSTMENT" ? "Adjustment kept" : "Proceeding"} ·{" "}
          <PersonName uid={acknowledgement.acknowledgedBy} /> ·{" "}
          {sharedFormatDate(new Date(acknowledgement.acknowledgedAt))}
        </p>
        <p className="mt-1 break-words text-xs leading-5 text-ink">{acknowledgement.reason}</p>
      </div>
    );
  }

  const automatic = flag.code === "RATE_LOWERED_TO_CAP" || flag.code === "GRADE_SUBSTITUTED";
  const trimmed = reason.trim();

  if (!canAcknowledge) {
    return (
      <p className="mt-3 text-xs font-semibold text-ink">
        {compact
          ? "The partner sending the rates records this, with a reason."
          : "Needs acknowledgement before sending. The partner sending the rates records it, with a reason."}
      </p>
    );
  }

  if (!open && compact) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`mt-2.5 inline-flex items-center rounded-full border border-ink/25 bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-ink hover:bg-ink hover:text-surface ${focusRingClassName}`}
      >
        {automatic ? "Keep adjustment…" : "Acknowledge…"}
      </button>
    );
  }

  if (!open) {
    return (
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold text-ink">Needs acknowledgement before sending</span>
        <Button variant="secondary" onClick={() => setOpen(true)}>
          {automatic ? "Keep adjustment" : "Acknowledge"}
        </Button>
      </div>
    );
  }

  return (
    <form
      className="mt-3 space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        void run(async () => {
          await acknowledgeFrontDoorFlag(requestUid, { scenarioUid: flag.scenarioUid, flagKey: flag.key, reason: trimmed });
          setOpen(false);
          setReason("");
          onAcknowledged();
        });
      }}
    >
      <label htmlFor={fieldId} className="block pl-1 text-[10px] font-bold uppercase tracking-wider text-ink/60">
        {automatic ? "Why keep this adjustment" : "Why send as it stands"}
      </label>
      <textarea
        id={fieldId}
        required
        minLength={3}
        maxLength={2000}
        rows={2}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        className={`w-full rounded-xl border border-border bg-surface p-3 text-sm text-ink ${focusRingClassName}`}
        placeholder={automatic ? "e.g. Client confirmed the cap applies to this matter" : "e.g. Client agreed the fee level by email on 3 March"}
      />
      {trimmed.length > 0 && (trimmed.length < 8 || trimmed.split(/\s+/).length < 2) && (
        <p className="pl-1 text-[11px] text-ink/60">Write a short sentence: who agreed it, or why it stands.</p>
      )}
      <ActionError message={error} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy} disabled={busy || trimmed.length < 8 || trimmed.split(/\s+/).length < 2}>
          Record acknowledgement
        </Button>
        <Button variant="secondary" onClick={() => setOpen(false)} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function acknowledgementFor(
  flag: FrontDoorPolicyFlag,
  acknowledgements: FrontDoorFlagAcknowledgement[] | undefined,
): FrontDoorFlagAcknowledgement | undefined {
  // An ADJUSTED record means the user's edit cleared this flag; if the same flag is raised again it is not acknowledged.
  return acknowledgements?.find(
    (ack) => ack.flagKey === flag.key && ack.scenarioUid === flag.scenarioUid && ack.decision !== "ADJUSTED" && ack.decision !== "REVERSED",
  );
}
