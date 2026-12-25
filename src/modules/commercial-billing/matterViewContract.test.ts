import { test } from "node:test";
import assert from "node:assert/strict";
import { requireMatterFinancials } from "./matterViewContract.ts";

test("Matter View accepts a current empty financials array", () => {
  assert.deepEqual(requireMatterFinancials([]), []);
});

test("Matter View preserves populated per-currency financials", () => {
  const rows = [{ currency: "USD", clientReductions: 10, writeDowns: 5, writeOffs: 2,
    unclassifiedReductions: 0, rejectionEvents: 1 }];
  assert.deepEqual(requireMatterFinancials(rows), rows);
});

test("Matter View rejects an omitted or null financials field instead of showing false zeroes", () => {
  assert.throws(() => requireMatterFinancials(undefined), /Matter totals were missing/);
  assert.throws(() => requireMatterFinancials(null), /Matter totals were missing/);
});
