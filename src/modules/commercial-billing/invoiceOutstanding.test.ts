import { test } from "node:test";
import assert from "node:assert/strict";
import { outstandingDisplay } from "./invoiceOutstanding.ts";

test("an overpaid invoice shows a credit, not a negative outstanding", () => {
  assert.deepEqual(outstandingDisplay("0", "800.0000"), { label: "Credit", amount: "800.0000" });
  assert.deepEqual(outstandingDisplay("-800.0000", null), { label: "Credit", amount: "800" });
});

test("an unpaid or part-paid invoice shows what is outstanding", () => {
  assert.deepEqual(outstandingDisplay("1200.00", null), { label: "Outstanding", amount: "1200.00" });
  assert.deepEqual(outstandingDisplay(null, undefined), { label: "Outstanding", amount: null });
});
