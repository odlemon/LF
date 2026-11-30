import { test } from "node:test";
import assert from "node:assert/strict";
import { PageViewQueue, sanitizePath } from "./pageViewTracker.ts";

test("only the path is kept: query strings and fragments never leave the page", () => {
  assert.equal(sanitizePath("/client-portal/rates?token=abc#top"), "/client-portal/rates");
  assert.equal(sanitizePath("/reset-password#token=xyz"), "/reset-password");
  assert.equal(sanitizePath("https://evil.example/x"), null);
  assert.equal(sanitizePath("//evil.example/x"), null);
  assert.equal(sanitizePath(""), null);
  assert.equal(sanitizePath(undefined), null);
});

test("a rapid repeat of the same path is one view", () => {
  let clock = 1_000_000;
  const queue = new PageViewQueue({ dedupeWindowMs: 2000, now: () => clock });
  assert.equal(queue.record("/ratebook", "Ratebook"), true);
  clock += 300;
  assert.equal(queue.record("/ratebook?client=1", "Ratebook"), false);
  clock += 500;
  assert.equal(queue.record("/ratebook", "Ratebook"), false);
  assert.equal(queue.size, 1);
});

test("a different path, or the same path after the window, is a new view", () => {
  let clock = 2_000_000;
  const queue = new PageViewQueue({ dedupeWindowMs: 2000, now: () => clock });
  queue.record("/ratebook", "Ratebook");
  clock += 100;
  assert.equal(queue.record("/preflight", "Preflight"), true);
  clock += 100;
  assert.equal(queue.record("/ratebook", "Ratebook"), true);
  clock += 2500;
  assert.equal(queue.record("/ratebook", "Ratebook"), true);
  assert.deepEqual(
    queue.take().map((v) => v.path),
    ["/ratebook", "/preflight", "/ratebook", "/ratebook"]
  );
  assert.equal(queue.size, 0);
});

test("views carry an ISO timestamp and a bounded title, and batches restore after a failed send", () => {
  const queue = new PageViewQueue({ now: () => Date.UTC(2026, 10, 30, 9, 5), maxQueued: 3 });
  queue.record("/a", "x".repeat(400));
  const [view] = queue.take();
  assert.equal(view.occurredAt, "2026-11-30T09:05:00.000Z");
  assert.equal(view.title.length, 255);
  queue.restore([view]);
  assert.equal(queue.size, 1);
});

test("the queue stays bounded while the API is unreachable, dropping the oldest", () => {
  let clock = 0;
  const queue = new PageViewQueue({ maxQueued: 2, now: () => (clock += 5000) });
  queue.record("/one");
  queue.record("/two");
  queue.record("/three");
  assert.deepEqual(
    queue.take().map((v) => v.path),
    ["/two", "/three"]
  );
});
