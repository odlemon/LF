import assert from "node:assert/strict";
import test from "node:test";
import { hierarchyLabel } from "./hierarchyLabel.ts";

const base = { parentClientProfileUid: null, parentClientName: null, subEntityCount: 0 };

test("hierarchy label covers parent, sub-entities, both and neither", () => {
  assert.equal(hierarchyLabel(base), "No recorded hierarchy");
  assert.equal(hierarchyLabel({ ...base, parentClientName: "Meridian" }), "Parent: Meridian");
  assert.equal(hierarchyLabel({ ...base, subEntityCount: 1 }), "1 sub-entity");
  assert.equal(hierarchyLabel({ ...base, subEntityCount: 2 }), "2 sub-entities");
  assert.equal(hierarchyLabel({ ...base, parentClientProfileUid: "p1", subEntityCount: 1 }), "Parent: p1 · 1 sub-entity");
});
