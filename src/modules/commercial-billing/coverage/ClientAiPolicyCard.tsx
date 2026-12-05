"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { onClientAiStandingChanged } from "@/lib/api/modules/ai-standing-events";
import type { FormEvent } from "react";
import { HiOutlineShieldCheck } from "react-icons/hi";
import { Badge } from "@/components/ui/Badge";
import type { BadgeVariant } from "@/components/ui/Badge";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { usePermission } from "@/hooks/usePermission";
import { getClientAiPolicy, recordClientAiPolicy } from "@/lib/api/modules/client-ai-policy.api";
import type { AiRedactionRule, ClientAiPolicy, ClientAiPolicyLevel } from "@/lib/api/modules/client-ai-policy.api";
import { inheritedFromLabel, isAiBlocked, useClientAiStanding } from "@/modules/ai-config/components/ClientAiPolicyBanner";
import { PERMISSIONS } from "@/lib/utils/permissions";
import {
  ActionError, Button, QueryFeedback, eyebrowClassName, focusRingClassName, helpClassName, labelClassName, panelClassName,
  useBillingAction, useBillingQuery,
} from "../billing-ui";
import { PersonName } from "../PersonName";
import { formatDate as sharedFormatDate } from "@/lib/utils/format";

/*
 * R10: the client's AI policy, captured before any model or RAG workflow touches its data.
 * Every save is a new version (append-only). With nothing recorded the client is "Unknown",
 * which the AI gateway enforces as "Not permitted".
 */

const POLICY_COPY: Record<ClientAiPolicyLevel, { label: string; variant: BadgeVariant; help: string }> = {
  PERMITTED: { label: "AI permitted", variant: "success", help: "Any configured AI provider may be used, after redaction." },
  LOCAL_ONLY: { label: "Self-hosted only", variant: "info", help: "Only a provider flagged self-hosted may process this client's data." },
  NOT_PERMITTED: { label: "AI not permitted", variant: "error", help: "No AI is used on this client's data. Lysp falls back to rule-based results or manual work." },
  UNKNOWN: { label: "Not recorded", variant: "warning", help: "Treated as not permitted until a policy is recorded." },
};

const POLICY_OPTIONS: { value: ClientAiPolicyLevel; label: string; description: string }[] = [
  { value: "PERMITTED", label: "Permitted", description: POLICY_COPY.PERMITTED.help },
  { value: "LOCAL_ONLY", label: "Self-hosted only", description: POLICY_COPY.LOCAL_ONLY.help },
  { value: "NOT_PERMITTED", label: "Not permitted", description: POLICY_COPY.NOT_PERMITTED.help },
  { value: "UNKNOWN", label: "Unknown", description: "Reset to unknown, for example when a policy has lapsed." },
];

const RULES: { value: AiRedactionRule; label: string }[] = [
  { value: "CLIENT_NAMES", label: "Client names" },
  { value: "PERSON_NAMES", label: "Person names" },
  { value: "MATTER_REFS", label: "Matter refs" },
  { value: "AMOUNTS", label: "Amounts" },
];

const DEFAULT_RULES: AiRedactionRule[] = ["CLIENT_NAMES", "PERSON_NAMES", "MATTER_REFS"];

function formatDate(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : sharedFormatDate(date);
}

export function ClientAiPolicyCard({ clientProfileUid }: { clientProfileUid: string }) {
  const canRecord = usePermission(PERMISSIONS.CLIENT_COVERAGE_CONFIRM);
  const [editing, setEditing] = useState(false);
  const load = useCallback((signal: AbortSignal) => getClientAiPolicy(clientProfileUid, signal), [clientProfileUid]);
  const query = useBillingQuery(load);
  const policy = query.data;
  const { reload: reloadPolicy } = query;
  useEffect(() => onClientAiStandingChanged(reloadPolicy), [reloadPolicy]);
  const { standing, selfHostedMissing } = useClientAiStanding(clientProfileUid);
  const parent = inheritedFromLabel(standing);
  const inheritedBlock = parent && isAiBlocked(standing) ? { parent, blockedBy: standing?.blockedBy ?? "NOT_PERMITTED" } : null;
  const hostedBlock = selfHostedMissing && !inheritedBlock;
  const ownRestricted = !inheritedBlock && !hostedBlock && isAiBlocked(standing) && standing?.blockedBy === "RESTRICTED";

  return (
    <section className={panelClassName} aria-labelledby={`ai-policy-${clientProfileUid}`}>
      <header className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-field text-ink/70">
            <HiOutlineShieldCheck className="size-5" />
          </span>
          <div className="min-w-0">
            <p className={eyebrowClassName}>AI policy</p>
            <h3 id={`ai-policy-${clientProfileUid}`} className="text-base font-bold tracking-tight text-ink">
              How Lysp may use AI on this client
            </h3>
          </div>
        </div>
        {policy && (inheritedBlock
          ? <Badge size="md" variant="error">{`${inheritedLabel(inheritedBlock.blockedBy)} (inherited)`}</Badge>
          : ownRestricted
            ? <Badge size="md" variant="error">AI not permitted (restricted)</Badge>
            : <Badge size="md" variant={POLICY_COPY[policy.policy].variant}>{POLICY_COPY[policy.policy].label}</Badge>)}
      </header>

      <div className="mt-5 min-w-0">
        {!policy ? (
          <QueryFeedback loading={query.loading} error={query.error} reload={query.reload} />
        ) : editing ? (
          <PolicyForm
            clientProfileUid={clientProfileUid}
            current={policy}
            onCancel={() => setEditing(false)}
            onSaved={() => { setEditing(false); query.reload(); }}
          />
        ) : (
          <PolicySummary policy={policy} canRecord={canRecord} onEdit={() => setEditing(true)} inheritedBlock={inheritedBlock} ownRestricted={ownRestricted} hostedBlock={hostedBlock} />
        )}
      </div>
    </section>
  );
}

const OWN_POLICY_LABEL: Record<ClientAiPolicyLevel, string> = {
  PERMITTED: "Permitted", LOCAL_ONLY: "Self-hosted only", NOT_PERMITTED: "Not permitted", UNKNOWN: "Not recorded",
};

function inheritedLabel(blockedBy: string) {
  if (blockedBy === "RESTRICTED") return "AI restricted";
  if (blockedBy === "UNKNOWN") return "AI policy unknown";
  return "AI not permitted";
}

function PolicySummary({ policy, canRecord, onEdit, inheritedBlock, ownRestricted, hostedBlock }: {
  hostedBlock: boolean;
  ownRestricted: boolean;
  policy: ClientAiPolicy;
  canRecord: boolean;
  onEdit: () => void;
  inheritedBlock: { parent: string; blockedBy: string } | null;
}) {
  const copy = POLICY_COPY[policy.policy];
  const recordedOn = formatDate(policy.recordedAt);
  const redacts = policy.enforcedAs === "PERMITTED" || policy.enforcedAs === "LOCAL_ONLY";

  return (
    <div className="space-y-4">
      {inheritedBlock ? (
        <>
          <p className="text-sm font-semibold text-ink">
            {inheritedLabel(inheritedBlock.blockedBy)} (inherited from {inheritedBlock.parent}). No AI is used on this client&apos;s data.
          </p>
          <p className={helpClassName}>
            This client&apos;s own policy: {policy.recorded ? OWN_POLICY_LABEL[policy.policy] : "Not recorded"}. It takes effect only if {inheritedBlock.parent} lifts its block.
          </p>
        </>
      ) : hostedBlock ? (
        <p className="text-sm font-semibold text-ink">
          Self-hosted only, and no self-hosted model is configured, so AI is off for this client.
        </p>
      ) : ownRestricted ? (
        <>
          <p className="text-sm font-semibold text-ink">
            AI is off for this client because it is on the firm&apos;s restricted-clients list.
          </p>
          <p className={helpClassName}>
            This client&apos;s own policy: {policy.recorded ? OWN_POLICY_LABEL[policy.policy] : "Not recorded"}. It takes effect again once the restriction is lifted.
          </p>
        </>
      ) : (
        <p className={helpClassName}>{copy.help}</p>
      )}

      {policy.recorded && (
        <dl className="grid min-w-0 gap-4 sm:grid-cols-2">
          <div className="min-w-0">
            <dt className={labelClassName}>Source</dt>
            <dd className="mt-1 break-words text-sm font-semibold text-ink">
              {policy.sourceDocumentRef ?? "Not cited"}
              {policy.sourceClauseRef && <span className="text-ink/60"> · {policy.sourceClauseRef}</span>}
            </dd>
          </div>
          {redacts && (
            <div className="min-w-0">
              <dt className={labelClassName}>Redacted before sending</dt>
              <dd className="mt-1.5 flex flex-wrap gap-1.5">
                {policy.redactionRules.length === 0
                  ? <span className="text-sm font-semibold text-ink/60">Nothing</span>
                  : policy.redactionRules.map((rule) => (
                    <Badge key={rule}>{RULES.find((item) => item.value === rule)?.label ?? rule}</Badge>
                  ))}
              </dd>
            </div>
          )}
          {policy.note && (
            <div className="min-w-0 sm:col-span-2">
              <dt className={labelClassName}>Note</dt>
              <dd className="mt-1 whitespace-pre-line break-words text-sm text-ink/80">{policy.note}</dd>
            </div>
          )}
        </dl>
      )}

      <footer className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
        <p className="min-w-0 text-xs text-ink/60">
          {policy.recorded ? (
            <>Version {policy.version} · <PersonName uid={policy.recordedBy} />{recordedOn && <> · {recordedOn}</>}</>
          ) : (
            "No policy recorded yet."
          )}
        </p>
        {canRecord && (
          <Button variant={policy.recorded ? "secondary" : "primary"} onClick={onEdit}>
            {policy.recorded ? "Record new version" : "Record policy"}
          </Button>
        )}
      </footer>
    </div>
  );
}

function PolicyForm({ clientProfileUid, current, onCancel, onSaved }: {
  clientProfileUid: string;
  current: ClientAiPolicy;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const action = useBillingAction();
  const [level, setLevel] = useState<ClientAiPolicyLevel>(current.recorded ? current.policy : "NOT_PERMITTED");
  const [rules, setRules] = useState<AiRedactionRule[]>(current.recorded ? current.redactionRules : DEFAULT_RULES);
  const [sourceDocumentRef, setSourceDocumentRef] = useState(current.sourceDocumentRef ?? "");
  const [sourceClauseRef, setSourceClauseRef] = useState(current.sourceClauseRef ?? "");
  const [note, setNote] = useState("");
  const [sourceError, setSourceError] = useState<string>();
  const formRef = useRef<HTMLFormElement>(null);
  // The button that opened this form is gone: put keyboard focus on the first field instead of the page body.
  useEffect(() => {
    formRef.current?.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.focus();
  }, []);
  const allowsAi = level === "PERMITTED" || level === "LOCAL_ONLY";

  function toggle(rule: AiRedactionRule) {
    setRules((previous) => previous.includes(rule) ? previous.filter((item) => item !== rule) : [...previous, rule]);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (level !== "UNKNOWN" && !sourceDocumentRef.trim()) {
      setSourceError("Cite the engagement letter, guidelines or email this comes from.");
      formRef.current?.querySelector<HTMLInputElement>("input")?.focus();
      return;
    }
    setSourceError(undefined);
    void action.run(async () => {
      await recordClientAiPolicy(clientProfileUid, {
        policy: level,
        redactionRules: rules,
        sourceDocumentRef: sourceDocumentRef.trim() || undefined,
        sourceClauseRef: sourceClauseRef.trim() || undefined,
        note: note.trim() || undefined,
      });
      onSaved();
    });
  }

  return (
    <form ref={formRef} onSubmit={submit} className="space-y-4" noValidate>
      <Select label="Policy" required options={POLICY_OPTIONS} value={level} onChange={(value) => setLevel(value as ClientAiPolicyLevel)} />

      {allowsAi && (
        <fieldset className="min-w-0">
          <legend className={`${labelClassName} pl-1`}>Redact before sending</legend>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {RULES.map((rule) => {
              const on = rules.includes(rule.value);
              return (
                <button
                  key={rule.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(rule.value)}
                  className={`inline-flex h-9 items-center whitespace-nowrap rounded-full border px-4 text-xs font-bold transition-colors ${focusRingClassName} ${
                    on ? "border-ink bg-ink text-on-primary" : "border-border bg-field text-ink/70 hover:border-ink/20 hover:text-ink"
                  }`}
                >
                  {rule.label}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="grid min-w-0 gap-4 sm:grid-cols-[2fr_1fr]">
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className={`${labelClassName} pl-1`}>Source document{level !== "UNKNOWN" && <span className="text-red-600 dark:text-red-400"> *</span>}</span>
          <Input
            value={sourceDocumentRef}
            maxLength={512}
            error={Boolean(sourceError)}
            aria-invalid={Boolean(sourceError)}
            aria-describedby={sourceError ? "ai-policy-source-error" : undefined}
            placeholder="e.g. Outside counsel guidelines 2026"
            onChange={(event) => setSourceDocumentRef(event.target.value)}
          />
          {sourceError && <span id="ai-policy-source-error" role="alert" className="pl-1 text-[10px] font-bold text-red-600 dark:text-red-400">{sourceError}</span>}
        </label>
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className={`${labelClassName} pl-1`}>Clause</span>
          <Input value={sourceClauseRef} maxLength={255} placeholder="e.g. s. 9.3" onChange={(event) => setSourceClauseRef(event.target.value)} />
        </label>
      </div>

      <label className="flex min-w-0 flex-col gap-1.5">
        <span className={`${labelClassName} pl-1`}>Note</span>
        <Textarea rows={2} maxLength={2000} value={note} placeholder="Optional" onChange={(event) => setNote(event.target.value)} />
      </label>

      <ActionError message={action.error} />

      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onCancel} disabled={action.busy}>Cancel</Button>
        <Button type="submit" loading={action.busy}>Save version</Button>
      </div>
    </form>
  );
}
