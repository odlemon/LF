"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  getFrontDoor,
  type FrontDoorFlagAcknowledgement,
  type FrontDoorPolicyFlag,
} from "@/lib/api/modules/front-door.api";
import { FLAG_LABELS } from "./policyFlagLabels";
import { FlagAcknowledgementControl, acknowledgementFor } from "./FlagAcknowledgement";

/**
 * The client's terms checked against one scenario, as the front door computes them: shown where the scenario is
 * reviewed before it is sent. Grouped by what the user has to do: blockers are fixed in the scenario, every other
 * flag (including an adjustment Lysp made itself to fit the client's terms) is acknowledged with a reason before the
 * send (PTP-1.7, 1.8). Each flag names the clause or document it comes from.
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
  const [showDone, setShowDone] = useState(false);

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

  const blockers = flags.filter((flag) => flag.severity === "BLOCKER");
  const rest = flags.filter((flag) => flag.severity !== "BLOCKER");
  const pending = rest.filter((flag) => flag.acknowledgementRequired && !acknowledgementFor(flag, acks));
  const done = rest.filter((flag) => flag.acknowledgementRequired && acknowledgementFor(flag, acks));
  const info = rest.filter((flag) => !flag.acknowledgementRequired);
  const refresh = () => setVersion((value) => value + 1);

  const summary =
    blockers.length > 0
      ? `${blockers.length} must be fixed before sending`
      : pending.length > 0
        ? `${pending.length} to acknowledge before sending`
        : "Ready to send";

  return (
    <section aria-label="Client terms" className="overflow-hidden rounded-2xl border border-border bg-surface">
      <header className="flex flex-wrap items-end justify-between gap-2 border-b border-border px-5 py-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/55">Client terms</p>
          <h3 className="mt-1 text-base font-bold tracking-tight text-ink">{summary}</h3>
        </div>
        <p className="text-xs text-ink/60">
          {flags.length} {flags.length === 1 ? "check" : "checks"} against the client&apos;s guideline
        </p>
      </header>

      {blockers.length > 0 && (
        <FlagGroup title="Must be fixed" hint="Change the scenario to clear these. They stop it being sent.">
          {blockers.map((flag) => (
            <FlagRow key={flag.key} flag={flag} blocking />
          ))}
        </FlagGroup>
      )}

      {pending.length > 0 && (
        <FlagGroup
          title="Acknowledge before sending"
          hint="Each needs a short reason from whoever sends the rates."
        >
          {pending.map((flag) => (
            <FlagRow key={flag.key} flag={flag}>
              <FlagAcknowledgementControl
                requestUid={requestUid}
                flag={flag}
                acknowledgement={undefined}
                onAcknowledged={refresh}
                compact
              />
            </FlagRow>
          ))}
        </FlagGroup>
      )}

      {info.length > 0 && (
        <FlagGroup title="For information">
          {info.map((flag) => (
            <FlagRow key={flag.key} flag={flag} />
          ))}
        </FlagGroup>
      )}

      {done.length > 0 && (
        <div className="border-t border-border px-5 py-3">
          <button
            type="button"
            aria-expanded={showDone}
            onClick={() => setShowDone((value) => !value)}
            className="text-xs font-semibold text-ink/70 underline-offset-2 hover:text-ink hover:underline"
          >
            {showDone ? "Hide" : "Show"} {done.length} acknowledged
          </button>
          {showDone && (
            <ul className="mt-2 divide-y divide-border">
              {done.map((flag) => (
                <FlagRow key={flag.key} flag={flag} flush>
                  <FlagAcknowledgementControl
                    requestUid={requestUid}
                    flag={flag}
                    acknowledgement={acknowledgementFor(flag, acks)}
                    onAcknowledged={refresh}
                  />
                </FlagRow>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

function FlagGroup({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="border-t border-border first-of-type:border-t-0">
      <div className="bg-field/60 px-5 py-2.5">
        <p className="text-xs font-bold text-ink">{title}</p>
        {hint && <p className="mt-0.5 text-[11px] leading-4 text-ink/60">{hint}</p>}
      </div>
      <ul className="divide-y divide-border">{children}</ul>
    </div>
  );
}

function FlagRow({
  flag,
  blocking = false,
  flush = false,
  children,
}: {
  flag: FrontDoorPolicyFlag;
  blocking?: boolean;
  flush?: boolean;
  children?: ReactNode;
}) {
  const source = sourceOf(flag);
  return (
    <li className={`${flush ? "py-3" : "px-5 py-4"} ${blocking ? "border-l-[3px] border-l-ink" : ""}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-sm font-semibold text-ink">{FLAG_LABELS[flag.code] ?? flag.code}</p>
        {source.chip && (
          <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[11px] font-semibold text-ink/70">
            {source.chip}
          </span>
        )}
      </div>
      <p className="mt-1 break-words text-[13px] leading-6 text-ink/80">{source.reason}</p>
      {source.document && <p className="mt-0.5 text-[11px] text-ink/55">Source: {source.document}</p>}
      {children}
    </li>
  );
}

/**
 * Splits the citation off the reason so it reads once: a clause becomes a chip ("Clause 3.1"), any other source
 * (a letter, an email) a quiet line under the reason. The reason text itself is left as the server wrote it otherwise.
 */
function sourceOf(flag: FrontDoorPolicyFlag): { reason: string; chip: string | null; document: string | null } {
  const ref = flag.sourceReference?.trim() || null;
  let reason = flag.reason;
  if (ref) {
    reason = reason.replace(` (${ref})`, "");
  }
  // Cap breaches cite the clause heading ("Clause 2.2 - Hourly rate cap…"); read the number off whatever is cited.
  const clause = ref?.match(/^(?:clause|cl\.)\s*([0-9]+(?:\.[0-9A-Za-z]+)*)/i);
  const inline = reason.match(/\s\((Clause\s+[0-9][\w.]*)\)\.?$/);
  if (inline) {
    reason = reason.replace(inline[0], ".");
  }
  const chip = clause ? `Clause ${clause[1]}` : inline ? inline[1] : null;
  return { reason: reason.replace(/\.\.$/, "."), chip, document: chip || !ref ? null : ref };
}
