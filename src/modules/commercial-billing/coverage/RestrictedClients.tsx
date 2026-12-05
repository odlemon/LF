"use client";

import { useCallback, useEffect, useState } from "react";
import { onClientAiStandingChanged } from "@/lib/api/modules/ai-standing-events";
import type { FormEvent } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Input, Textarea } from "@/components/ui/Input";
import { usePermission } from "@/hooks/usePermission";
import {
  getClientAiStanding, liftClientRestriction, listRestrictedClients, restrictClient,
} from "@/lib/api/modules/restricted-clients.api";
import type { ClientAiStanding } from "@/lib/api/modules/restricted-clients.api";
import { inheritedFromLabel } from "@/modules/ai-config/components/ClientAiPolicyBanner";
import { PERMISSIONS } from "@/lib/utils/permissions";
import {
  ActionError, Button, EmptyNote, Field, QueryFeedback, eyebrowClassName, fieldText, helpClassName, panelClassName,
  useBillingAction, useBillingQuery,
} from "../billing-ui";
import { PersonName } from "../PersonName";
import { formatDate } from "@/lib/utils/format";

/*
 * REQ-012: the firm-wide restricted-clients list. A restricted client is never sent to a model,
 * whatever its recorded AI policy. Admins and pricing directors (coverage confirmers) manage it.
 */

const STANDING_LABEL: Record<string, string> = {
  RESTRICTED: "AI restricted",
  NOT_PERMITTED: "AI not permitted",
  UNKNOWN: "AI policy unknown",
  HOSTED_PROVIDER: "Self-hosted AI only, none set up",
};

export function standingLabel(standing: ClientAiStanding) {
  if (standing.aiUse === "ALLOWED") return "AI permitted";
  if (standing.aiUse === "LOCAL_ONLY") return "Self-hosted AI only";
  return STANDING_LABEL[standing.blockedBy ?? "UNKNOWN"] ?? "AI blocked";
}

/** Pill for the restriction card: whether this client itself is restricted, naming the parent when the block is inherited. */
function restrictionPill(standing: ClientAiStanding) {
  const parent = inheritedFromLabel(standing);
  if (parent && standing.aiUse === "BLOCKED") return `Blocked by ${parent}`;
  return standingLabel(standing);
}

/** Compact badge for pricing and the front door. Renders nothing when the standing cannot be read. */
export function ClientAiBadge({ clientProfileUid }: { clientProfileUid: string }) {
  const load = useCallback((signal: AbortSignal) => getClientAiStanding(clientProfileUid, signal), [clientProfileUid]);
  const { data } = useBillingQuery(load);
  if (!data) return null;
  return (
    <Badge variant={data.restricted ? "error" : "neutral"} title={data.restrictionReason ?? standingLabel(data)}>
      {standingLabel(data)}
    </Badge>
  );
}

/** Per-client restrict and lift control, shown on the client's coverage page. */
export function ClientRestrictionCard({ clientProfileUid }: { clientProfileUid: string }) {
  const canManage = usePermission(PERMISSIONS.CLIENT_COVERAGE_CONFIRM);
  const load = useCallback((signal: AbortSignal) => getClientAiStanding(clientProfileUid, signal), [clientProfileUid]);
  const { data, error, loading, reload } = useBillingQuery(load);
  useEffect(() => onClientAiStandingChanged(reload), [reload]);
  const action = useBillingAction();
  const inheritedParent = data && data.aiUse === "BLOCKED" && data.blockedBy === "RESTRICTED" ? inheritedFromLabel(data) : null;
  const parentUid = data?.inheritedFrom || null;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const reason = fieldText(new FormData(form), "reason");
    void action.run(async () => {
      if (data?.restricted) await liftClientRestriction(clientProfileUid, reason);
      else await restrictClient(clientProfileUid, reason);
      form.reset();
      reload();
    });
  }

  return (
    <section className={panelClassName} aria-labelledby="client-ai-restriction">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={eyebrowClassName}>Firm restricted list</p>
          <h3 id="client-ai-restriction" className="mt-1 text-lg font-bold tracking-tight text-ink">AI restriction</h3>
          <p className={`${helpClassName} mt-1`}>A restricted client is never sent to any model, whatever its AI policy says.</p>
        </div>
        {data && <Badge variant={data.restricted ? "error" : "neutral"}>{restrictionPill(data)}</Badge>}
      </div>
      {!data ? <div className="mt-4"><QueryFeedback loading={loading} error={error} reload={reload} /></div> : (
        <div className="mt-4 space-y-4">
          {data.restricted && !inheritedParent && (
            <p className="text-sm text-ink">
              Restricted{data.restrictedBy ? <> by <PersonName uid={data.restrictedBy} /></> : null}
              {data.restrictedAt ? ` on ${formatDate(data.restrictedAt)}` : ""}
              {data.restrictionReason ? `: ${data.restrictionReason}` : "."}
            </p>
          )}
          {inheritedParent ? (
            <p className="text-sm text-ink">
              Restricted through {parentUid ? <Link href={`/clients/${encodeURIComponent(parentUid)}`} className="font-semibold underline">{inheritedParent}</Link> : inheritedParent}; lift it on that client.
            </p>
          ) : canManage ? (
            <form onSubmit={submit} className="space-y-3">
              <ActionError message={action.error} />
              <fieldset disabled={action.busy} className="space-y-3">
                <Field label={data.restricted ? "Reason for lifting" : "Reason for restricting"}>
                  <Textarea name="reason" rows={2} maxLength={1000} required />
                </Field>
                <Button type="submit" variant={data.restricted ? "secondary" : "danger"} loading={action.busy}>
                  {data.restricted ? "Lift restriction" : "Restrict AI for this client"}
                </Button>
              </fieldset>
            </form>
          ) : (
            <p className={helpClassName}>Only an admin or pricing director can change this.</p>
          )}
        </div>
      )}
    </section>
  );
}

/** The firm-wide list, for the AI configuration screen. */
export function RestrictedClientsList() {
  const load = useCallback((signal: AbortSignal) => listRestrictedClients(false, signal), []);
  const { data, error, loading, reload } = useBillingQuery(load);
  const [query, setQuery] = useState("");
  const rows = data ?? [];
  const needle = query.trim().toLowerCase();
  const shown = needle ? rows.filter((row) => row.clientName.toLowerCase().includes(needle)) : rows;

  return (
    <section className={panelClassName} aria-labelledby="restricted-clients">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={eyebrowClassName}>Firm policy</p>
          <h2 id="restricted-clients" className="mt-1 text-lg font-bold tracking-tight text-ink">Restricted clients</h2>
          <p className={`${helpClassName} mt-1`}>
            No AI is used for these clients. Each row says why: on the restricted list, policy not permitted, or no policy
            recorded yet. Add or lift a restriction, or record a policy, from the client&apos;s coverage page.
          </p>
        </div>
        {data && rows.length > 0 && (
          <Badge variant="neutral">
            {rows.filter((row) => row.restricted).length} restricted, {rows.length} with AI blocked
          </Badge>
        )}
      </div>
      <div className="mt-4">
        {!data ? <QueryFeedback loading={loading} error={error} reload={reload} /> : rows.length === 0 ? (
          <EmptyNote>No client is blocked from AI.</EmptyNote>
        ) : (
          <>
            {rows.length > 8 && (
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search clients"
                aria-label="Search clients"
                className="mb-3"
              />
            )}
            <p className="sr-only" role="status" aria-live="polite">{needle ? `${shown.length} of ${rows.length} clients shown` : ""}</p>
            <div
              className="max-h-80 overflow-y-auto rounded-xl border border-border px-4"
              role="region"
              aria-label="Clients blocked from AI"
              tabIndex={0}
            >
              {shown.length === 0 ? (
                <p className={`${helpClassName} py-4`}>No blocked client matches &ldquo;{query.trim()}&rdquo;.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {shown.map((row) => (
                    <li key={row.clientProfileUid} className="flex min-w-0 flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-ink">{row.clientName}</p>
                        {row.restrictionReason && <p className={`${helpClassName} line-clamp-2`}>{row.restrictionReason}</p>}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge variant={row.restricted ? "error" : "neutral"}>{restrictionPill(row)}</Badge>
                        {row.restrictedAt && (
                          <span className="text-xs tabular-nums text-ink/60">{formatDate(row.restrictedAt)}</span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
