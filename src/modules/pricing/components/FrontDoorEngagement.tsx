"use client";

import { useCallback, useState } from "react";
import type { ChangeEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Input, Textarea } from "@/components/ui/Input";
import { usePermission } from "@/hooks/usePermission";
import {
  acknowledgeEngagementLetter,
  decidePersonMatch,
  downloadEngagementLetter,
  listEngagementLetters,
  listPersonMatches,
  suggestPersonMatches,
  uploadEngagementLetter,
  type LetterEntry,
  type MatchDecision,
  type NameSuggestions,
  type PersonMatch,
} from "@/lib/api/modules/engagement-letters.api";
import { PERMISSIONS } from "@/lib/utils/permissions";
import { PersonName } from "@/modules/commercial-billing/PersonName";
import {
  ActionError,
  Button,
  QueryFeedback,
  eyebrowClassName,
  fileInputClassName,
  helpClassName,
  insetClassName,
  labelClassName,
  panelClassName,
  useBillingAction,
  useBillingQuery,
} from "@/modules/commercial-billing/billing-ui";

/*
 * R07: the signed engagement letter (PDF/DOCX, stored with its SHA-256) that evidences the client's
 * acknowledgement, and human review of the people it names. Matching is exact or normalised text only; nothing
 * is recorded until a reviewer confirms or rejects a suggestion.
 */

const PACK_BADGE = {
  DRAFT: { variant: "neutral", label: "Pack in draft" },
  SENT: { variant: "info", label: "Pack sent" },
  ACKNOWLEDGED: { variant: "success", label: "Pack acknowledged" },
} as const;

function when(iso: string) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function size(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function FrontDoorEngagement({ negotiationUid, onChanged }: { negotiationUid: string; onChanged: () => void }) {
  const canWrite = usePermission(PERMISSIONS.NEGOTIATION_UPDATE);
  const loadLetters = useCallback((signal: AbortSignal) => listEngagementLetters(negotiationUid, signal), [negotiationUid]);
  const letters = useBillingQuery(loadLetters);

  return (
    <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className={panelClassName} aria-labelledby="front-door-letter">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className={eyebrowClassName}>Engagement</p>
            <h2 id="front-door-letter" className="mt-1 text-lg font-bold tracking-tight text-ink">Signed letter</h2>
            <p className={`${helpClassName} mt-1`}>
              Upload the client&apos;s signed letter (PDF or DOCX). Recording it as the acknowledgement links the pack
              to this exact file by its fingerprint.
            </p>
          </div>
          {letters.data?.packStatus && (
            <Badge variant={PACK_BADGE[letters.data.packStatus].variant}>{PACK_BADGE[letters.data.packStatus].label}</Badge>
          )}
        </div>
        <div className="mt-5">
          {!letters.data ? (
            <QueryFeedback loading={letters.loading} error={letters.error} reload={letters.reload} />
          ) : (
            <LetterList
              negotiationUid={negotiationUid}
              entries={letters.data.letters}
              packStatus={letters.data.packStatus}
              canWrite={canWrite}
              onChanged={() => {
                letters.reload();
                onChanged();
              }}
            />
          )}
        </div>
      </section>
      <PersonMatching negotiationUid={negotiationUid} entries={letters.data?.letters ?? []} canWrite={canWrite} />
    </div>
  );
}

function LetterList({ negotiationUid, entries, packStatus, canWrite, onChanged }: {
  negotiationUid: string;
  entries: LetterEntry[];
  packStatus: "DRAFT" | "SENT" | "ACKNOWLEDGED" | null;
  canWrite: boolean;
  onChanged: () => void;
}) {
  const upload = useBillingAction();
  const [file, setFile] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const canUpload = canWrite && (packStatus === "SENT" || packStatus === "ACKNOWLEDGED");

  return (
    <div className="space-y-4">
      {canUpload ? (
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-center"
          onSubmit={(event) => {
            event.preventDefault();
            if (!file) return;
            void upload.run(async () => {
              await uploadEngagementLetter(negotiationUid, file);
              setFile(null);
              setInputKey((key) => key + 1);
              onChanged();
            });
          }}
        >
          <Input
            key={inputKey}
            type="file"
            aria-label="Signed engagement letter"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className={`min-w-0 flex-1 ${fileInputClassName}`}
            onChange={(event: ChangeEvent<HTMLInputElement>) => setFile(event.target.files?.[0] ?? null)}
          />
          <Button type="submit" loading={upload.busy} disabled={!file}>Upload letter</Button>
        </form>
      ) : (
        <p className={helpClassName}>
          {packStatus === null || packStatus === "DRAFT"
            ? "Send the engagement pack first; the signed letter is uploaded once the client has it."
            : "You can view letters but not upload or record them."}
        </p>
      )}
      <ActionError message={upload.error} />
      {entries.length === 0 ? (
        <p className="text-sm text-ink/60">No signed letter yet.</p>
      ) : (
        <ul className="space-y-3">
          {entries.map((entry) => (
            <LetterItem key={entry.letter.uid} negotiationUid={negotiationUid} entry={entry} canWrite={canWrite} onChanged={onChanged} />
          ))}
        </ul>
      )}
    </div>
  );
}

function LetterItem({ negotiationUid, entry, canWrite, onChanged }: {
  negotiationUid: string;
  entry: LetterEntry;
  canWrite: boolean;
  onChanged: () => void;
}) {
  const { letter, acknowledgement: ack } = entry;
  const action = useBillingAction();
  const download = useBillingAction();
  const [note, setNote] = useState("");

  return (
    <li className={insetClassName}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink" title={letter.originalFileName}>{letter.originalFileName}</p>
          <p className="mt-1 text-xs leading-5 text-ink/60">
            {letter.contentType.includes("pdf") ? "PDF" : "DOCX"} · {size(letter.sizeBytes)} · uploaded by{" "}
            <PersonName uid={letter.uploadedBy} /> · {when(letter.uploadedAt)}
          </p>
          <p className="mt-1 break-all font-mono text-[11px] text-ink/50" title={`SHA-256 ${letter.sha256}`}>
            SHA-256 {letter.sha256.slice(0, 16)}…
          </p>
        </div>
        <Button variant="secondary" loading={download.busy} onClick={() => void download.run(() => downloadEngagementLetter(negotiationUid, letter))}>
          Download
        </Button>
      </div>
      <ActionError message={download.error} />
      <div className="mt-3 border-t border-border/60 pt-3">
        {ack ? (
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success">Acknowledgement recorded</Badge>
            <span className="text-xs leading-5 text-ink/70">
              by <PersonName uid={ack.acknowledgedBy} /> · {when(ack.acknowledgedAt)}
              {ack.packStatusBefore === "SENT" ? " · marked the pack acknowledged" : ""}
              {ack.note ? ` · ${ack.note}` : ""}
            </span>
          </div>
        ) : canWrite ? (
          <form
            className="flex flex-col gap-3 sm:flex-row sm:items-center"
            onSubmit={(event) => {
              event.preventDefault();
              void action.run(async () => {
                await acknowledgeEngagementLetter(negotiationUid, letter.uid, note);
                onChanged();
              });
            }}
          >
            <Input
              aria-label="Acknowledgement note"
              placeholder="Note (optional), e.g. signed copy returned by email"
              value={note}
              maxLength={2000}
              onChange={(event: ChangeEvent<HTMLInputElement>) => setNote(event.target.value)}
              className="min-w-0 flex-1"
            />
            <Button type="submit" loading={action.busy}>Record acknowledgement</Button>
          </form>
        ) : (
          <p className="text-xs text-ink/60">Acknowledgement not recorded.</p>
        )}
        <ActionError message={action.error} />
      </div>
    </li>
  );
}

function PersonMatching({ negotiationUid, entries, canWrite }: {
  negotiationUid: string;
  entries: LetterEntry[];
  canWrite: boolean;
}) {
  const loadMatches = useCallback((signal: AbortSignal) => listPersonMatches(negotiationUid, signal), [negotiationUid]);
  const matches = useBillingQuery(loadMatches);
  const search = useBillingAction();
  const [names, setNames] = useState("");
  const [letterUid, setLetterUid] = useState<string>("");
  const [results, setResults] = useState<NameSuggestions[] | null>(null);

  const current = matches.data?.current ?? [];
  const decisionFor = (namedText: string, ref: string) =>
    current.find((match) => match.namedText.toLowerCase() === namedText.toLowerCase() && match.candidateRef === ref);

  return (
    <section className={panelClassName} aria-labelledby="front-door-people">
      <p className={eyebrowClassName}>Human review</p>
      <h2 id="front-door-people" className="mt-1 text-lg font-bold tracking-tight text-ink">People named in the letter</h2>
      <p className={`${helpClassName} mt-1`}>
        Paste the names the letter mentions, one per line. Lysp suggests firm users and approved timekeepers whose
        names match exactly or after ignoring case, accents, titles and word order. Nothing is recorded until you
        confirm or reject a match.
      </p>

      {canWrite && (
        <form
          className="mt-5 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const list = names.split(/\r?\n/).map((name) => name.trim()).filter(Boolean);
            if (list.length === 0) return;
            void search.run(async () => setResults(await suggestPersonMatches(negotiationUid, list)));
          }}
        >
          <label className="block">
            <span className={labelClassName}>Names</span>
            <Textarea
              className="mt-1.5"
              rows={3}
              value={names}
              placeholder={"Jane Doe\nSmith, John"}
              onChange={(event: ChangeEvent<HTMLTextAreaElement>) => setNames(event.target.value)}
            />
          </label>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            {entries.length > 0 && (
              <label className="block min-w-0 flex-1">
                <span className={labelClassName}>From letter</span>
                <select
                  className="mt-1.5 h-9 w-full min-w-0 rounded-full border border-border bg-field px-3 text-sm text-ink"
                  value={letterUid}
                  onChange={(event) => setLetterUid(event.target.value)}
                >
                  <option value="">Not linked to a letter</option>
                  {entries.map((entry) => (
                    <option key={entry.letter.uid} value={entry.letter.uid}>{entry.letter.originalFileName}</option>
                  ))}
                </select>
              </label>
            )}
            <Button type="submit" variant="secondary" loading={search.busy} disabled={!names.trim()}>Find matches</Button>
          </div>
          <ActionError message={search.error} />
        </form>
      )}

      {results && (
        <ul className="mt-5 space-y-3">
          {results.map((result) => (
            <li key={result.namedText} className={insetClassName}>
              <p className="text-sm font-semibold text-ink">{result.namedText}</p>
              {result.suggestions.length === 0 ? (
                <p className="mt-1 text-xs text-ink/60">No exact or normalised match. Nothing is recorded.</p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {result.suggestions.map(({ candidate, basis }) => (
                    <SuggestionRow
                      key={`${candidate.kind}-${candidate.ref}`}
                      negotiationUid={negotiationUid}
                      namedText={result.namedText}
                      letterUid={letterUid || null}
                      candidate={candidate}
                      basis={basis}
                      decided={decisionFor(result.namedText, candidate.ref)}
                      onDecided={matches.reload}
                    />
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6">
        <p className={labelClassName}>Reviewed matches</p>
        {!matches.data ? (
          <div className="mt-3"><QueryFeedback loading={matches.loading} error={matches.error} reload={matches.reload} /></div>
        ) : current.length === 0 ? (
          <p className="mt-2 text-sm text-ink/60">No matches reviewed yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {current.map((match) => <ReviewedMatch key={match.uid} match={match} />)}
          </ul>
        )}
        {matches.data && matches.data.history.length > current.length && (
          <p className="mt-2 text-xs text-ink/50">{matches.data.history.length - current.length} earlier decisions kept in the history.</p>
        )}
      </div>
    </section>
  );
}

function SuggestionRow({ negotiationUid, namedText, letterUid, candidate, basis, decided, onDecided }: {
  negotiationUid: string;
  namedText: string;
  letterUid: string | null;
  candidate: NameSuggestions["suggestions"][number]["candidate"];
  basis: NameSuggestions["suggestions"][number]["basis"];
  decided: PersonMatch | undefined;
  onDecided: () => void;
}) {
  const action = useBillingAction();
  const decide = (decision: MatchDecision) =>
    void action.run(async () => {
      await decidePersonMatch(negotiationUid, {
        letterUid, namedText, candidateKind: candidate.kind, candidateRef: candidate.ref, decision,
      });
      onDecided();
    });

  return (
    <li className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-ink">{candidate.name}</span>
          <Badge variant={basis === "EXACT" ? "success" : "info"}>{basis === "EXACT" ? "Exact" : "Normalised"}</Badge>
          {decided && (
            <Badge variant={decided.decision === "CONFIRMED" ? "success" : "neutral"}>
              {decided.decision === "CONFIRMED" ? "Confirmed" : "Rejected"}
            </Badge>
          )}
        </div>
        <p className="mt-1 text-xs text-ink/60">{candidate.detail}</p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <Button loading={action.busy} onClick={() => decide("CONFIRMED")}>Confirm</Button>
        <Button variant="secondary" disabled={action.busy} onClick={() => decide("REJECTED")}>Reject</Button>
      </div>
      <ActionError message={action.error} />
    </li>
  );
}

function ReviewedMatch({ match }: { match: PersonMatch }) {
  return (
    <li className="flex flex-col gap-1 rounded-2xl border border-border bg-field/40 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 text-sm text-ink">
          <span className="font-semibold">{match.namedText}</span>
          <span className="text-ink/50"> → </span>
          {match.candidateName}
        </span>
        <Badge variant={match.decision === "CONFIRMED" ? "success" : "neutral"}>
          {match.decision === "CONFIRMED" ? "Confirmed" : "Rejected"}
        </Badge>
      </div>
      <p className="text-xs leading-5 text-ink/60">
        {match.matchBasis === "EXACT" ? "Exact" : "Normalised"} match · reviewed by <PersonName uid={match.reviewedBy} /> ·{" "}
        {when(match.reviewedAt)}
        {match.note ? ` · ${match.note}` : ""}
      </p>
    </li>
  );
}
