"use client";

import { useEffect, useState } from "react";
import {
  NOTIFICATIONS_CHANGED_EVENT,
  getUnreadNotificationCount,
} from "@/lib/api/modules/notifications";

const POLL_MS = 20000;

/** The signed-in person's unread notification count, kept fresh by polling and by mark-read events. */
export function useUnreadNotificationCount(enabled = true): number {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const load = () => {
      getUnreadNotificationCount()
        .then((n) => {
          if (active) setCount(n);
        })
        .catch(() => {
          /* keep the last count while offline */
        });
    };
    load();
    const timer = setInterval(load, POLL_MS);
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, load);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, load);
    };
  }, [enabled]);

  return count;
}
