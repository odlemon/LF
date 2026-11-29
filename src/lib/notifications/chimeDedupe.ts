/**
 * One chime per notification, however it reaches this browser.
 *
 * A notification can arrive on the live stream (in the one tab that holds it) and also be found by the
 * 20-second poll of every open tab. Each tab already ignores ids it has seen; this registry makes the
 * chime itself once-only across tabs: the first tab to claim an id plays the chime, every later claim
 * of the same id, from the stream or a poll in any tab, is refused. Claims are kept in localStorage for
 * a short while and pruned, and everything here is safe when storage is blocked.
 */

export const CHIMED_STORAGE_KEY = "lysp.notifications.chimed";

/** How long a claimed id is remembered. Longer than the poll interval, so a poll never chimes again. */
export const CHIME_CLAIM_TTL_MS = 10 * 60 * 1000;
const MAX_CLAIMS = 200;

type StorageLike = Pick<Storage, "getItem" | "setItem">;

/** Claims made by this page, so a tab with blocked storage still never chimes twice for one id. */
const sessionClaims = new Set<string>();

function defaultStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readClaims(storage: StorageLike | null, now: number): Record<string, number> {
  try {
    const raw = storage?.getItem(CHIMED_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const fresh: Record<string, number> = {};
    for (const [id, at] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof at === "number" && now - at < CHIME_CLAIM_TTL_MS) fresh[id] = at;
    }
    return fresh;
  } catch {
    return {};
  }
}

/**
 * Claims the chime for these notification ids. Returns true when at least one id had not been claimed
 * by any tab yet, meaning the caller should play the chime once; all given ids are claimed either way.
 */
export function claimChime(
  ids: readonly string[],
  storage: StorageLike | null = defaultStorage(),
  now: number = Date.now(),
  localClaims: Set<string> = sessionClaims
): boolean {
  const unique = Array.from(new Set(ids.filter((id) => typeof id === "string" && id.length > 0)));
  if (unique.length === 0) return false;
  const claims = readClaims(storage, now);
  const unclaimed = unique.filter((id) => !(id in claims) && !localClaims.has(id));
  for (const id of unique) {
    claims[id] = claims[id] ?? now;
    localClaims.add(id);
  }
  const kept = Object.entries(claims)
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_CLAIMS);
  try {
    storage?.setItem(CHIMED_STORAGE_KEY, JSON.stringify(Object.fromEntries(kept)));
  } catch {
    /* storage blocked: this tab still remembers its own claims */
  }
  return unclaimed.length > 0;
}

export interface PolledNotification {
  id: string;
  read: boolean;
}

/**
 * The ids a poll found that should chime: unread, unknown to this tab (not already seen on the stream,
 * relayed from another tab or listed earlier), accepted by the surface's filter, and only once the
 * first list has loaded, so opening the app never chimes for the backlog.
 */
export function pollChimeCandidates<T extends PolledNotification>(
  polled: readonly T[],
  knownIds: ReadonlySet<string>,
  primed: boolean,
  passesFilter: (n: T) => boolean = () => true
): string[] {
  if (!primed) return [];
  return polled.filter((n) => !n.read && !knownIds.has(n.id) && passesFilter(n)).map((n) => n.id);
}
