import { test } from "node:test";
import assert from "node:assert/strict";
import { rateMoney } from "./rateMoney.ts";

test("rateMoney keeps a real fractional hourly difference visible when currency amounts round to pennies", () => {
  const actual = rateMoney(450.000833, "GBP", "en-GB");
  const agreed = rateMoney(450, "GBP", "en-GB");

  assert.match(actual, /450\.0008/);
  assert.match(agreed, /450\.00/);
  assert.notEqual(actual, agreed);
});
