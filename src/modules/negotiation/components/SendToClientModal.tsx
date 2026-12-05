"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/Button";
import { getClient } from "@/lib/api/modules/firm.api";
import * as negotiationApi from "../api";
import type { NegotiationDetail } from "../types";
import { useDialog } from "@/components/ui/useDialog";
import { apiErrorMessage } from "@/lib/apiError";
import { SkeletonInline } from "@/components/ui/Skeleton";
import {
  MAX_COVER_MESSAGE_LENGTH,
  isTodayOrLater,
  isValidEmail,
  todayIsoDate,
} from "../validation";

interface SendToClientModalProps {
  open: boolean;
  requestUid: string;
  scenarioUid: string;
  scenarioCurrency?: string | null;
  /** Locked to the pricing request’s client — no re-pick. */
  defaultClientProfileUid?: string | null;
  matterTitle?: string;
  clientName?: string;
  onClose: () => void;
  onSent: (negotiation: NegotiationDetail) => void;
}

export function SendToClientModal({
  open,
  requestUid,
  scenarioUid,
  scenarioCurrency,
  defaultClientProfileUid,
  matterTitle,
  clientName,
  onClose,
  onSent,
}: SendToClientModalProps) {
  const [portalEmail, setPortalEmail] = useState<string | null>(null);
  const [coverMessage, setCoverMessage] = useState("");
  const [resolving, setResolving] = useState(false);
  const [sending, setSending] = useState(false);
  const [currencyConfirmed, setCurrencyConfirmed] = useState(false);
  const [responseDate, setResponseDate] = useState("");
  const [sendError, setSendError] = useState<string | null>(null);

  // Reset the form whenever it opens or its inputs change (adjusting state during render).
  // The currency confirmation is part of the key: it must never carry over to another scenario.
  const formKey = open
    ? JSON.stringify([defaultClientProfileUid ?? null, matterTitle ?? null, scenarioUid, scenarioCurrency ?? null])
    : null;
  const [seededKey, setSeededKey] = useState<string | null>(null);
  if (formKey !== seededKey) {
    setSeededKey(formKey);
    if (open) {
      setCoverMessage(
        `Please review the proposed rates for ${matterTitle || "this matter"}.`
      );
      setCurrencyConfirmed(false);
      setPortalEmail(null);
      setResponseDate("");
      setSendError(null);
      if (defaultClientProfileUid) setResolving(true);
    }
  }

  useEffect(() => {
    if (!open || !defaultClientProfileUid) return;

    let cancelled = false;
    getClient(defaultClientProfileUid)
      .then((client) => {
        if (!cancelled) setPortalEmail(client.contactEmail || null);
      })
      .catch(() => {
        /* backend still resolves contact email from the profile */
      })
      .finally(() => {
        if (!cancelled) setResolving(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, defaultClientProfileUid, matterTitle]);

  const { titleId, dialogProps } = useDialog(open, onClose);

  if (!open) return null;

  const lockedName = clientName || "this client";
  const hasScenarioCurrency = Boolean(scenarioCurrency?.trim());
  const emailInvalid = !!portalEmail && !isValidEmail(portalEmail);
  const deadlineInvalid = !!responseDate && !isTodayOrLater(responseDate);
  const canSend =
    !!defaultClientProfileUid &&
    hasScenarioCurrency &&
    currencyConfirmed &&
    !emailInvalid &&
    !deadlineInvalid &&
    coverMessage.length <= MAX_COVER_MESSAGE_LENGTH;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fade-in">
      <div {...dialogProps} className="focus:outline-none bg-surface rounded-[2rem] border border-border shadow-[0_12px_40px_rgba(0,0,0,0.14)] w-full max-w-md p-6 animate-fade-in-up">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">
          Client proposal
        </p>
        <h3 id={titleId} className="mt-2 text-lg font-semibold text-ink tracking-tight">
          Send to {lockedName}
        </h3>

        <div className="mt-5 rounded-xl border border-border/70 bg-field/40 px-4 py-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink/60">
            Recipient
          </p>
          <p className="mt-1 text-sm font-semibold text-ink tracking-tight">
            {lockedName}
          </p>
          <p className="mt-0.5 text-xs text-ink/60">
            {resolving
              ? <SkeletonInline label="Loading portal contact" className="w-40" />
              : portalEmail
                ? portalEmail
                : "Portal login from client contact email"}
          </p>
        </div>

        <p className="mt-3 text-xs text-ink/65">
          If this contact has no portal access yet, they receive an email with a single-use sign-in link, valid for 72 hours,
          that opens the proposal. If the link expires, send a new invitation from the client record. Existing contacts
          sign in as usual.
        </p>

        {emailInvalid && (
          <p role="alert" className="mt-4 text-xs text-red-600 dark:text-red-400">
            The client&apos;s contact email ({portalEmail}) is not a valid address. Correct it on the
            client profile before sending.
          </p>
        )}

        {!canSend && !emailInvalid && !deadlineInvalid && coverMessage.length <= MAX_COVER_MESSAGE_LENGTH && (
          <p className="mt-4 text-xs text-red-600 dark:text-red-400">
            {!defaultClientProfileUid
              ? "This pricing request has no client linked. Fix the request before sending."
              : "Confirm the quote currency below before sending."}
          </p>
        )}

        <div className="mt-4 rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-amber-950">
          <p className="text-sm font-semibold">
            Quote currency: {scenarioCurrency || "Not set"}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-amber-900/80">
            {hasScenarioCurrency
              ? "This comes from the selected office's active rate card. Check it against the matter and the currency agreed with the client before sending."
              : "This pricing scenario has no currency. Update the selected office or scenario before sending the proposal."}
          </p>
          <label className="mt-3 flex cursor-pointer items-start gap-2 text-xs leading-relaxed">
            <input
              type="checkbox"
              checked={currencyConfirmed}
              disabled={!hasScenarioCurrency}
              onChange={(e) => setCurrencyConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-ink"
            />
            <span>I confirm this is the intended quote currency for this client.</span>
          </label>
        </div>

        <div className="mt-4">
          <label className="block text-[11px] font-semibold text-ink/60 mb-1.5">
            Cover message
          </label>
          <textarea aria-label="Cover message"
            value={coverMessage}
            onChange={(e) => setCoverMessage(e.target.value)}
            rows={3}
            maxLength={MAX_COVER_MESSAGE_LENGTH}
            className="w-full rounded-xl border border-border bg-field px-3 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/15 resize-none"
          />
          <p className="mt-1 text-right text-[11px] tabular-nums text-ink/50">
            {coverMessage.length.toLocaleString("en-US")} / {MAX_COVER_MESSAGE_LENGTH.toLocaleString("en-US")}
          </p>
        </div>

        <div className="mt-3">
          <label className="block text-[11px] font-semibold text-ink/60 mb-1.5">
            Respond by (optional; defaults to 14 days)
          </label>
          <input
            type="date"
            aria-label="Response deadline"
            value={responseDate}
            min={todayIsoDate()}
            onChange={(e) => setResponseDate(e.target.value)}
            className="h-10 rounded-xl border border-border bg-field px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/15"
          />
          {deadlineInvalid && (
            <p role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">
              The deadline must be today or later.
            </p>
          )}
        </div>

        {sendError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-ink/80 bg-ink/[0.04] px-4 py-3"
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink">
              Proposal not sent
            </p>
            <p className="mt-1 text-xs leading-relaxed text-ink/80">{sendError}</p>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={sending}>
            Cancel
          </Button>
          <Button
            variant="cta"
            loading={sending}
            disabled={!canSend}
            onClick={async () => {
              if (!defaultClientProfileUid) return;
              setSending(true);
              setSendError(null);
              try {
                const n = await negotiationApi.sendToClient(
                  requestUid,
                  scenarioUid,
                  {
                    clientProfileUid: defaultClientProfileUid,
                    coverMessage: coverMessage || undefined,
                    responseDeadline: responseDate
                      ? new Date(`${responseDate}T23:59:59`).toISOString()
                      : undefined,
                    quoteCurrencyConfirmed: currencyConfirmed,
                  }
                );
                toast.success(`Proposal sent to ${lockedName}`);
                onSent(n);
              } catch (err: unknown) {
                const message = apiErrorMessage(err, "Could not send the proposal.");
                setSendError(message);
                toast.error(message);
              } finally {
                setSending(false);
              }
            }}
          >
            Send proposal
          </Button>
        </div>
      </div>
    </div>
  );
}
