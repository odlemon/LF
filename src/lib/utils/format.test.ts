import { test } from "node:test";
import assert from "node:assert/strict";
import { formatDate, formatDateTime, NO_DATE } from "./format.ts";

test("a calendar date renders as day, short month, year without shifting a day", () => {
  assert.equal(formatDate("2026-11-30"), "30 Nov 2026");
  assert.equal(formatDate("2026-12-14"), "14 Dec 2026");
  assert.equal(formatDate("2026-09-01"), "1 Sep 2026");
});

test("a timestamp renders in the same style, with a 24-hour time when asked", () => {
  const local = new Date(2026, 10, 30, 9, 5);
  assert.equal(formatDate(local), "30 Nov 2026");
  assert.equal(formatDateTime(local), "30 Nov 2026, 09:05");
});

test("a missing or unreadable date reads as absent", () => {
  assert.equal(formatDate(null), NO_DATE);
  assert.equal(formatDate(""), NO_DATE);
  assert.equal(formatDate("not a date"), NO_DATE);
  assert.equal(formatDateTime(undefined), NO_DATE);
});
