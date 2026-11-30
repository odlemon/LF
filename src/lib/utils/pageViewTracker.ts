/**
 * System access page-view queue: the pure part of the route tracker (no browser APIs), so it can
 * be unit tested. The tracker records each route change here and flushes batches to the API.
 */

export interface PageView {
  path: string;
  title: string;
  occurredAt: string;
}

export interface PageViewQueueOptions {
  /** A repeat of the same path inside this window is one view, not two (re-renders, double effects). */
  dedupeWindowMs?: number;
  /** The most views kept while the API is unreachable; the oldest are dropped first. */
  maxQueued?: number;
  now?: () => number;
}

const MAX_PATH = 500;
const MAX_TITLE = 255;

/**
 * Only the path is ever recorded. Query strings and fragments can hold tokens (invite and reset
 * links), search text or client names, so they are cut off here before anything leaves the page.
 */
export function sanitizePath(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let path = raw.trim();
  const cut = path.search(/[?#]/);
  if (cut >= 0) path = path.slice(0, cut);
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  return path.length > MAX_PATH ? path.slice(0, MAX_PATH) : path;
}

export class PageViewQueue {
  private readonly dedupeWindowMs: number;
  private readonly maxQueued: number;
  private readonly now: () => number;
  private queue: PageView[] = [];
  private lastPath: string | null = null;
  private lastAt = 0;

  constructor(options: PageViewQueueOptions = {}) {
    this.dedupeWindowMs = options.dedupeWindowMs ?? 2000;
    this.maxQueued = options.maxQueued ?? 100;
    this.now = options.now ?? (() => Date.now());
  }

  /** Queues a view of this path; returns false when it is not a path or repeats the last one too soon. */
  record(rawPath: string | null | undefined, title?: string | null): boolean {
    const path = sanitizePath(rawPath);
    if (!path) return false;
    const at = this.now();
    if (path === this.lastPath && at - this.lastAt < this.dedupeWindowMs) {
      return false;
    }
    this.lastPath = path;
    this.lastAt = at;
    this.queue.push({
      path,
      title: (title || "").trim().slice(0, MAX_TITLE),
      occurredAt: new Date(at).toISOString(),
    });
    if (this.queue.length > this.maxQueued) {
      this.queue = this.queue.slice(this.queue.length - this.maxQueued);
    }
    return true;
  }

  get size(): number {
    return this.queue.length;
  }

  /** Takes up to `max` views off the front of the queue for sending. */
  take(max = 50): PageView[] {
    const batch = this.queue.slice(0, max);
    this.queue = this.queue.slice(batch.length);
    return batch;
  }

  /** Puts views back at the front after a failed send, keeping the queue bound. */
  restore(views: PageView[]): void {
    this.queue = [...views, ...this.queue].slice(-this.maxQueued);
  }
}
