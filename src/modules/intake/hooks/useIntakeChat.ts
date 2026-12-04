"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import toast from "react-hot-toast";
import { streamMessage } from "@/lib/api/modules/intake.stream";
import type { StreamErrorEvent } from "../types";
import { asAiPolicyDenied } from "@/lib/api/modules/client-ai-policy.api";
import { reportAiPolicyRefusal } from "@/lib/api/modules/ai-standing-events";
import { AI_POLICY_MANUAL_EVENT } from "@/modules/ai-config/components/AiPolicyNotice";
import { intakeApi } from "@/lib/api/modules/intake.api";
import {
  normalizeIntakeMessage,
  dedupeIntakeMessages,
} from "@/lib/api/normalize";
import {
  TOOL_LABELS,
} from "../constants/toolLabels";
import { thinkingCopyFor } from "../constants/toolThinking";
import {
  FRIENDLY_TOOL_LABELS,
  TOOL_PROGRESS_STEP,
  SCOPE_GENERATION_TOOLS,
  ScopeProgressStepId,
  stepIndex,
} from "../constants/scopeProgress";
import { detectChatIntent } from "../utils/chatIntents";
import {
  ChatBubble,
  ChatMode,
  IntakeMessage,
  MatterScope,
  StreamDoneEvent,
} from "../types";

const FLUSH_INTERVAL_MS = 30;

interface QueuedMessage {
  id: string;
  content: string;
}

export interface UseIntakeChatInitialState {
  scope?: MatterScope | null;
  scopeGenerated?: boolean;
  chatMode?: ChatMode;
}

export interface UseIntakeChatLocalActions {
  /** Clear scope and return to empty scoping state. */
  onResetScope?: () => Promise<void>;
  /** Restore previous scope snapshot. Returns false if nothing to undo. */
  onUndoScope?: () => Promise<boolean>;
  /** A chat tool changed the request itself (for example its start date); reload it. */
  onRequestChanged?: () => void;
}

/** Chat tools that change the request rather than its scope. */
const REQUEST_TOOLS = new Set(["set_expected_start_date"]);

/** The client AI policy refusal a SYSTEM message keeps in the thread, or null when it is not one. */
function persistedAiPolicyDenial(msg: IntakeMessage) {
  if (msg.role !== "SYSTEM") return null;
  try {
    return asAiPolicyDenied(JSON.parse(msg.content));
  } catch {
    return null;
  }
}

function intakeMessageToBubble(msg: IntakeMessage): ChatBubble {
  const aiPolicy = persistedAiPolicyDenial(msg);
  if (aiPolicy) {
    return { id: msg.uid, type: "ai_policy", role: "SYSTEM", aiPolicy, createdAt: msg.createdAt };
  }
  return {
    id: msg.uid,
    type: msg.role === "USER" ? "user" : "ai",
    role: msg.role,
    content: msg.content,
    createdAt: msg.createdAt,
  };
}

/**
 * The thread as shown. The AI policy notice is kept on the server so it survives a reload, but it only matters
 * while there is no scope to work on (once a scope exists, manual or drafted, its "Scope manually" path is done),
 * and a request refused several times shows the notice once, at its latest place.
 */
function visibleBubbles(bubbles: ChatBubble[], hasScope: boolean): ChatBubble[] {
  let lastPolicyIndex = -1;
  bubbles.forEach((b, index) => {
    if (b.type === "ai_policy") lastPolicyIndex = index;
  });
  if (lastPolicyIndex < 0) return bubbles;
  return bubbles.filter((b, index) => b.type !== "ai_policy" || (!hasScope && index === lastPolicyIndex));
}

function bubblesToIntakeMessages(
  bubbles: ChatBubble[],
  pricingRequestUid: string
): IntakeMessage[] {
  return bubbles
    .filter((b) => b.type === "user" || b.type === "ai" || (b.type === "ai_policy" && b.aiPolicy))
    .map((b) =>
      b.type === "ai_policy"
        ? {
            uid: b.id,
            pricingRequestUid,
            role: "SYSTEM" as const,
            content: JSON.stringify(b.aiPolicy),
            createdAt: b.createdAt ?? new Date().toISOString(),
          }
        : {
            uid: b.id,
            pricingRequestUid,
            role: b.role ?? (b.type === "user" ? "USER" : "AI"),
            content: b.content ?? "",
            createdAt: b.createdAt ?? new Date().toISOString(),
          }
    );
}

function dedupeChatBubbles(bubbles: ChatBubble[]): ChatBubble[] {
  const byId = new Map<string, ChatBubble>();
  for (const bubble of bubbles) {
    byId.set(bubble.id, bubble);
  }
  return Array.from(byId.values());
}

function initialBubblesFromMessages(messages: IntakeMessage[]): ChatBubble[] {
  return messages.map(intakeMessageToBubble);
}

/** Partner-facing tool errors — never dump SQL / stack fragments into chat. */
export function friendlyToolError(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const lower = raw.toLowerCase();
  if (lower.includes("duplicate key") || lower.includes("unique constraint")) {
    return "Couldn't replace the existing plan";
  }
  if (lower.includes("rollback-only")) {
    return "Couldn't save the plan — try again";
  }
  if (lower.includes("failed to generate scope:")) {
    const inner = raw.replace(/^Failed to generate scope:\s*/i, "");
    return friendlyToolError(inner) ?? "Couldn't draft the plan";
  }
  if (raw.length > 100) return `${raw.slice(0, 97)}…`;
  return raw;
}

function messagesFingerprint(messages: IntakeMessage[]): string {
  if (messages.length === 0) return "";
  return messages
    .map((m) => m.uid || `${m.role}-${m.createdAt}-${m.content.slice(0, 32)}`)
    .join("|");
}

/** Who said what, in order, ignoring ids and timestamps. */
function conversationKey(list: IntakeMessage[]): string {
  return JSON.stringify(list.map((m) => [m.role, m.content ?? ""]));
}

export function useIntakeChat(
  uid: string,
  initialMessages: IntakeMessage[],
  onScopeGenerated?: (scope: MatterScope) => void,
  onMessagesUpdated?: (messages: IntakeMessage[]) => void,
  initialState?: UseIntakeChatInitialState,
  localActions?: UseIntakeChatLocalActions
) {
  const [messages, setMessages] = useState<ChatBubble[]>(() =>
    initialBubblesFromMessages(initialMessages)
  );
  const requestChangedRef = useRef(localActions?.onRequestChanged);
  useEffect(() => {
    requestChangedRef.current = localActions?.onRequestChanged;
  });
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [hasActiveToolCall, setHasActiveToolCall] = useState(false);
  const [showTypingIndicator, setShowTypingIndicator] = useState(false);
  const [scopeGenerated, setScopeGenerated] = useState(
    initialState?.scopeGenerated ?? false
  );
  const [scope, setScope] = useState<MatterScope | null>(
    initialState?.scope ?? null
  );
  const [chatMode, setChatMode] = useState<ChatMode>(
    initialState?.chatMode ?? "GENERAL"
  );
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(
    null
  );
  const [scopeProgressStep, setScopeProgressStep] =
    useState<ScopeProgressStepId | null>(null);
  const [scopeProgressLabel, setScopeProgressLabel] = useState<string | null>(
    null
  );
  /** True only while Lysp is building the *first* plan (not casual chat / later edits). */
  const [scopeBuildActive, setScopeBuildActive] = useState(false);
  const scopeGeneratedRef = useRef(initialState?.scopeGenerated ?? false);

  useEffect(() => {
    scopeGeneratedRef.current = scopeGenerated;
  }, [scopeGenerated]);
  const [queueCount, setQueueCount] = useState(0);

  const optimisticIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const tokenBufferRef = useRef("");
  const flushIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const aiMessagePlaceholderIdRef = useRef<string | null>(null);
  /** R10: set by the stream's typed AI-policy refusal so the catch below shows the manual path, not an error. */
  const aiPolicyDenialRef = useRef<StreamErrorEvent["aiPolicy"] | null>(null);
  const currentAiTextRef = useRef("");
  const userOptimisticIdRef = useRef<string | null>(null);
  const firstTokenReceivedRef = useRef(false);
  const activeToolBubbles = useRef<Record<string, string>>({});
  const requestUidRef = useRef(uid);
  const hasLocalMessagesRef = useRef(false);
  /** Render-readable mirror of hasLocalMessagesRef, used to re-sync from initialState during render. */
  const [hasLocalMessages, setHasLocalMessages] = useState(false);
  const lastSyncedFingerprintRef = useRef("");
  const isBusyRef = useRef(false);
  const messageQueueRef = useRef<QueuedMessage[]>([]);
  const drainScheduledRef = useRef(false);
  const progressPeakRef = useRef(-1);

  /**
   * Fingerprint of the messages last handed to the parent. The parent feeds them straight back as
   * initialMessages; recognising that echo stops a re-sync loop ("Maximum update depth exceeded"),
   * which happened when the round trip did not reproduce the list exactly (for example a message
   * without a uid gets a fresh createdAt on every pass).
   */
  const lastReportedFingerprintRef = useRef("");

  /** Everything last handed to the parent, so an identical report is never repeated (UAT 1 round 9). */
  const lastReportedContentRef = useRef("");

  const reportToParent = useCallback(
    (bubbles: ChatBubble[]) => {
      const reported = bubblesToIntakeMessages(bubbles, uid);
      // createdAt is stamped fresh for a bubble without one, so it is left out of the comparison.
      const content = JSON.stringify(reported.map((m) => [m.uid, m.role, m.content]));
      lastReportedFingerprintRef.current = messagesFingerprint(reported);
      if (content === lastReportedContentRef.current) {
        return;
      }
      lastReportedContentRef.current = content;
      onMessagesUpdated?.(reported);
    },
    [onMessagesUpdated, uid]
  );

  const syncMessages = useCallback(
    (next: ChatBubble[] | ((prev: ChatBubble[]) => ChatBubble[])) => {
      setMessages((prev) => {
        const resolved = typeof next === "function" ? next(prev) : next;
        const deduped = dedupeChatBubbles(resolved);
        // Defer parent sync — calling setState on parent during this updater causes React warnings
        queueMicrotask(() => reportToParent(deduped));
        return deduped;
      });
    },
    [reportToParent]
  );

  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    const uidChanged = requestUidRef.current !== uid;
    if (uidChanged) {
      requestUidRef.current = uid;
      hasLocalMessagesRef.current = false;
      lastSyncedFingerprintRef.current = "";
    }

    if (hasLocalMessagesRef.current || isAiThinking) {
      return;
    }

    const fingerprint = messagesFingerprint(initialMessages);
    if (
      fingerprint === lastSyncedFingerprintRef.current ||
      fingerprint === lastReportedFingerprintRef.current
    ) {
      lastSyncedFingerprintRef.current = fingerprint;
      return;
    }

    // The parent's list only seeds the chat (first load, a new request, or messages added elsewhere).
    // It echoes what this hook reported, sometimes a step behind, so it must never overwrite a
    // conversation the chat already has: two copies replacing each other made the thread flicker.
    const local = bubblesToIntakeMessages(messagesRef.current, uid);
    if (
      !uidChanged &&
      (conversationKey(initialMessages) === conversationKey(local) ||
        (local.length > 0 && initialMessages.length <= local.length))
    ) {
      lastSyncedFingerprintRef.current = fingerprint;
      return;
    }

    syncMessages(initialBubblesFromMessages(initialMessages));
    lastSyncedFingerprintRef.current = fingerprint;
  }, [uid, initialMessages, isAiThinking, syncMessages]);

  // Re-sync scope / chat mode from the parent whenever its initialState changes
  // (adjusting state during render; a new request uid also clears the local-messages flag).
  const [syncedUid, setSyncedUid] = useState(uid);
  let hasLocal = hasLocalMessages;
  if (syncedUid !== uid) {
    setSyncedUid(uid);
    setHasLocalMessages(false);
    hasLocal = false;
  }
  const [syncedInitial, setSyncedInitial] = useState({
    scope: initialState?.scope,
    scopeGenerated: initialState?.scopeGenerated,
    chatMode: initialState?.chatMode,
  });
  if (
    syncedInitial.scope !== initialState?.scope ||
    syncedInitial.scopeGenerated !== initialState?.scopeGenerated ||
    syncedInitial.chatMode !== initialState?.chatMode
  ) {
    setSyncedInitial({
      scope: initialState?.scope,
      scopeGenerated: initialState?.scopeGenerated,
      chatMode: initialState?.chatMode,
    });
    // Always allow clearing scope from parent (e.g. after reset), even mid-chat.
    if (initialState?.scope === null) {
      setScope(null);
    } else if (initialState?.scope !== undefined && !hasLocal) {
      setScope(initialState.scope);
    }

    if (initialState?.scopeGenerated === false) {
      setScopeGenerated(false);
    } else if (initialState?.scopeGenerated !== undefined && !hasLocal) {
      setScopeGenerated(initialState.scopeGenerated);
    }

    if (initialState?.chatMode && !hasLocal) {
      setChatMode(initialState.chatMode);
    } else if (
      initialState?.chatMode === "SCOPING" ||
      initialState?.chatMode === "GENERAL"
    ) {
      // Reset / start-over must move chat mode even with local messages
      setChatMode(initialState.chatMode);
    }
  }

  const refreshMessagesFromServer = useCallback(async () => {
    try {
      const serverMessages = await intakeApi.getMessages(uid);
      const persisted = dedupeIntakeMessages(serverMessages).map(
        intakeMessageToBubble
      );
      setMessages((prev) => {
        const toolBubbles = prev.filter((m) => m.type === "tool");
        const merged = dedupeChatBubbles([...persisted, ...toolBubbles]);
        queueMicrotask(() => reportToParent(merged));
        return merged;
      });
      lastSyncedFingerprintRef.current = messagesFingerprint(serverMessages);
      hasLocalMessagesRef.current = false;
      setHasLocalMessages(false);
      return serverMessages;
    } catch {
      return null;
    }
  }, [uid, reportToParent]);

  const clearFlushInterval = useCallback(() => {
    if (flushIntervalRef.current) {
      clearInterval(flushIntervalRef.current);
      flushIntervalRef.current = null;
    }
  }, []);

  const updateAiPlaceholderContent = useCallback(
    (content: string) => {
      const placeholderId = aiMessagePlaceholderIdRef.current;
      if (!placeholderId) return;

      syncMessages((prev) =>
        prev.map((m) =>
          m.id === placeholderId ? { ...m, content } : m
        )
      );
    },
    [syncMessages]
  );

  const flushTokenBuffer = useCallback(() => {
    const buffered = tokenBufferRef.current;
    if (!buffered) return;

    currentAiTextRef.current += buffered;
    tokenBufferRef.current = "";
    setShowTypingIndicator(false);
    updateAiPlaceholderContent(currentAiTextRef.current);
  }, [updateAiPlaceholderContent]);

  const appendTokenToStream = useCallback(
    (chunk: string) => {
      if (!chunk) return;

      if (!firstTokenReceivedRef.current) {
        firstTokenReceivedRef.current = true;
        setShowTypingIndicator(false);
      }

      currentAiTextRef.current += chunk;
      updateAiPlaceholderContent(currentAiTextRef.current);
    },
    [updateAiPlaceholderContent]
  );

  const startFlushInterval = useCallback(() => {
    clearFlushInterval();
    flushIntervalRef.current = setInterval(() => {
      if (tokenBufferRef.current) {
        flushTokenBuffer();
      }
    }, FLUSH_INTERVAL_MS);
  }, [clearFlushInterval, flushTokenBuffer]);

  const finalizeStream = useCallback(() => {
    flushTokenBuffer();
    clearFlushInterval();
    setIsAiThinking(false);
    setShowTypingIndicator(false);
    setHasActiveToolCall(false);
    setStreamingMessageId(null);
    setScopeProgressStep(null);
    setScopeProgressLabel(null);
    setScopeBuildActive(false);
    progressPeakRef.current = -1;
    aiMessagePlaceholderIdRef.current = null;
    userOptimisticIdRef.current = null;
    currentAiTextRef.current = "";
    firstTokenReceivedRef.current = false;
    activeToolBubbles.current = {};
    abortControllerRef.current = null;
    isBusyRef.current = false;
  }, [flushTokenBuffer, clearFlushInterval]);

  const advanceScopeProgress = useCallback((toolName: string) => {
    const step = TOOL_PROGRESS_STEP[toolName];
    if (!step) return;
    const idx = stepIndex(step);
    if (idx < progressPeakRef.current) return;
    progressPeakRef.current = idx;
    setScopeProgressStep(step);
    setScopeProgressLabel(
      FRIENDLY_TOOL_LABELS[toolName] || TOOL_LABELS[toolName] || null
    );
  }, []);

  const freezeAiPlaceholderAndStartNew = useCallback(() => {
    const placeholderId = aiMessagePlaceholderIdRef.current;
    if (!placeholderId || !currentAiTextRef.current.trim()) {
      return;
    }

    const frozenId = `ai-pre-tool-${Date.now()}`;
    syncMessages((prev) =>
      prev.map((m) => (m.id === placeholderId ? { ...m, id: frozenId } : m))
    );

    const newPlaceholderId = `ai-streaming-${Date.now()}`;
    aiMessagePlaceholderIdRef.current = newPlaceholderId;
    currentAiTextRef.current = "";
    setStreamingMessageId(newPlaceholderId);
    syncMessages((prev) => [
      ...prev,
      {
        id: newPlaceholderId,
        type: "ai",
        role: "AI",
        content: "",
      },
    ]);
  }, [syncMessages]);

  const applyLegacyDoneEvent = useCallback(
    (data: StreamDoneEvent, optimisticUserId: string) => {
      if (!data?.userMessage || !data?.aiMessage) {
        return false;
      }

      const finalUser = normalizeIntakeMessage(
        data.userMessage as unknown as Record<string, unknown>
      );
      const finalAi = normalizeIntakeMessage(
        data.aiMessage as unknown as Record<string, unknown>
      );

      if (!finalUser.uid || !finalAi.uid) {
        return false;
      }

      const placeholderId = aiMessagePlaceholderIdRef.current;
      const removeIds = new Set(
        [
          optimisticUserId,
          placeholderId,
          finalUser.uid,
          finalAi.uid,
        ].filter(Boolean) as string[]
      );

      syncMessages((prev) => {
        const without = prev.filter((m) => !removeIds.has(m.id));
        return [
          ...without,
          intakeMessageToBubble(finalUser),
          intakeMessageToBubble(finalAi),
        ];
      });

      return true;
    },
    [syncMessages]
  );

  const applyScopeUpdate = useCallback(
    (nextScope: MatterScope) => {
      setScope(nextScope);
      setScopeGenerated(true);
      setChatMode((prev) =>
        prev === "SCOPE_CONFIRMED" ? prev : "SCOPE_GENERATED"
      );
      onScopeGenerated?.(nextScope);
    },
    [onScopeGenerated]
  );

  const scopeRef = useRef(scope);
  useEffect(() => {
    scopeRef.current = scope;
  }, [scope]);

  /**
   * After Stop (or a dropped stream) the server may still finish the change it was making, and the
   * stream never delivers the result. Re-read the scope a few times so the panel matches what was
   * actually applied, instead of staying stale until a reload.
   */
  const reconcileScopeAfterInterrupt = useCallback(
    async (delaysMs: number[] = [1500, 3500, 6000]): Promise<boolean> => {
    let changed = false;
    for (const waitMs of delaysMs) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      if (requestUidRef.current !== uid) return changed;
      try {
        const latest = await intakeApi.getScope(uid);
        if (
          latest?.phases?.length &&
          JSON.stringify(latest) !== JSON.stringify(scopeRef.current)
        ) {
          applyScopeUpdate(latest);
          changed = true;
        }
      } catch {
        // No scope yet, or a network blip: the next pass or a reload will catch up.
      }
    }
    return changed;
    },
    [uid, applyScopeUpdate]
  );

  // A reload mid-reply leaves the user's message with no reply, while the server may still apply the
  // change. When the thread opens that way, catch the scope up the same way as after Stop.
  const openedMidReplyRef = useRef(
    initialMessages[initialMessages.length - 1]?.role === "USER"
  );
  useEffect(() => {
    if (!openedMidReplyRef.current) return;
    openedMidReplyRef.current = false;
    void reconcileScopeAfterInterrupt([2000, 5000, 5000, 5000, 8000]).then(async (scopeChanged) => {
      // The server did process it (the scope moved): no note, the panel already tells the story.
      if (scopeChanged) return;
      // Still no reply after the catch-up window: the reload cut the turn off before the server
      // started it. Say so, instead of leaving a message that looks sent but was never answered.
      try {
        const saved = await intakeApi.getMessages(uid);
        if (saved[saved.length - 1]?.role === "USER" && requestUidRef.current === uid) {
          syncMessages((prev) => [
            ...prev,
            {
              id: `note-unanswered-${Date.now()}`,
              type: "ai",
              role: "AI",
              content:
                "Your last message may not have been answered because the page was reloaded while I was working. Check the plan, then send it again if you still need it.",
            },
          ]);
        }
      } catch {
        // Offline or signed out: nothing useful to add.
      }
    });
  }, [reconcileScopeAfterInterrupt, uid, syncMessages]);

  const fallbackSendMessage = useCallback(
    async (content: string, optimisticUserId: string) => {
      try {
        const response = await intakeApi.sendMessage(uid, { content });
        hasLocalMessagesRef.current = true;
        setHasLocalMessages(true);
        syncMessages((prev) => {
          const withoutOptimistic = prev.filter(
            (m) =>
              m.id !== optimisticUserId &&
              !m.id.startsWith("ai-streaming-") &&
              !m.id.startsWith("temp-ai-")
          );
          return [
            ...withoutOptimistic,
            intakeMessageToBubble(response.userMessage),
            intakeMessageToBubble(response.aiMessage),
          ];
        });
        if (response.scopeGenerated && response.scope) {
          applyScopeUpdate(response.scope);
        }
        await refreshMessagesFromServer();
      } catch (err: unknown) {
        const denial = asAiPolicyDenied(err);
        if (denial) {
          reportAiPolicyRefusal(denial.clientProfileUid);
          syncMessages((prev) => [
            ...prev.filter((m) => !m.id.startsWith("ai-streaming-") && !m.id.startsWith("temp-ai-")),
            { id: `ai-policy-${Date.now()}`, type: "ai_policy", role: "SYSTEM", content: "", aiPolicy: denial, createdAt: new Date().toISOString() } as ChatBubble,
          ]);
          return;
        }
        syncMessages((prev) =>
          prev.filter(
            (m) =>
              m.id !== optimisticUserId &&
              !m.id.startsWith("ai-streaming-") &&
              !m.id.startsWith("temp-ai-")
          )
        );
        toast.error("Failed to send message");
      } finally {
        finalizeStream();
      }
    },
    [uid, applyScopeUpdate, finalizeStream, syncMessages, refreshMessagesFromServer]
  );

  const executeSend = useCallback(
    async (trimmed: string, existingUserBubbleId?: string) => {
      hasLocalMessagesRef.current = true;
      setHasLocalMessages(true);
      isBusyRef.current = true;

      const optimisticUserId =
        existingUserBubbleId ?? `temp-${Date.now()}-${++optimisticIdRef.current}`;
      const aiPlaceholderId = `ai-streaming-${Date.now()}`;

      userOptimisticIdRef.current = optimisticUserId;
      aiMessagePlaceholderIdRef.current = aiPlaceholderId;
      currentAiTextRef.current = "";
      firstTokenReceivedRef.current = false;
      tokenBufferRef.current = "";
      activeToolBubbles.current = {};
      progressPeakRef.current = -1;
      // Do not start BUILDING SCOPE on every message — only when generation tools run

      if (existingUserBubbleId) {
        syncMessages((prev) => [
          ...prev.map((m) =>
            m.id === existingUserBubbleId ? { ...m, queued: false } : m
          ),
          {
            id: aiPlaceholderId,
            type: "ai",
            role: "AI",
            content: "",
          },
        ]);
      } else {
        syncMessages((prev) => [
          ...prev,
          {
            id: optimisticUserId,
            type: "user",
            role: "USER",
            content: trimmed,
          },
          {
            id: aiPlaceholderId,
            type: "ai",
            role: "AI",
            content: "",
          },
        ]);
      }

      setStreamingMessageId(aiPlaceholderId);
      setShowTypingIndicator(true);
      setIsAiThinking(true);

      const controller = new AbortController();
      abortControllerRef.current = controller;
      startFlushInterval();

      let streamSucceeded = false;
      let doneApplied = false;
      let wasAborted = false;
      let receivedStreamActivity = false;

      try {
        await streamMessage(
          uid,
          trimmed,
          {
            onStart: (data) => {
              receivedStreamActivity = true;
              const aiId = data.messageUid || aiPlaceholderId;
              aiMessagePlaceholderIdRef.current = aiId;
              setStreamingMessageId(aiId);

              if (data.userMessage) {
                const normalizedUser = normalizeIntakeMessage(
                  data.userMessage as unknown as Record<string, unknown>
                );
                syncMessages((prev) =>
                  prev.map((m) => {
                    if (m.id === aiPlaceholderId) {
                      return { ...m, id: aiId };
                    }
                    if (m.id === optimisticUserId) {
                      return intakeMessageToBubble(normalizedUser);
                    }
                    return m;
                  })
                );
              }
            },
            onUserMessage: (data) => {
              receivedStreamActivity = true;
              if (!data.id) return;
              syncMessages((prev) =>
                prev.map((m) =>
                  m.id === optimisticUserId
                    ? { ...m, id: data.id, sequence: data.sequence }
                    : m
                )
              );
            },
            onToken: (data) => {
              receivedStreamActivity = true;
              const chunk = data.content ?? "";
              if (!chunk) return;

              if (!firstTokenReceivedRef.current) {
                appendTokenToStream(chunk);
                return;
              }

              tokenBufferRef.current += chunk;
            },
            onToolStart: (data) => {
              receivedStreamActivity = true;
              flushTokenBuffer();

              // Full-panel BUILDING SCOPE only for first-plan generation tools
              if (
                !scopeGeneratedRef.current &&
                SCOPE_GENERATION_TOOLS.has(data.toolName)
              ) {
                setScopeBuildActive(true);
                if (progressPeakRef.current < 0) {
                  setScopeProgressStep("listening");
                  setScopeProgressLabel("Understanding the matter…");
                  progressPeakRef.current = 0;
                }
                advanceScopeProgress(data.toolName);
              }

              if (currentAiTextRef.current.trim()) {
                freezeAiPlaceholderAndStartNew();
              }

              const toolBubbleId = `tool-${data.toolName}-${Date.now()}`;
              syncMessages((prev) => [
                ...prev,
                {
                  id: toolBubbleId,
                  type: "tool",
                  toolName: data.toolName,
                  humanLabel:
                    data.humanLabel ||
                    thinkingCopyFor(data.toolName).running ||
                    FRIENDLY_TOOL_LABELS[data.toolName] ||
                    TOOL_LABELS[data.toolName] ||
                    "Working…",
                  toolStatus: "running",
                },
              ]);
              setHasActiveToolCall(true);
              activeToolBubbles.current[data.toolName] = toolBubbleId;
            },
            onToolResult: (data) => {
              const bubbleId = activeToolBubbles.current[data.toolName];
              if (bubbleId) {
                syncMessages((prev) =>
                  prev.map((m) =>
                    m.id === bubbleId
                      ? {
                          ...m,
                          toolStatus: data.success ? "success" : "failed",
                          humanLabel: data.success
                            ? thinkingCopyFor(data.toolName).done
                            : m.humanLabel,
                          toolError: data.success
                            ? undefined
                            : friendlyToolError(data.error),
                        }
                      : m
                  )
                );
              }
              setHasActiveToolCall(false);
              if (data.success && REQUEST_TOOLS.has(data.toolName)) {
                requestChangedRef.current?.();
              }
            },
            onScopeGenerated: (data) => {
              receivedStreamActivity = true;
              flushTokenBuffer();
              setScopeProgressStep("ready");
              setScopeProgressLabel("Scope ready");
              applyScopeUpdate(data.scope);
            },
            onScopeUpdated: (data) => {
              receivedStreamActivity = true;
              flushTokenBuffer();
              applyScopeUpdate(data.scope);
              setChatMode((prev) =>
                prev === "SCOPE_CONFIRMED" ? prev : "SCOPE_GENERATED"
              );
            },
            onDone: (data) => {
              receivedStreamActivity = true;
              flushTokenBuffer();
              streamSucceeded = true;
              setShowTypingIndicator(false);

              const placeholderId = aiMessagePlaceholderIdRef.current;

              if (data.aiMessageId && placeholderId) {
                syncMessages((prev) =>
                  prev.map((m) =>
                    m.id === placeholderId ? { ...m, id: data.aiMessageId! } : m
                  )
                );
                doneApplied = true;
              } else {
                doneApplied = applyLegacyDoneEvent(data, optimisticUserId);
              }

              if (data.scopeGenerated && data.scope) {
                applyScopeUpdate(data.scope);
              }

              if (data.chatMode) {
                setChatMode(data.chatMode);
              } else if (data.scopeGenerated || data.scope) {
                setChatMode((prev) =>
                  prev === "SCOPE_CONFIRMED" ? prev : "SCOPE_GENERATED"
                );
              }
            },
            onError: (data) => {
              if (data.aiPolicy) aiPolicyDenialRef.current = data.aiPolicy;
              throw new Error(data.message || "Stream error");
            },
          },
          controller.signal
        );
        streamSucceeded = true;
      } catch (err: unknown) {
        const policyDenial = aiPolicyDenialRef.current;
        if (policyDenial) {
          // The client's AI policy declined the agent: replace the empty AI placeholder with the
          // policy notice (rendered by ChatMessage) and stop. Not an error, so no toast and no retry.
          aiPolicyDenialRef.current = null;
          reportAiPolicyRefusal(policyDenial.clientProfileUid);
          const placeholderId = aiMessagePlaceholderIdRef.current;
          syncMessages((prev) => [
            ...prev.filter((m) => !((m.id === placeholderId || m.id === aiPlaceholderId) && !m.content)),
            { id: `ai-policy-${Date.now()}`, type: "ai_policy", role: "SYSTEM", aiPolicy: policyDenial, createdAt: new Date().toISOString() },
          ]);
          finalizeStream();
          return;
        }
        const isAbort =
          err instanceof Error &&
          (err.name === "AbortError" || err.message.includes("aborted"));

        if (isAbort) {
          wasAborted = true;
          const placeholderId = aiMessagePlaceholderIdRef.current;
          if (placeholderId) {
            syncMessages((prev) =>
              prev.map((m) =>
                m.id === placeholderId ? { ...m, cancelled: true } : m
              )
            );
          }
          syncMessages((prev) =>
            prev.map((m) =>
              m.type === "tool" && m.toolStatus === "running"
                ? {
                    ...m,
                    toolStatus: "failed",
                    toolError: "Stopped",
                    humanLabel: "Stopped",
                  }
                : m
            )
          );
          finalizeStream();
          void reconcileScopeAfterInterrupt();
          if (messageQueueRef.current.length > 0) toast("Stopped — next queued message will send", { duration: 4000 });
          return;
        }

        if (!streamSucceeded) {
          const message =
            err instanceof Error
              ? err.message
              : "Connection error. Please try again.";
          toast.error(message);

          // Mid-stream failure (tools / progress already ran): keep UI, refresh
          // from server, do NOT re-send — that would duplicate the agent run.
          if (receivedStreamActivity) {
            syncMessages((prev) =>
              prev.map((m) =>
                m.type === "tool" && m.toolStatus === "running"
                  ? {
                      ...m,
                      toolStatus: "failed",
                      toolError: friendlyToolError(message) || message,
                      humanLabel: "Interrupted",
                    }
                  : m
              )
            );
            finalizeStream();
            void reconcileScopeAfterInterrupt();
            try {
              await refreshMessagesFromServer();
            } catch {
              // ignore refresh errors
            }
            return;
          }

          const placeholderId = aiMessagePlaceholderIdRef.current;
          syncMessages((prev) =>
            prev.filter(
              (m) => m.id !== optimisticUserId && m.id !== placeholderId
            )
          );
          await fallbackSendMessage(trimmed, optimisticUserId);
          return;
        }
      }

      finalizeStream();

      if (streamSucceeded && !wasAborted) {
        await refreshMessagesFromServer();
        if (!doneApplied) {
          hasLocalMessagesRef.current = true;
          setHasLocalMessages(true);
        }
      }
    },
    [
      uid,
      startFlushInterval,
      flushTokenBuffer,
      finalizeStream,
      fallbackSendMessage,
      appendTokenToStream,
      applyLegacyDoneEvent,
      syncMessages,
      refreshMessagesFromServer,
      freezeAiPlaceholderAndStartNew,
      applyScopeUpdate,
      reconcileScopeAfterInterrupt,
      advanceScopeProgress,
    ]
  );

  const drainQueue = useCallback(async () => {
    if (drainScheduledRef.current || isBusyRef.current) return;
    const next = messageQueueRef.current.shift();
    setQueueCount(messageQueueRef.current.length);
    if (!next) return;

    drainScheduledRef.current = true;
    try {
      await executeSend(next.content, next.id);
    } finally {
      drainScheduledRef.current = false;
      if (messageQueueRef.current.length > 0 && !isBusyRef.current) {
        void drainQueue();
      }
    }
  }, [executeSend]);

  const sendMessage = useCallback(
    async (content: string) => {
      const trimmed = content.trim();
      if (!trimmed) return;

      const intent = detectChatIntent(trimmed);

      // Queue follow-ups while Lysp is busy (except reset/undo which wait for idle)
      if (isBusyRef.current || isAiThinking) {
        if (intent === "reset" || intent === "undo") {
          toast("Wait for Lysp to finish, or press Stop first");
          return;
        }
        const queuedId = `queued-${Date.now()}-${++optimisticIdRef.current}`;
        messageQueueRef.current.push({ id: queuedId, content: trimmed });
        setQueueCount(messageQueueRef.current.length);
        hasLocalMessagesRef.current = true;
        setHasLocalMessages(true);
        syncMessages((prev) => [
          ...prev,
          {
            id: queuedId,
            type: "user",
            role: "USER",
            content: trimmed,
            queued: true,
            createdAt: new Date().toISOString(),
          },
        ]);
        return;
      }

      if (intent === "reset" || intent === "undo") {
        hasLocalMessagesRef.current = true;
        setHasLocalMessages(true);
        isBusyRef.current = true;
        const optimisticUserId = `temp-${Date.now()}-${++optimisticIdRef.current}`;
        const ackId = `local-ack-${Date.now()}`;

        syncMessages((prev) => [
          ...prev,
          {
            id: optimisticUserId,
            type: "user",
            role: "USER",
            content: trimmed,
            createdAt: new Date().toISOString(),
          },
        ]);

        setIsAiThinking(true);
        setShowTypingIndicator(true);
        try {
          if (intent === "reset") {
            if (!localActions?.onResetScope) {
              toast.error("Unable to reset scope right now");
              return;
            }
            await localActions.onResetScope();
            messageQueueRef.current = [];
            setQueueCount(0);
            syncMessages((prev) => [
              ...prev.filter((m) => !m.queued),
              {
                id: ackId,
                type: "ai",
                role: "AI",
                content:
                  "All clear — I've wiped the scope. Tell me about the matter again and I'll build a fresh plan.",
                createdAt: new Date().toISOString(),
              },
            ]);
            toast.success("Scope cleared");
          } else {
            if (!localActions?.onUndoScope) {
              toast.error("Unable to undo right now");
              return;
            }
            const ok = await localActions.onUndoScope();
            if (!ok) {
              syncMessages((prev) => [
                ...prev,
                {
                  id: ackId,
                  type: "ai",
                  role: "AI",
                  content:
                    "There's nothing left to undo. Make a change first, or ask me to adjust something in chat.",
                  createdAt: new Date().toISOString(),
                },
              ]);
            } else {
              syncMessages((prev) => [
                ...prev,
                {
                  id: ackId,
                  type: "ai",
                  role: "AI",
                  content:
                    "Undone — I restored the previous version of the scope. You can keep editing or ask for another change.",
                  createdAt: new Date().toISOString(),
                },
              ]);
              toast.success("Last scope change undone");
            }
          }
        } catch (err: unknown) {
          const e = err as { response?: { data?: { message?: string } }; message?: string };
          toast.error(e.response?.data?.message || e.message || "Action failed");
          syncMessages((prev) =>
            prev.filter((m) => m.id !== optimisticUserId)
          );
        } finally {
          setIsAiThinking(false);
          setShowTypingIndicator(false);
          isBusyRef.current = false;
          void drainQueue();
        }
        return;
      }

      await executeSend(trimmed);
      void drainQueue();
    },
    [
      isAiThinking,
      localActions,
      syncMessages,
      executeSend,
      drainQueue,
    ]
  );

  const removeQueuedMessage = useCallback(
    (messageId: string) => {
      messageQueueRef.current = messageQueueRef.current.filter(
        (m) => m.id !== messageId
      );
      setQueueCount(messageQueueRef.current.length);
      syncMessages((prev) => prev.filter((m) => m.id !== messageId));
    },
    [syncMessages]
  );

  const stopStreaming = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    } else {
      flushTokenBuffer();
      finalizeStream();
      void drainQueue();
    }
  }, [flushTokenBuffer, finalizeStream, drainQueue]);

  useEffect(() => {
    return () => {
      clearFlushInterval();
      abortControllerRef.current?.abort();
    };
  }, [clearFlushInterval]);

  // R10 manual path: the AI-policy notice in the thread asks for a manual scope. ChatMessage raises a
  // window event (it has no access to this hook); start a blank editable scope and show it.
  useEffect(() => {
    const onManual = (event: Event) => {
      const detail = (event as CustomEvent<{ surface?: string }>).detail;
      if (detail?.surface !== "intake") return;
      void (async () => {
        try {
          const manual = await intakeApi.startManualScope(uid);
          applyScopeUpdate(manual);
          syncMessages((prev) => prev.filter((m) => m.type !== "ai_policy"));
          toast.success("Manual scope started. Add phases, tasks and hours in the scope panel.");
        } catch (err: unknown) {
          const e = err as { response?: { data?: { message?: string } }; message?: string };
          toast.error(e.response?.data?.message || e.message || "Could not start a manual scope");
        }
      })();
    };
    window.addEventListener(AI_POLICY_MANUAL_EVENT, onManual);
    return () => window.removeEventListener(AI_POLICY_MANUAL_EVENT, onManual);
  }, [uid, applyScopeUpdate, syncMessages]);

  const shownMessages = useMemo(
    () => visibleBubbles(messages, scope !== null || scopeGenerated),
    [messages, scope, scopeGenerated]
  );

  return {
    messages: shownMessages,
    isAiThinking,
    hasActiveToolCall,
    showTypingIndicator,
    streamingMessageId,
    sendMessage,
    stopStreaming,
    removeQueuedMessage,
    queueCount,
    scopeProgressStep,
    scopeProgressLabel,
    scopeBuildActive,
    scopeGenerated,
    scope,
    setScope,
    setScopeGenerated,
    chatMode,
    setChatMode,
    refreshMessagesFromServer,
  };
}
