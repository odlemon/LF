import { test } from "node:test";
import assert from "node:assert/strict";
import { billingRouteHelp } from "./billingRouteHelp.ts";

test("help follows the selected billing route", () => {
  assert.match(billingRouteHelp("EBILLING", "single"), /e-billing platform/);
  assert.doesNotMatch(billingRouteHelp("EBILLING", "single"), /unknown/i);
  assert.match(billingRouteHelp("MANUAL", "single"), /by hand/);
  assert.match(billingRouteHelp("UNKNOWN", "single"), /unknown/);
});

test("batch help says it applies to every file", () => {
  assert.ok(billingRouteHelp("MANUAL", "batch").startsWith("Applies to every file. "));
  assert.ok(!billingRouteHelp("MANUAL", "single").startsWith("Applies"));
});
