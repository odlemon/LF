"use client";

import { useSyncExternalStore } from "react";
import { MAX_PEOPLE_PER_REQUEST, resolveFirmPeople } from "@/lib/api/modules/firm-people.api";

/*
 * Shows a firm user's name instead of the raw uid stored on audit fields ("agreed by", "recorded by", ...).
 * Every <PersonName> rendered in the same tick is resolved with one batched request; results are cached
 * for the session. While loading, or if the lookup fails, a neutral label is shown — never the raw uid.
 */

type Entry = { status: "pending" } | { status: "done"; name: string } | { status: "failed" };

const cache = new Map<string, Entry>();
const listeners = new Set<() => void>();
let queued = new Set<string>();
let flushScheduled = false;

function notify() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function flush() {
  flushScheduled = false;
  const uids = [...queued];
  queued = new Set();
  for (let start = 0; start < uids.length; start += MAX_PEOPLE_PER_REQUEST) {
    const batch = uids.slice(start, start + MAX_PEOPLE_PER_REQUEST);
    try {
      const people = await resolveFirmPeople(batch);
      const names = new Map(people.map((person) => [person.uid, person.name]));
      batch.forEach((uid) => cache.set(uid, names.has(uid) ? { status: "done", name: names.get(uid)! } : { status: "failed" }));
    } catch {
      batch.forEach((uid) => cache.set(uid, { status: "failed" }));
    }
    notify();
  }
}

function request(uid: string) {
  if (cache.has(uid)) return;
  cache.set(uid, { status: "pending" });
  queued.add(uid);
  if (!flushScheduled) {
    flushScheduled = true;
    queueMicrotask(() => void flush());
  }
}

function usePersonName(uid: string | null | undefined): Entry | undefined {
  const key = uid?.trim() || "";
  const entry = useSyncExternalStore(subscribe, () => (key ? cache.get(key) : undefined), () => undefined);
  if (key && !entry) request(key);
  return entry;
}

export function PersonName({ uid, fallback = "Unknown user" }: { uid: string | null | undefined; fallback?: string }) {
  const entry = usePersonName(uid);
  if (!uid?.trim()) return <>{fallback}</>;
  if (!entry || entry.status === "pending") {
    return <span className="inline-block h-3 w-20 animate-pulse rounded bg-field align-middle" aria-label="Loading name" />;
  }
  if (entry.status === "failed") return <>Firm user</>;
  return <span title={entry.name}>{entry.name}</span>;
}
