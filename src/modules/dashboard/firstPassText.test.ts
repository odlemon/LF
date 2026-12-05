import assert from "node:assert/strict";
import { test } from "node:test";
import { figureLabelText, groupScopeLine, serverMessageOr } from "./firstPassText.ts";

test("serverMessageOr keeps the server wording verbatim", () => {
  assert.equal(serverMessageOr("Too few: USD 2 so far", "local"), "Too few: USD 2 so far");
  assert.equal(serverMessageOr(null, "local"), "local");
  assert.equal(serverMessageOr("  ", "local"), "local");
});

test("groupScopeLine names the entities only for a group", () => {
  assert.equal(groupScopeLine(false, [{ name: "A" }]), null);
  assert.equal(groupScopeLine(true, []), null);
  assert.equal(groupScopeLine(true, [{ name: "A" }, { name: "B" }]), "Counts A and B together.");
  assert.equal(groupScopeLine(true, [{ name: "A" }, { name: "B" }, { name: "C" }]), "Counts A, B and C together.");
});

test("figureLabelText ignores blank labels", () => {
  assert.equal(figureLabelText("USD, n=4"), "USD, n=4");
  assert.equal(figureLabelText(""), null);
  assert.equal(figureLabelText(undefined), null);
});
