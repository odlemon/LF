"use client";

import { useEffect, useState } from "react";
import { getFrontDoor } from "@/lib/api/modules/front-door.api";

/** Fired when a flag on a scenario is acknowledged, so every screen re-reads what still stands in the way. */
export const FLAGS_CHANGED_EVENT = "lysp:scenario-flags-changed";

export function announceFlagsChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(FLAGS_CHANGED_EVENT));
}

export interface ScenarioTermsGate {
  /** Flags that stop approval and sending outright. */
  blockers: number;
  /** True when every blocker is fixed on the request (its start date), not by changing the scenario. */
  startDateOnly: boolean;
  /** Flags that must be acknowledged, with a reason, before sending. */
  unacknowledged: number;
}

/**
 * What the server will refuse on a scenario, read from the front door, so screens never offer Submit, Approve or
 * Send when the server would turn it down (UAT 1 round 3, D5 and D6). Null while loading or with no scenario.
 */
export function useScenarioTermsGate(
  requestUid: string,
  scenarioUid: string | null | undefined,
  refreshKey?: unknown,
): ScenarioTermsGate | null {
  const [state, setState] = useState<{ uid: string; gate: ScenarioTermsGate } | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const onChange = () => setTick((value) => value + 1);
    window.addEventListener(FLAGS_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(FLAGS_CHANGED_EVENT, onChange);
  }, []);

  useEffect(() => {
    if (!scenarioUid) return;
    const controller = new AbortController();
    getFrontDoor(requestUid, controller.signal)
      .then((view) => {
        const acknowledged = new Set(
          (view.flagAcknowledgements ?? [])
            .filter((ack) => ack.decision !== "ADJUSTED" && ack.decision !== "REVERSED")
            .map((ack) => ack.flagKey),
        );
        const mine = view.policyFlags.filter((flag) => flag.scenarioUid === scenarioUid);
        setState({
          uid: scenarioUid,
          gate: {
            blockers: mine.filter((flag) => flag.severity === "BLOCKER").length,
            startDateOnly:
              mine.some((flag) => flag.severity === "BLOCKER") &&
              mine.filter((flag) => flag.severity === "BLOCKER").every((flag) => flag.fixTarget === "REQUEST"),
            unacknowledged: mine.filter((flag) => flag.acknowledgementRequired && !acknowledged.has(flag.key)).length,
          },
        });
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [requestUid, scenarioUid, refreshKey, tick]);

  return scenarioUid && state?.uid === scenarioUid ? state.gate : null;
}
