"use client";

import { useEffect, useState } from "react";
import { getFrontDoor, type FrontDoorPolicyFlag } from "@/lib/api/modules/front-door.api";
import { FLAG_LABELS, SEVERITY_LABELS } from "./policyFlagLabels";

/**
 * The client's terms checked against one scenario, as the front door computes them: shown where the scenario is
 * reviewed before it is sent. Blockers stop the send; warnings mean the client must approve before work proceeds.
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

  useEffect(() => {
    const controller = new AbortController();
    getFrontDoor(requestUid, controller.signal)
      .then((view) => setFlags(view.policyFlags.filter((flag) => flag.scenarioUid === scenarioUid)))
      .catch(() => {
        if (!controller.signal.aborted) setFlags(null);
      });
    return () => controller.abort();
  }, [requestUid, scenarioUid, refreshKey]);

  if (!flags || flags.length === 0) return null;
  const blockers = flags.filter((flag) => flag.severity === "BLOCKER").length;

  return (
    <section aria-label="Client terms" className="rounded-2xl border border-border bg-field p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">Client terms</p>
        <p className="text-xs font-semibold text-ink">
          {blockers > 0 ? `${blockers} blocking send` : "Sendable, with client action"}
        </p>
      </div>
      <ul className="mt-3 space-y-2">
        {flags.map((flag, index) => (
          <li key={`${flag.code}-${flag.grade ?? ""}-${index}`} className="flex min-w-0 gap-3">
            <span
              className={`mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                flag.severity === "BLOCKER"
                  ? "bg-ink text-on-primary"
                  : "border border-ink/30 text-ink"
              }`}
            >
              {SEVERITY_LABELS[flag.severity]}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink">{FLAG_LABELS[flag.code]}</p>
              <p className="break-words text-xs leading-5 text-ink/70">{flag.reason}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
