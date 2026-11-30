import { test } from "node:test";
import assert from "node:assert/strict";
import { hasAnyPermission } from "./permissions.ts";

const auditor = ["CLIENT_READ", "RATEBOOK_READ", "SCENARIO_READ", "REQUEST_READ", "VOLUME_DISCOUNT_PROGRAM_READ"];

test("read-only roles do not get write controls", () => {
  assert.equal(hasAnyPermission(auditor, "CLIENT_CREATE"), false);
  assert.equal(hasAnyPermission(auditor, "RATEBOOK_WRITE"), false);
  assert.equal(hasAnyPermission(auditor, "VOLUME_DISCOUNT_PROGRAM_CREATE"), false);
  assert.equal(hasAnyPermission(auditor, ["SCENARIO_UPDATE", "REQUEST_UPDATE"]), false);
});

test("any one permission of a list grants access", () => {
  assert.equal(hasAnyPermission(["REQUEST_UPDATE"], ["SCENARIO_UPDATE", "REQUEST_UPDATE"]), true);
  assert.equal(hasAnyPermission(["CLIENT_CREATE"], "CLIENT_CREATE"), true);
});

test("no user or no permissions means no access", () => {
  assert.equal(hasAnyPermission(undefined, "CLIENT_READ"), false);
  assert.equal(hasAnyPermission([], []), false);
});
