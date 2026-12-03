"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { HiArrowUpRight, HiOutlineBell } from "react-icons/hi2";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  type AppNotification,
  NOTIFICATIONS_CHANGED_EVENT,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/api/modules/notifications";
import { formatDateTime } from "@/lib/utils/format";
import { useUnreadNotificationCount } from "@/hooks/useUnreadNotificationCount";

const PAGE_SIZE = 50;

type Filter = "all" | "unread";

export default function NotificationsPage() {
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const shownCountRef = useRef(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const unread = useUnreadNotificationCount();

  // Reloads everything shown so far (marking read changes rows in place), keeping the paging position.
  const load = useCallback(() => {
    listNotifications(false, Math.max(PAGE_SIZE, shownCountRef.current), 0)
      .then((list) => {
        setItems(list);
        setHasMore(list.length >= Math.max(PAGE_SIZE, shownCountRef.current));
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const next = await listNotifications(false, PAGE_SIZE, items?.length ?? 0);
      setItems((prev) => [...(prev ?? []), ...next]);
      setHasMore(next.length === PAGE_SIZE);
    } catch {
      toast.error("Could not load more notifications");
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    load();
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, load);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, load);
  }, [load]);

  useEffect(() => {
    shownCountRef.current = items?.length ?? 0;
  }, [items]);
  const shown = useMemo(
    () => (items ?? []).filter((n) => (filter === "unread" ? !n.read : true)),
    [items, filter],
  );

  const markRead = async (n: AppNotification) => {
    if (n.read) return;
    try {
      await markNotificationRead(n.id);
    } catch {
      toast.error("Could not mark the notification read");
    }
  };

  const markAll = async () => {
    try {
      await markAllNotificationsRead();
    } catch {
      toast.error("Could not mark notifications read");
    }
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink/60">Inbox</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">Notifications</h1>
          <p className="mt-1 text-sm text-ink/60">
            {items === null ? "Everything sent to you, newest first." : unread > 0 ? `${unread} unread` : "You are up to date."}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div role="radiogroup" aria-label="Show notifications" className="inline-flex rounded-full border border-border bg-surface p-1">
            {(["all", "unread"] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={filter === value}
                onClick={() => setFilter(value)}
                className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  filter === value ? "bg-primary text-on-primary" : "text-ink/65 hover:text-ink"
                }`}
              >
                {value === "all" ? "All" : "Unread"}
              </button>
            ))}
          </div>
          {unread > 0 && (
            <Button variant="secondary" onClick={() => void markAll()}>
              Mark all read
            </Button>
          )}
        </div>
      </header>

      {items === null && !failed ? (
        <div role="status" aria-busy="true" className="divide-y divide-border rounded-3xl border border-border bg-surface">
          <span className="sr-only">Loading notifications</span>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="px-5 py-4">
              <Skeleton className="h-3.5 w-2/5" />
              <Skeleton className="mt-2.5 h-3 w-4/5" />
              <Skeleton className="mt-2.5 h-2.5 w-24" />
            </div>
          ))}
        </div>
      ) : failed && items === null ? (
        <div className="space-y-4">
          <EmptyState
            icon={<HiOutlineBell className="h-6 w-6" />}
            title="Notifications did not load"
            description="Check your connection and try again."
          />
          <div className="flex justify-center">
            <Button variant="secondary" onClick={load}>Try again</Button>
          </div>
        </div>
      ) : shown.length === 0 ? (
        <EmptyState
          icon={<HiOutlineBell className="h-6 w-6" />}
          title={filter === "unread" ? "Nothing unread" : "No notifications yet"}
          description={
            filter === "unread"
              ? "Everything has been read."
              : "Approvals, research results and client updates will appear here."
          }
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-surface">
          {shown.map((n) => {
            const content = (
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className={`mt-2 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-transparent" : "bg-primary"}`}
                />
                <div className="min-w-0 flex-1">
                  <p className={`text-sm leading-snug text-ink ${n.read ? "font-medium" : "font-bold"}`}>{n.title}</p>
                  {n.body && <p className="mt-1 text-sm leading-relaxed text-ink/65">{n.body}</p>}
                  <p className="mt-2 flex flex-wrap items-center gap-3 text-xs font-medium text-ink/60">
                    <span>{n.createdAt ? formatDateTime(n.createdAt) : ""}</span>
                    {n.linkUrl && (
                      <span className="inline-flex items-center gap-1 font-semibold text-ink/75">
                        Open <HiArrowUpRight aria-hidden="true" className="h-3 w-3" />
                      </span>
                    )}
                  </p>
                </div>
                {!n.read && !n.linkUrl && (
                  <span className="shrink-0 text-xs font-semibold text-ink/60">Mark read</span>
                )}
              </div>
            );
            const rowClass = `block w-full px-5 py-4 text-left transition-colors hover:bg-hover focus-visible:bg-hover focus-visible:outline-none ${
              n.read ? "" : "bg-primary/[0.04]"
            }`;
            return (
              <li key={n.id}>
                {n.linkUrl ? (
                  <Link href={n.linkUrl} onClick={() => void markRead(n)} className={rowClass}>
                    {content}
                  </Link>
                ) : (
                  <button type="button" onClick={() => void markRead(n)} className={`${rowClass} cursor-pointer`} aria-label={n.read ? n.title : `Mark "${n.title}" as read`}>
                    {content}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {hasMore && items !== null && (
        <div className="flex justify-center">
          <Button variant="secondary" disabled={loadingMore} onClick={() => void loadMore()}>
            {loadingMore ? "Loading" : "Load more"}
          </Button>
        </div>
      )}
    </div>
  );
}
