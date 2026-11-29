"use client";

import { useEffect, useState } from "react";
import {
  getFrontDoor,
  type FrontDoorFlagAcknowledgement,
  type FrontDoorPolicyFlag,
} from "@/lib/api/modules/front-door.api";
import { FLAG_LABELS, SEVERITY_LABELS } from "./policyFlagLabels";
import { FlagAcknowledgementControl, acknowledgementFor } from "./FlagAcknowledgement";

/**
 * The client's terms checked against one scenario, as the front door computes them: shown where the scenario is
 * reviewed before it is sent. Blockers stop the send. Every other flag, including an adjustment Lysp made itself to
 * fit the client's terms, must be acknowledged with a reason before the send (PTP-1.7, 1.8).
 * Hidden when there is nothing to show or the viewer cannot read the front door.
 */
export function ScenarioPolicyFlags({
  requestUid,
  scenarioUid,
  refreshKey,
}: {
  requestUid: string;
  scenarioUid: string;
  refreshKey?: string | number | null;
}) {
  const [flags, setFlags] = useState<FrontDoorPolicyFlag[] | null>(null);
  const [acks, setAcks] = useState<FrontDoorFlagAcknowledgement[]>([]);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getFrontDoor(requestUid, controller.signal)
      .then((view) => {
        setFlags(view.policyFlags.filter((flag) => flag.scenarioUid === scenarioUid));
        setAcks(view.flagAcknowledgements ?? []);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFlags(null);
      });
    return () => controller.abort();
  }, [requestUid, scenarioUid, refreshKey, version]);

  if (!flags || flags.length === 0) return null;
  const blockers = flags.filter((flag) => flag.severity === "BLOCKER").length;
  const pending = flags.filter((flag) => flag.acknowledgementRequired && !acknowledgementFor(flag, acks)).length;

  return (
    <section aria-label="Client terms" className="rounded-2xl border border-border bg-field p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">Client terms</p>
        <p className="text-xs font-semibold text-ink">
          {blockers > 0
            ? `${blockers} blocking send`
            : pending > 0
              ? `${pending} to acknowledge before sending`
              : "All flags acknowledged"}
        </p>
      </div>
      <ul className="mt-3 space-y-3">
        {flags.map((flag) => (
          <li key={flag.key} className="flex min-w-0 gap-3">
            <span
              className={`mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                flag.severity === "BLOCKER"
                  ? "bg-ink text-on-primary"
                  : "border border-ink/30 text-ink"
              }`}
            >
              {SEVERITY_LABELS[flag.severity]}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-ink">{FLAG_LABELS[flag.code]}</p>
              <p className="break-words text-xs leading-5 text-ink/70">{flag.reason}</p>
              <FlagAcknowledgementControl
                requestUid={requestUid}
                flag={flag}
                acknowledgement={acknowledgementFor(flag, acks)}
                onAcknowledged={() => setVersion((value) => value + 1)}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
