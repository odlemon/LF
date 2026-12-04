import React from "react";
import { HiStop } from "react-icons/hi";
import { ChatBubble } from "../types";
import { MarkdownContent } from "./MarkdownContent";
import { formatDateTime } from "@/lib/utils/format";
import type { AiPolicyDeniedError } from "@/lib/api/modules/client-ai-policy.api";
import { AiPolicyNotice, AI_POLICY_MANUAL_EVENT, reasonTitle } from "@/modules/ai-config/components/AiPolicyNotice";

export interface LiveDenial {
  denial: AiPolicyDeniedError;
  inheritedFromName: string | null;
  titleOverride?: string;
}

interface ChatMessageProps {
  /** The live notice for the block now in force (null when AI is allowed or unread). */
  liveDenial?: LiveDenial | null;
  message: ChatBubble;
  isStreaming?: boolean;
  onCancelStream?: () => void;
  onRemoveQueued?: (messageId: string) => void;
  /** Live policy: true while the client's AI is blocked, false once permitted, undefined while unread. */
  aiBlocked?: boolean;
  /** True until the client's standing has been read the first time: a saved notice is shown neutrally meanwhile. */
  aiLoading?: boolean;
  /** When the standing was last read (ms epoch). A notice newer than that has not been judged by it yet. */
  aiStandingAt?: number | null;
}

function ChatMessageComponent({
  message,
  isStreaming = false,
  onCancelStream,
  onRemoveQueued,
  aiBlocked,
  liveDenial = null,
  aiLoading = false,
  aiStandingAt = null,
}: ChatMessageProps) {
  // Tool steps are rendered by ThinkingProcess — skip standalone pills
  if (message.type === "tool") {
    return null;
  }

  if (message.type === "ai_policy" && message.aiPolicy && aiLoading) {
    // Standing not read yet: no specific wording until we know which text is right.
    return (
      <p className="mb-3.5 rounded-full border border-dashed border-border bg-field/60 px-4 py-2 text-center text-[11px] text-ink/60" role="status">
        Checking AI policy...
      </p>
    );
  }

  // Historical only when a standing read AFTER this notice says AI is allowed. A refusal received in this session
  // is newer than the standing the page was showing, so it stays current until a fresher read contradicts it.
  const noticeAt = message.createdAt ? Date.parse(message.createdAt) : NaN;
  const contradicted =
    aiBlocked === false && aiStandingAt !== null && Number.isFinite(noticeAt) && noticeAt < aiStandingAt;

  if (message.type === "ai_policy" && message.aiPolicy && contradicted) {
    // The restriction was lifted since this was recorded: keep the record, but say plainly that it is history.
    const when = message.createdAt ? formatDateTime(message.createdAt) : null;
    return (
      <p className="mb-3.5 rounded-full border border-dashed border-border bg-field/60 px-4 py-2 text-center text-[11px] text-ink/60" role="note">
        <span className="font-semibold text-ink/70">Earlier{when ? ` (${when})` : ""}:</span>{" "}
        AI was not available for this client at the time. That no longer applies; AI is permitted now.
      </p>
    );
  }

  if (message.type === "ai_policy" && message.aiPolicy) {
    // A block still in force renders from the LIVE standing, not the stored reason code.
    const live = aiBlocked === true ? liveDenial : null;
    const stored = message.aiPolicy;
    const changed = live !== null && (live.denial.reason !== stored.reason || Boolean(live.titleOverride));
    return (
      <div className="mb-3.5">
        <AiPolicyNotice
          denial={live ? { ...stored, reason: live.denial.reason, policy: live.denial.policy } : stored}
          inheritedFromName={live ? live.inheritedFromName : stored.inheritedFromClientName?.trim() || null}
          titleOverride={live?.titleOverride}
          recordedEarlier={changed && live!.denial.reason !== stored.reason ? reasonTitle(stored.reason) : null}
          manualPermission="REQUEST_UPDATE"
          manualPath="Build the scope by hand in the scope panel: phases, tasks and hours."
          continueLabel="Scope manually"
          onContinue={() =>
            window.dispatchEvent(new CustomEvent(AI_POLICY_MANUAL_EVENT, { detail: { surface: "intake" } }))
          }
        />
      </div>
    );
  }

  if (message.type === "user") {
    return (
      <div className="group flex justify-end mb-3.5">
        <div className="relative max-w-[85%]">
          <div
            className={`rounded-2xl rounded-br-md px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap shadow-sm ${
              message.queued
                ? "bg-ink/80 text-on-primary/90 border border-dashed border-on-primary/20"
                : "bg-primary text-on-primary"
            }`}
          >
            {message.content}
            {message.queued && (
              <p className="mt-1.5 text-[10px] uppercase tracking-wider text-on-primary/55 font-semibold">
                Queued — sends when Lysp finishes
              </p>
            )}
          </div>
          {message.queued && onRemoveQueued && (
            <button
              type="button"
              onClick={() => onRemoveQueued(message.id)}
              className="absolute -left-2 top-1/2 -translate-y-1/2 -translate-x-full opacity-0 group-hover:opacity-100 transition-opacity px-2 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-surface border border-border text-ink/60 hover:text-ink shadow-sm"
            >
              Remove
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="group flex justify-start mb-3.5 flex-col items-start gap-1 w-full">
      <div className="flex items-center gap-2 px-1">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-ink/60">
          Lysp
        </span>
        {message.cancelled && (
          <span className="text-[10px] font-semibold uppercase tracking-wider text-ink/60">
            · Stopped
          </span>
        )}
      </div>
      <div className="relative bg-surface border border-border rounded-2xl rounded-tl-md px-4 py-3 max-w-[95%] w-fit min-w-0 shadow-sm">
        {message.content?.trim() ? (
          <MarkdownContent content={message.content} />
        ) : isStreaming ? (
          <p className="text-sm text-ink/60 italic">Thinking…</p>
        ) : message.cancelled ? (
          <p className="text-sm text-ink/60 italic">Generation stopped.</p>
        ) : null}
        {isStreaming && message.content?.trim() && (
          <span
            className="inline-block w-1.5 h-3.5 ml-0.5 bg-ink/40 animate-pulse align-middle"
            aria-hidden
          />
        )}

        {isStreaming && onCancelStream && (
          <div className="absolute -right-2 -top-2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={onCancelStream}
              className="flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink/70 shadow-md hover:text-ink hover:bg-hover"
              aria-label="Stop generating"
            >
              <HiStop className="h-3 w-3" />
              Stop
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export const ChatMessage = React.memo(ChatMessageComponent);
