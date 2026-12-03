import { apiClient } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { resolveBackendUrl } from "@/lib/api/baseUrl";

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body?: string | null;
  linkUrl?: string | null;
  resourceType?: string | null;
  resourceUid?: string | null;
  read: boolean;
  readAt?: string | null;
  createdAt?: string | null;
}

/** Fired in this tab whenever notifications are marked read, so the menu badge, bell and page stay in step. */
export const NOTIFICATIONS_CHANGED_EVENT = "lysp:notifications-changed";

function announceChange() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED_EVENT));
}

export async function listNotifications(
  unreadOnly = false,
  limit = 50,
  offset = 0
): Promise<AppNotification[]> {
  const res = await apiClient.get<AppNotification[]>(ENDPOINTS.NOTIFICATIONS.LIST, {
    params: { unreadOnly, limit, offset },
  });
  return res.data;
}

export async function getUnreadNotificationCount(): Promise<number> {
  const res = await apiClient.get<{ count: number }>(
    ENDPOINTS.NOTIFICATIONS.UNREAD_COUNT
  );
  return res.data.count ?? 0;
}

export async function markNotificationRead(
  uid: string
): Promise<AppNotification> {
  const res = await apiClient.post<AppNotification>(
    ENDPOINTS.NOTIFICATIONS.MARK_READ(uid)
  );
  announceChange();
  return res.data;
}

export async function markAllNotificationsRead(): Promise<number> {
  const res = await apiClient.post<{ marked: number }>(
    ENDPOINTS.NOTIFICATIONS.MARK_ALL_READ
  );
  announceChange();
  return res.data.marked ?? 0;
}

const NOTIFICATION_CHANNEL = "lysp-notifications";

/** "stream" is received on this browser's own live connection; "relay" came from another tab. */
export type NotificationSource = "stream" | "relay";
const NOTIFICATION_STREAM_LOCK = "lysp-notifications-stream";

/**
 * Reads one notification SSE response until it ends or the signal aborts. The stream is
 * a long-lived HTTP request, and browsers allow only a handful of concurrent HTTP/1.1
 * connections per origin, so callers must hold at most one of these per browser.
 */
async function readNotificationStream(
  token: string,
  signal: AbortSignal,
  onNotification: (n: AppNotification, source: NotificationSource) => void,
  onError?: () => void
): Promise<void> {
  const url = resolveBackendUrl(ENDPOINTS.NOTIFICATIONS.STREAM);
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "text/event-stream",
        Authorization: `Bearer ${token}`,
      },
      signal,
    });
    if (!res.ok || !res.body) {
      onError?.();
      return;
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split("\n\n");
      buffer = parts.pop() ?? "";
      for (const block of parts) {
        const lines = block.replace(/\r\n/g, "\n").split("\n");
        let event = "message";
        const dataLines: string[] = [];
        for (const line of lines) {
          if (!line || line.startsWith(":")) continue;
          if (line.startsWith("event:")) event = line.slice(6).trim();
          else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
        }
        if (event !== "notification" || dataLines.length === 0) continue;
        try {
          onNotification(JSON.parse(dataLines.join("\n")) as AppNotification, "stream");
        } catch {
          /* ignore malformed */
        }
      }
    }
  } catch (err) {
    if ((err as { name?: string })?.name !== "AbortError") {
      onError?.();
    }
  }
}

/**
 * Subscribes to live notifications. Every open tab used to hold its own stream, and with
 * several tabs on the app the browser's per-origin connection cap was used up by streams that
 * never end, so every other API request to the backend queued and never returned. Now one tab
 * per browser holds the stream (a Web Lock elects it) and relays each notification to the other
 * tabs over a BroadcastChannel. When the holder closes, another waiting tab takes over.
 */
export function openNotificationStream(
  onNotification: (n: AppNotification, source: NotificationSource) => void,
  onError?: () => void
): () => void {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("token") : null;
  if (!token || token === "mock-client-token") {
    return () => undefined;
  }

  const controller = new AbortController();
  const canShare =
    typeof navigator !== "undefined" &&
    "locks" in navigator &&
    typeof BroadcastChannel !== "undefined";

  if (!canShare) {
    void readNotificationStream(token, controller.signal, onNotification, onError);
    return () => controller.abort();
  }

  const channel = new BroadcastChannel(NOTIFICATION_CHANNEL);
  channel.onmessage = (event: MessageEvent) => {
    const data = event.data as { type?: string; payload?: AppNotification } | null;
    if (data?.type === "notification" && data.payload) {
      onNotification(data.payload, "relay");
    }
  };

  navigator.locks
    .request(NOTIFICATION_STREAM_LOCK, { signal: controller.signal }, () =>
      readNotificationStream(
        token,
        controller.signal,
        (n) => {
          onNotification(n, "stream");
          channel.postMessage({ type: "notification", payload: n });
        },
        onError
      )
    )
    .catch((err: unknown) => {
      if ((err as { name?: string })?.name !== "AbortError") {
        onError?.();
      }
    });

  return () => {
    controller.abort();
    channel.close();
  };
}
