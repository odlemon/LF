"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { beaconPageViews, flushPageViews, pageViews } from "@/lib/access/accessTracking";

/** Long enough for the layout's title effect to name the new page before the view is taken. */
const TITLE_SETTLE_MS = 400;
const FLUSH_EVERY_MS = 10_000;
const FLUSH_AT = 10;

/**
 * Records each route the signed-in person opens (path and page title only) for the System access
 * audit. Mounted inside the authenticated firm and portal shells; renders nothing.
 */
export function PageViewTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) return;
    const timer = window.setTimeout(() => {
      if (pageViews.record(pathname, document.title) && pageViews.size >= FLUSH_AT) {
        void flushPageViews();
      }
    }, TITLE_SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  useEffect(() => {
    const interval = window.setInterval(() => void flushPageViews(), FLUSH_EVERY_MS);
    const onHidden = () => {
      if (document.visibilityState === "hidden") beaconPageViews();
    };
    window.addEventListener("pagehide", beaconPageViews);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("pagehide", beaconPageViews);
      document.removeEventListener("visibilitychange", onHidden);
    };
  }, []);

  return null;
}
