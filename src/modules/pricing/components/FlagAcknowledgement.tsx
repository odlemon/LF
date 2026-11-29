"use client";

import { useId, useState } from "react";
import {
  acknowledgeFrontDoorFlag,
  type FrontDoorFlagAcknowledgement,
  type FrontDoorPolicyFlag,
} from "@/lib/api/modules/front-door.api";
import { ActionError, Button, focusRingClassName, useBillingAction } from "@/modules/commercial-billing/billing-ui";
import { PersonName } from "@/modules/commercial-billing/PersonName";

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
}: {
  requestUid: string;
  flag: FrontDoorPolicyFlag;
  acknowledgement: FrontDoorFlagAcknowledgement | undefined;
  onAcknowledged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const { busy, error, run } = useBillingAction();
  const fieldId = useId();

  if (!flag.acknowledgementRequired) return null;

  if (acknowledgement) {
    return (
      <div className="mt-3 rounded-xl border border-ink/15 bg-surface px-3 py-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">
          {acknowledgement.decision === "ACCEPTED_ADJUSTMENT" ? "Adjustment kept" : "Proceeding"} ·{" "}
          <PersonName uid={acknowledgement.acknowledgedBy} /> ·{" "}
          {new Date(acknowledgement.acknowledgedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
        </p>
        <p className="mt-1 break-words text-xs leading-5 text-ink">{acknowledgement.reason}</p>
      </div>
    );
  }

  const automatic = flag.code === "RATE_LOWERED_TO_CAP" || flag.code === "GRADE_SUBSTITUTED";
  const trimmed = reason.trim();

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
        placeholder={automatic ? "e.g. Client confirmed the cap applies to this matter" : "e.g. GC will approve the fee before work starts"}
      />
      <ActionError message={error} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy} disabled={busy || trimmed.length < 3}>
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
  return acknowledgements?.find((ack) => ack.flagKey === flag.key && ack.scenarioUid === flag.scenarioUid);
}
