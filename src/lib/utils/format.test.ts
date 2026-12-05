import { test } from "node:test";
import assert from "node:assert/strict";
import { localToday, formatCount, formatDate, formatDateTime, formatYearMonth, NO_DATE } from "./format.ts";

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

test("a payload of the wrong shape reads as absent instead of throwing", () => {
  assert.equal(formatDate([2026, 11, 30] as unknown as string), NO_DATE);
  assert.equal(formatDateTime(1795948276 as unknown as string), NO_DATE);
});

test("a month key renders as short month and year", () => {
  assert.equal(formatYearMonth("2026-11"), "Nov 2026");
  assert.equal(formatYearMonth("2027-01"), "Jan 2027");
  assert.equal(formatYearMonth(null), NO_DATE);
});

test("counts take the singular for exactly one", () => {
  assert.equal(formatCount(1, "page"), "1 page");
  assert.equal(formatCount(0, "page"), "0 pages");
  assert.equal(formatCount(12, "page"), "12 pages");
});

test("today is the local calendar day, not the UTC one", () => {
  assert.equal(localToday(new Date(2026, 11, 6, 0, 30)), "2026-12-06");
  assert.equal(localToday(new Date(2026, 11, 5, 23, 59)), "2026-12-05");
  assert.equal(localToday(new Date(2026, 0, 2, 12, 0)), "2026-01-02");
});
