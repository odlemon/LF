import { resolveBackendUrl } from "@/lib/api/baseUrl";
import { PageViewQueue } from "@/lib/utils/pageViewTracker";

/**
 * System access tracking in the browser: page views (batched) and sign-out. Uses fetch rather
 * than the shared axios client so a tracking call never triggers the client's "mutated" refreshes
 * or its sign-out-on-401 handling.
 */

const PAGE_VIEWS = "/v1/audit/access/page-views";
const PAGE_VIEWS_BEACON = "/v1/audit/access/page-views/beacon";
const LOGOUT = "/v1/audit/access/logout";
const BATCH = 50;

export const pageViews = new PageViewQueue();

function currentToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const token = window.localStorage.getItem("token");
    return token && token !== "mock-client-token" ? token : null;
  } catch {
    return null;
  }
}

/** Sends queued views. A failed send puts them back for the next attempt. */
export async function flushPageViews(token: string | null = currentToken()): Promise<void> {
  if (!token || pageViews.size === 0) return;
  const views = pageViews.take(BATCH);
  try {
    const response = await fetch(resolveBackendUrl(PAGE_VIEWS), {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ views }),
    });
    if (!response.ok && response.status !== 401 && response.status !== 403) {
      pageViews.restore(views);
    }
  } catch {
    pageViews.restore(views);
  }
}

/**
 * The tab is closing or being hidden: hand the remaining views to `navigator.sendBeacon`, which
 * the browser delivers after the page is gone. A beacon cannot carry an Authorization header, so
 * the token travels in the body, as text/plain so no CORS preflight is needed.
 */
export function beaconPageViews(): void {
  const token = currentToken();
  if (!token || pageViews.size === 0 || typeof navigator === "undefined") return;
  const views = pageViews.take(BATCH);
  const body = new Blob([JSON.stringify({ token, views })], { type: "text/plain;charset=UTF-8" });
  let queued = false;
  try {
    queued = typeof navigator.sendBeacon === "function" && navigator.sendBeacon(resolveBackendUrl(PAGE_VIEWS_BEACON), body);
  } catch {
    queued = false;
  }
  if (!queued) pageViews.restore(views);
}

/**
 * Records the sign-out while the token still works, then lets the caller drop it. Pending page
 * views go first so the session reads in order. Never throws and never holds sign-out up for long.
 */
export async function recordSignOut(): Promise<void> {
  const token = currentToken();
  if (!token) return;
  const send = async () => {
    await flushPageViews(token);
    await fetch(resolveBackendUrl(LOGOUT), {
      method: "POST",
      keepalive: true,
      headers: { Authorization: `Bearer ${token}` },
    });
  };
  try {
    await Promise.race([send(), new Promise((resolve) => setTimeout(resolve, 1500))]);
  } catch {
    // Signing out must work even when the API cannot be reached.
  }
}
