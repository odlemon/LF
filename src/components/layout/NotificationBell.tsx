"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import toast from "react-hot-toast";
import { HiArrowUpRight, HiOutlineBell } from "react-icons/hi2";
import {
  type AppNotification,
  type NotificationSource,
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  NOTIFICATIONS_CHANGED_EVENT,
  markNotificationRead,
  openNotificationStream,
} from "@/lib/api/modules/notifications";
import { installChimeUnlock, playChime } from "@/lib/notifications/chime";
import { claimChime, pollChimeCandidates } from "@/lib/notifications/chimeDedupe";
import { showDesktopAlert } from "@/lib/notifications/desktopAlerts";
import {
  isLiveAlert,
  readSoundEnabled,
  shouldChime,
} from "@/lib/notifications/preferences";
import { useNotificationSound } from "@/hooks/useNotificationSound";
import { Skeleton } from "@/components/ui/Skeleton";

function timeAgo(iso?: string | null): string {
  if (!iso) return "";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const sec = Math.floor((Date.now() - t) / 1000);
  if (sec < 60) return "Just now";
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`;
  return `${Math.floor(sec / 86400)}d ago`;
}

export function NotificationBell({
  emptyTitle = "No notifications yet",
  emptyBody = "When deep pricing research finishes, you will see it here.",
  toastFilter,
}: {
  emptyTitle?: string;
  emptyBody?: string;
  toastFilter?: (n: AppNotification) => boolean;
} = {}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const knownIdsRef = useRef<Set<string>>(new Set());
  const primedRef = useRef(false);
  const { soundEnabled, setSoundEnabled } = useNotificationSound();

  const refresh = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    try {
      const [list, count] = await Promise.all([
        listNotifications(false),
        getUnreadNotificationCount(),
      ]);
      // New unread notifications the stream did not deliver to this tab (stream down, or it missed them)
      // still chime, once per id across the stream, the poll and every open tab.
      const missed = pollChimeCandidates(list, knownIdsRef.current, primedRef.current, toastFilter);
      setItems(list);
      setUnread(count);
      for (const n of list) {
        knownIdsRef.current.add(n.id);
      }
      primedRef.current = true;
      if (missed.length > 0 && readSoundEnabled() && claimChime(missed)) {
        playChime();
      }
    } catch {
      /* ignore while offline */
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  }, [toastFilter]);

  const ingestNotification = useCallback(
    (n: AppNotification, source: NotificationSource = "stream") => {
      const isNew = !knownIdsRef.current.has(n.id);
      knownIdsRef.current.add(n.id);
      setItems((prev) => {
        if (prev.some((x) => x.id === n.id)) return prev;
        return [n, ...prev].slice(0, 50);
      });
      if (!n.read) {
        setUnread((c) => c + (isNew ? 1 : 0));
      }
      // The toast filter also decides the sound and the OS alert, so a filtered-out
      // notification is silent on every channel.
      const alert = {
        isNew,
        primed: primedRef.current,
        read: n.read,
        passesFilter: toastFilter ? toastFilter(n) : true,
      };
      if (!isLiveAlert(alert)) return;
      // No on-screen toast for incoming notifications: they surface through the bell badge
      // and the list. The sound and the OS alert below still follow the user's settings.
      if (
        shouldChime({ ...alert, fromStream: source === "stream", soundEnabled: readSoundEnabled() }) &&
        claimChime([n.id])
      ) {
        playChime();
      }
      showDesktopAlert(n);
    },
    [toastFilter]
  );

  useEffect(() => {
    installChimeUnlock();
  }, []);

  useEffect(() => {
    Promise.all([listNotifications(false), getUnreadNotificationCount()])
      .then(([list, count]) => {
        setItems(list);
        setUnread(count);
        for (const n of list) {
          knownIdsRef.current.add(n.id);
        }
        primedRef.current = true;
      })
      .catch(() => {
        /* ignore while offline */
      });
    const poll = setInterval(() => {
      void refresh({ silent: true });
    }, 20000);
    const closeStream = openNotificationStream(ingestNotification, () => {
      /* SSE failed — poll covers it */
    });
    return () => {
      clearInterval(poll);
      closeStream();
    };
  }, [ingestNotification, refresh]);

  // Marking read elsewhere (the notifications page) refreshes this list and count.
  useEffect(() => {
    const onChanged = () => void refresh({ silent: true });
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, onChanged);
  }, [refresh]);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) {
      setPos(null);
      return;
    }
    const rect = triggerRef.current.getBoundingClientRect();
    setPos({
      top: rect.bottom + 10,
      right: Math.max(8, window.innerWidth - rect.right),
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(event: MouseEvent) {
      const t = event.target as Node;
      if (triggerRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      setOpen(false);
    }
    function onRepos() {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      setPos({
        top: rect.bottom + 10,
        right: Math.max(8, window.innerWidth - rect.right),
      });
    }

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("resize", onRepos);
    window.addEventListener("scroll", onRepos, true);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("resize", onRepos);
      window.removeEventListener("scroll", onRepos, true);
    };
  }, [open]);

  const onOpen = async () => {
    const next = !open;
    setOpen(next);
    if (next) {
      await refresh();
    }
  };

  const markRead = async (n: AppNotification) => {
    if (n.read) return;
    try {
      await markNotificationRead(n.id);
      setItems((prev) =>
        prev.map((x) => (x.id === n.id ? { ...x, read: true } : x))
      );
      setUnread((c) => Math.max(0, c - 1));
    } catch {
      toast.error("Could not mark notification read");
    }
  };

  const onClickLink = (event: React.MouseEvent<HTMLAnchorElement>, n: AppNotification) => {
    void markRead(n);
    const opensElsewhere =
      event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    if (!opensElsewhere) setOpen(false);
  };

  const onMarkAll = async () => {
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((x) => ({ ...x, read: true })));
      setUnread(0);
    } catch {
      toast.error("Could not mark notifications read");
    }
  };

  const panel =
    open &&
    pos &&
    typeof document !== "undefined" &&
    createPortal(
      <div
        ref={panelRef}
        style={{ top: pos.top, right: pos.right }}
        className="fixed z-[200] w-[360px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[2rem] border border-border bg-surface shadow-[0_12px_40px_rgba(0,0,0,0.12)] animate-fade-in"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <p className="text-xs font-semibold text-ink">Notifications</p>
            <p className="mt-0.5 text-[10px] font-medium text-ink/60">
              {unread > 0 ? `${unread} unread` : "You are up to date"}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={soundEnabled}
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full py-1.5 text-[10px] font-semibold text-ink/60 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              <span
                aria-hidden="true"
                className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                  soundEnabled ? "bg-ink" : "bg-border"
                }`}
              >
                <span
                  className={`absolute left-0.5 h-3 w-3 rounded-full bg-canvas shadow transition-transform ${
                    soundEnabled ? "translate-x-3" : "translate-x-0"
                  }`}
                />
              </span>
              Sound
            </button>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => void onMarkAll()}
                className="cursor-pointer text-[10px] font-semibold text-ink/60 hover:text-ink py-1.5 -my-1.5"
              >
                Mark all read
              </button>
            )}
          </div>
        </div>

        <div className="max-h-[380px] overflow-y-auto rates-scrollable">
          {loading && items.length === 0 ? (
            <div role="status" aria-busy="true" className="space-y-1 py-1.5">
              <span className="sr-only">Loading notifications</span>
              {[0, 1, 2].map((i) => (
                <div key={i} className="px-4 py-3">
                  <Skeleton className="h-3 w-3/5" />
                  <Skeleton className="mt-2 h-2.5 w-11/12" />
                  <Skeleton className="mt-2 h-2 w-16" />
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-xs font-semibold text-ink/70">{emptyTitle}</p>
              <p className="mt-1.5 text-[10px] leading-relaxed text-ink/60">{emptyBody}</p>
            </div>
          ) : (
            <ul className="py-1.5">
              {items.map((n) => (
                <li key={n.id}>
                  {n.linkUrl ? (
                    <Link
                      href={n.linkUrl}
                      onClick={(event) => onClickLink(event, n)}
                      onAuxClick={(event) => onClickLink(event, n)}
                      className={`group block cursor-pointer hover:bg-hover focus-visible:bg-hover focus-visible:outline-none w-full border-b border-border/60 px-4 py-3 text-left transition-colors last:border-0 ${!n.read ? "bg-primary/[0.04]" : ""}`}
                    >
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                          n.read ? "bg-transparent" : "bg-primary"
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold leading-snug text-ink">
                          {n.title}
                        </p>
                        {n.body && (
                          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-ink/60">
                            {n.body}
                          </p>
                        )}
                        <p className="mt-1.5 flex items-center gap-2 text-[10px] font-medium text-ink/60">
                          <span>{timeAgo(n.createdAt)}</span>
                          {n.linkUrl ? (
                            <span className="inline-flex items-center gap-0.5 font-semibold text-ink/70 underline-offset-2 group-hover:text-ink group-hover:underline">
                              Open
                              <HiArrowUpRight aria-hidden="true" className="h-2.5 w-2.5" />
                            </span>
                          ) : !n.read ? (
                            <span className="font-semibold text-ink/50">Click to mark read</span>
                          ) : null}
                        </p>
                      </div>
                    </div>
                    </Link>
                  ) : !n.read ? (
                    <button
                      type="button"
                      onClick={() => void markRead(n)}
                      aria-label={`Mark "${n.title}" as read`}
                      className={`block cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40 w-full border-b border-border/60 px-4 py-3 text-left transition-colors last:border-0 ${!n.read ? "bg-primary/[0.04]" : ""}`}
                    >
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                          n.read ? "bg-transparent" : "bg-primary"
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold leading-snug text-ink">
                          {n.title}
                        </p>
                        {n.body && (
                          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-ink/60">
                            {n.body}
                          </p>
                        )}
                        <p className="mt-1.5 flex items-center gap-2 text-[10px] font-medium text-ink/60">
                          <span>{timeAgo(n.createdAt)}</span>
                          {n.linkUrl ? (
                            <span className="inline-flex items-center gap-0.5 font-semibold text-ink/70 underline-offset-2 group-hover:text-ink group-hover:underline">
                              Open
                              <HiArrowUpRight aria-hidden="true" className="h-2.5 w-2.5" />
                            </span>
                          ) : !n.read ? (
                            <span className="font-semibold text-ink/50">Click to mark read</span>
                          ) : null}
                        </p>
                      </div>
                    </div>
                    </button>
                  ) : (
                    <div className={`w-full border-b border-border/60 px-4 py-3 text-left transition-colors last:border-0 ${!n.read ? "bg-primary/[0.04]" : ""}`}>
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                          n.read ? "bg-transparent" : "bg-primary"
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold leading-snug text-ink">
                          {n.title}
                        </p>
                        {n.body && (
                          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-ink/60">
                            {n.body}
                          </p>
                        )}
                        <p className="mt-1.5 flex items-center gap-2 text-[10px] font-medium text-ink/60">
                          <span>{timeAgo(n.createdAt)}</span>
                          {n.linkUrl ? (
                            <span className="inline-flex items-center gap-0.5 font-semibold text-ink/70 underline-offset-2 group-hover:text-ink group-hover:underline">
                              Open
                              <HiArrowUpRight aria-hidden="true" className="h-2.5 w-2.5" />
                            </span>
                          ) : !n.read ? (
                            <span className="font-semibold text-ink/50">Click to mark read</span>
                          ) : null}
                        </p>
                      </div>
                    </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
        <Link
          href="/notifications"
          onClick={() => setOpen(false)}
          className="block border-t border-border px-4 py-3 text-center text-xs font-semibold text-ink/70 hover:bg-hover hover:text-ink"
        >
          View all notifications
        </Link>
      </div>,
      document.body
    );

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => void onOpen()}
        aria-label="Notifications"
        title="Notifications"
        className="relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border bg-surface text-ink/70 transition-colors hover:bg-hover hover:text-ink"
      >
        <HiOutlineBell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 h-4 min-w-[16px] rounded-full bg-primary px-1 text-center text-[9px] font-bold leading-4 text-on-primary">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {panel}
    </div>
  );
}
