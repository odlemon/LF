"use client";

import { Badge } from "@/components/ui/Badge";
import { reissueRequest } from "@/lib/api/modules/preflight.api";
import { ActionError, Button, Timeline, TimelineItem, helpClassName, labelClassName, useBillingAction } from "./billing-ui";
import { PersonName } from "./PersonName";
import type { RequestLifecycle, RequestLifecycleEvent } from "./preflight.types";
import { formatDateTime } from "@/lib/utils/format";

/*
 * R35: how a partner review or exception request on this finding moved across corrected invoice revisions.
 * Carried requests stay open on the new revision; stale ones can never be decided and the requester reissues
 * them on the latest revision with one click.
 */

function staleLabel(entry: RequestLifecycle) {
  const revision = entry.invalidatedInRevision;
  switch (entry.invalidationReason) {
    case "FINDING_REMOVED": return `Stale — finding removed in rev ${revision}`;
    case "EXPOSURE_INCREASED": return `Stale — exposure rose in rev ${revision}`;
    default: return `Stale — finding changed in rev ${revision}`;
  }
}

function eventTitle(event: RequestLifecycleEvent) {
  switch (event.type) {
    case "CARRIED_FROM": return `Carried from revision ${event.fromRevision} to ${event.toRevision}`;
    case "REISSUED_FROM": return `Reissued from revision ${event.fromRevision} on revision ${event.toRevision}`;
    case "CARRIED_TO": return `Carried to revision ${event.toRevision}`;
    case "INVALIDATED": return `Invalidated by revision ${event.toRevision}`;
    case "REISSUED_AS": return `Reissued on revision ${event.toRevision}`;
    default: return `Requested on revision ${event.fromRevision}`;
  }
}

function actorRole(event: RequestLifecycleEvent) {
  return event.type === "CARRIED_FROM" || event.type === "CARRIED_TO" || event.type === "INVALIDATED" ? "Corrected revision uploaded by" : "By";
}

/** Entries for one finding: requests recorded on this revision, plus stale ones from earlier revisions awaiting reissue. */
export function lifecycleForFinding(entries: RequestLifecycle[] | undefined, kind: RequestLifecycle["kind"], key: string | null | undefined, findingKey: string | null | undefined, checkUid: string, checkIsLatest: boolean) {
  if (!entries || !key || !findingKey) return [];
  return entries.filter((entry) => entry.kind === kind && (kind === "EXCEPTION" ? entry.findingKey === key
    : entry.ruleUid === key && (entry.findingKey ? entry.findingKey === findingKey : true))
    && (entry.checkUid === checkUid || (checkIsLatest && entry.status === "STALE" && entry.reissueAvailable)));
}

/** Badges for the header of a review or exception block. */
export function RequestRevisionBadges({ entries, checkUid }: { entries: RequestLifecycle[]; checkUid: string }) {
  const own = entries.filter((entry) => entry.checkUid === checkUid);
  const open = own.findLast((entry) => entry.status === "OPEN");
  const carriedOn = own.findLast((entry) => entry.status === "CARRIED");
  const stale = entries.filter((entry) => entry.status === "STALE" && (entry.checkUid === checkUid || !entry.reissuedAs));
  return <>
    {open?.carriedFrom && <Badge variant="info">Carried from rev {open.carriedFrom.revision}</Badge>}
    {open?.reissuedFrom && <Badge variant="info">Reissued from rev {open.reissuedFrom.revision}</Badge>}
    {carriedOn?.carriedTo && <Badge variant="info">Carried to rev {carriedOn.carriedTo.revision}</Badge>}
    {stale.map((entry) => <Badge key={entry.requestUid} variant="warning" title={entry.invalidationMessage ?? undefined}>{staleLabel(entry)}</Badge>)}
  </>;
}

/** Stale-request notices with the one-click reissue, and the cross-revision timeline. */
export function RequestRevisionNotes({ entries, checkUid, canWrite, onSaved }: {
  entries: RequestLifecycle[];
  checkUid: string;
  canWrite: boolean;
  onSaved: () => void;
}) {
  const action = useBillingAction();
  const stale = entries.filter((entry) => entry.status === "STALE");
  const history = entries.filter((entry) => entry.checkUid === checkUid && entry.timeline.some((event) => event.type !== "REQUESTED"));
  if (stale.length === 0 && history.length === 0) return null;

  function reissue(entry: RequestLifecycle) {
    void action.run(async () => {
      await reissueRequest(entry.checkUid, entry.requestUid);
      onSaved();
    });
  }

  return (
    <div className="space-y-3 border-t border-border pt-4">
      <ActionError message={action.error} />
      {stale.map((entry) => <div key={entry.requestUid} role="status" className="space-y-1">
        <p className="font-semibold text-ink">Request from revision {entry.revision} is stale and can no longer be decided.</p>
        {entry.invalidationMessage && <p className="text-ink/80">{entry.invalidationMessage}</p>}
        <p className={helpClassName}>Invalidated automatically when <PersonName uid={entry.invalidatedBy} /> uploaded revision {entry.invalidatedInRevision}{entry.invalidatedAt ? ` · ${formatDateTime(entry.invalidatedAt)}` : ""}. Requested by <PersonName uid={entry.requestedBy} />, assigned to <PersonName uid={entry.reviewerUid} />.</p>
        {entry.reissuedAs && <p className={helpClassName}>Reissued on revision {entry.reissuedAs.revision}.</p>}
        {!entry.reissuedAs && entry.reissuable && canWrite && <Button variant="secondary" disabled={action.busy} onClick={() => reissue(entry)}>
          {action.busy ? "Reissuing request…" : "Reissue on latest revision"}
        </Button>}
        {!entry.reissuedAs && entry.reissueAvailable && !entry.reissuable && <p className={helpClassName}>Awaiting reissue by <PersonName uid={entry.requestedBy} />. Anyone can also send a new request on the latest revision.</p>}
      </div>)}
      {history.length > 0 && <div className="space-y-3">
        <h5 className={labelClassName}>Across revisions</h5>
        <Timeline ariaLabel="Request history across revisions">
          {history.flatMap((entry) => entry.timeline.filter((event) => event.type !== "REQUESTED").map((event, index) => <TimelineItem
            key={`${entry.requestUid}-${index}`}
            title={<>{eventTitle(event)} · {formatDateTime(event.at)}</>}
          >
            <p>{actorRole(event)} <PersonName uid={event.actorUid} /></p>
            {event.message && <p>{event.message}</p>}
          </TimelineItem>))}
        </Timeline>
      </div>}
    </div>
  );
}
