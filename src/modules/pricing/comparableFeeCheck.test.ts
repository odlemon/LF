import { test } from "node:test";
import assert from "node:assert/strict";
import { comparableFeeWarning } from "./comparableFeeCheck.ts";

test("warns when the fee sits outside the comparable range", () => {
  const drivers = JSON.stringify({
    sampleSize: 8,
    comparableFeeCheck: { position: "BELOW", scenarioFee: 52500, comparableMinFee: 168593, comparableMaxFee: 2229676, comparableCount: 8, note: "The fee is 69% below the lowest of 8 comparable matters." },
  });
  assert.equal(comparableFeeWarning(drivers)?.comparableMinFee, 168593);
});

test("no warning inside the range, without a check, or on bad JSON", () => {
  assert.equal(comparableFeeWarning(JSON.stringify({ comparableFeeCheck: { position: "WITHIN" } })), null);
  assert.equal(comparableFeeWarning(JSON.stringify({ sampleSize: 3 })), null);
  assert.equal(comparableFeeWarning("{"), null);
  assert.equal(comparableFeeWarning(null), null);
});
