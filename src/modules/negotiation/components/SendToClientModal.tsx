"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/Button";
import { getClient } from "@/lib/api/modules/firm.api";
import * as negotiationApi from "../api";
import type { NegotiationDetail } from "../types";
import { useDialog } from "@/components/ui/useDialog";

interface SendToClientModalProps {
  open: boolean;
  requestUid: string;
  scenarioUid: string;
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

  // Reset the form whenever it opens or its inputs change (adjusting state during render).
  const formKey = open ? JSON.stringify([defaultClientProfileUid ?? null, matterTitle ?? null]) : null;
  const [seededKey, setSeededKey] = useState<string | null>(null);
  if (formKey !== seededKey) {
    setSeededKey(formKey);
    if (open) {
      setCoverMessage(
        `Please review the proposed rates for ${matterTitle || "this matter"}.`
      );
      setPortalEmail(null);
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
  const canSend = !!defaultClientProfileUid;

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
              ? "Loading portal contact…"
              : portalEmail
                ? portalEmail
                : "Portal login from client contact email"}
          </p>
        </div>

        {!canSend && (
          <p className="mt-4 text-xs text-red-600 dark:text-red-400">
            This pricing request has no client linked. Fix the request before
            sending.
          </p>
        )}

        <div className="mt-4">
          <label className="block text-[11px] font-semibold text-ink/60 mb-1.5">
            Cover message
          </label>
          <textarea aria-label="Cover message"
            value={coverMessage}
            onChange={(e) => setCoverMessage(e.target.value)}
            rows={3}
            className="w-full rounded-xl border border-border bg-field px-3 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/15 resize-none"
          />
        </div>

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
              try {
                const n = await negotiationApi.sendToClient(
                  requestUid,
                  scenarioUid,
                  {
                    clientProfileUid: defaultClientProfileUid,
                    coverMessage: coverMessage || undefined,
                  }
                );
                toast.success(`Proposal sent to ${lockedName}`);
                onSent(n);
              } catch (err: unknown) {
                const e = err as {
                  response?: { data?: { message?: string } };
                  message?: string;
                };
                toast.error(
                  e.response?.data?.message ||
                    e.message ||
                    "Could not send proposal"
                );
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
