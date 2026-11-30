import { test } from "node:test";
import assert from "node:assert/strict";
import { findingLineLabel } from "./findingLineLabel.ts";

test("the invoice line ID leads and the file row is named as such", () => {
  assert.equal(findingLineLabel(2, "1"), "Line 1 · file row 2");
  assert.equal(findingLineLabel(3, "A-17"), "Line A-17 · file row 3");
});

test("a finding with only one of the two, or neither, is still labelled", () => {
  assert.equal(findingLineLabel(4, null), "File row 4");
  assert.equal(findingLineLabel(0, "7"), "Line 7");
  assert.equal(findingLineLabel(0, " "), "Invoice level");
  assert.equal(findingLineLabel(null, undefined), "Invoice level");
});
