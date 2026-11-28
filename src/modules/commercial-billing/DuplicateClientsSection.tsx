"use client";

import { useCallback, useState } from "react";
import type { FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { usePermission } from "@/hooks/usePermission";
import { decideDuplicateClients, listDuplicateClients } from "@/lib/api/modules/ratebook.api";
import type { DuplicateCandidate, DuplicateDecisionType } from "@/lib/api/modules/ratebook.api";
import { formatDate } from "@/lib/utils/format";
import { PERMISSIONS } from "@/lib/utils/permissions";
import {
  ActionError, Button, EmptyNote, Field, QueryFeedback, Uid, helpClassName, humanLabel, panelClassName, sectionTitleClassName,
  useBillingAction, useBillingQuery,
} from "./billing-ui";

const DECISION_OPTIONS: { value: DuplicateDecisionType; label: string; description: string }[] = [
  { value: "DUPLICATE", label: "Same organisation · merge", description: "The other client resolves to the survivor from now on" },
  { value: "NOT_DUPLICATE", label: "Different organisations", description: "The pair is no longer suggested" },
];

/**
 * R01 (D-77): client profiles that may be the same organisation, with the reasons. Lysp never merges on its own;
 * a person with Ratebook write access records a final decision with a reason. Nothing is deleted.
 */
export function DuplicateClientsSection({ onDecided }: { onDecided?: (message: string) => void }) {
  const canWrite = usePermission(PERMISSIONS.RATEBOOK_WRITE);
  const load = useCallback((signal: AbortSignal) => listDuplicateClients(signal), []);
  const result = useBillingQuery(load);
  const [selected, setSelected] = useState<DuplicateCandidate>();
  const candidates = result.data ?? [];

  function decided(message: string) {
    setSelected(undefined);
    result.reload();
    onDecided?.(message);
  }

  return (
    <section aria-labelledby="duplicate-clients-title" className={`${panelClassName} space-y-4`}>
      <div className="min-w-0">
        <h3 id="duplicate-clients-title" className={sectionTitleClassName}>Possible duplicate clients</h3>
        <p className={`mt-1 ${helpClassName}`}>
          The PMS client ID is the source of truth. Pairs with the same name or a shared identifier are listed for review;
          Lysp never merges them on its own.
        </p>
      </div>
      <QueryFeedback {...result} />
      {!result.loading && !result.error && candidates.length === 0 && <EmptyNote>No possible duplicates to review.</EmptyNote>}
      {candidates.length > 0 && (
        <>
          <p className="text-sm text-ink/60"><span className="font-bold tabular-nums text-ink">{candidates.length}</span> {candidates.length === 1 ? "pair" : "pairs"} to review</p>
          <ul className="space-y-2">
            {candidates.map((candidate) => (
              <li key={`${candidate.clientA.uid}|${candidate.clientB.uid}`} className="min-w-0 rounded-2xl border border-border p-4">
                <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
                    <ClientName client={candidate.clientA} />
                    <ClientName client={candidate.clientB} />
                  </div>
                  {canWrite && <Button variant="secondary" className="shrink-0 self-start" onClick={() => setSelected(candidate)}>Record decision</Button>}
                </div>
                <ul className="mt-3 space-y-1.5 border-t border-border pt-3" aria-label="Reasons">
                  {candidate.reasons.map((reason) => (
                    <li key={`${reason.code}:${reason.detail}`} className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
                      <Badge variant="neutral">{humanLabel(reason.code)}</Badge>
                      <span className="min-w-0 wrap-anywhere text-sm text-ink/70">{reason.detail}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </>
      )}
      {selected && <DecisionModal key={`${selected.clientA.uid}|${selected.clientB.uid}`} candidate={selected} onClose={() => setSelected(undefined)} onDecided={decided} />}
    </section>
  );
}

function ClientName({ client }: { client: DuplicateCandidate["clientA"] }) {
  return (
    <div className="min-w-0">
      <p className="wrap-anywhere font-bold text-ink">{client.name || client.uid}</p>
      <Uid className="mt-0.5 block">{client.uid}</Uid>
    </div>
  );
}

function DecisionModal({ candidate, onClose, onDecided }: { candidate: DuplicateCandidate; onClose: () => void; onDecided: (message: string) => void }) {
  const action = useBillingAction();
  const [decision, setDecision] = useState<DuplicateDecisionType>("DUPLICATE");
  const [survivorUid, setSurvivorUid] = useState(candidate.clientA.uid);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string>();
  const survivor = survivorUid === candidate.clientA.uid ? candidate.clientA : candidate.clientB;
  const merged = survivor === candidate.clientA ? candidate.clientB : candidate.clientA;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = reason.trim();
    if (!text) {
      setReasonError("A reason is required");
      return;
    }
    setReasonError(undefined);
    void action.run(async () => {
      const recorded = await decideDuplicateClients({
        clientA: candidate.clientA.uid,
        clientB: candidate.clientB.uid,
        decision,
        survivorUid: decision === "DUPLICATE" ? survivorUid : undefined,
        reason: text,
      });
      onDecided(recorded.decision === "DUPLICATE"
        ? `${merged.name || merged.uid} is now merged into ${survivor.name || survivor.uid} (${formatDate(recorded.decidedAt)}).`
        : `Recorded as ${humanLabel(recorded.decision).toLowerCase()} on ${formatDate(recorded.decidedAt)}.`);
    });
  }

  return (
    <Modal isOpen onClose={onClose} title="Record duplicate decision" size="lg">
      <form onSubmit={submit} className="space-y-4">
        <p className="wrap-anywhere text-sm text-ink/70">
          <span className="font-bold text-ink">{candidate.clientA.name || candidate.clientA.uid}</span> and{" "}
          <span className="font-bold text-ink">{candidate.clientB.name || candidate.clientB.uid}</span>
        </p>
        <Select
          label="Decision"
          options={DECISION_OPTIONS}
          value={decision}
          onChange={(value) => setDecision(value as DuplicateDecisionType)}
          required
        />
        {decision === "DUPLICATE" && (
          <Select
            label="Surviving client"
            options={[candidate.clientA, candidate.clientB].map((client) => ({ value: client.uid, label: client.name || client.uid, description: client.uid }))}
            value={survivorUid}
            onChange={setSurvivorUid}
            required
          />
        )}
        <Field label="Reason" error={reasonError}>
          <Textarea rows={3} maxLength={2000} value={reason} onChange={(event) => setReason(event.target.value)} error={Boolean(reasonError)} placeholder="Why these are, or are not, the same organisation" />
        </Field>
        <p className={helpClassName}>
          {decision === "DUPLICATE"
            ? `${merged.name || merged.uid} will resolve to ${sentenceEnd(survivor.name || survivor.uid)} Its history stays readable, and new agreements, checks, identifiers and coverage must use the survivor. This decision is final.`
            : "The pair will no longer be suggested. This decision is final."}
        </p>
        <ActionError message={action.error} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={action.busy}>{decision === "DUPLICATE" ? "Confirm merge" : "Confirm not duplicate"}</Button>
          <Button type="button" variant="secondary" onClick={onClose} disabled={action.busy}>Cancel</Button>
        </div>
      </form>
    </Modal>
  );
}

/** Ends a sentence after a name without doubling a full stop the name already has ("Helix Inc."). */
function sentenceEnd(name: string) {
  return name.endsWith(".") ? name : `${name}.`;
}
