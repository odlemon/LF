import test from "node:test";
import assert from "node:assert/strict";
import { isValidEmail, validateCounter, validateRejectReason } from "./validation.ts";

const ok = { feeEarnerLevelCode: "PARTNER", hours: 10, hourlyRate: 500 };

test("valid counter has no errors", () => {
  assert.deepEqual(validateCounter({ lines: [ok], party: "CLIENT" }), []);
});

test("empty lines, zero rate for client, duplicate grade, long comment", () => {
  assert.equal(validateCounter({ lines: [], party: "FIRM" }).length, 1);
  assert.equal(validateCounter({ lines: [{ ...ok, hourlyRate: 0 }], party: "CLIENT" }).length, 1);
  assert.equal(validateCounter({ lines: [{ ...ok, hourlyRate: 0 }], party: "FIRM" }).length, 0);
  assert.equal(validateCounter({ lines: [ok, ok], party: "FIRM" }).length, 1);
  assert.equal(validateCounter({ lines: [ok], party: "FIRM", comment: "x".repeat(2001) }).length, 1);
  assert.equal(validateCounter({ lines: [{ ...ok, hours: 10_001 }], party: "FIRM" }).length, 1);
  assert.equal(validateCounter({ lines: [ok], party: "FIRM", discountPct: 101 }).length, 1);
});

test("reject reason and email", () => {
  assert.notEqual(validateRejectReason(" ab "), null);
  assert.equal(validateRejectReason("too dear"), null);
  assert.equal(isValidEmail("a@b.co"), true);
  assert.equal(isValidEmail("a@b"), false);
});
