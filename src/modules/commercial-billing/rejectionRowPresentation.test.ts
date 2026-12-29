import { test } from "node:test";
import assert from "node:assert/strict";
import { rejectionRowPresentation } from "./rejectionRowPresentation.ts";

test("unclassified rows retain the original reason and explain the missing classification", () => {
  const row = rejectionRowPresentation({
    group: "NOT_CLASSIFIED", reasonText: "Ballast certificate missing", findingCode: null,
    groupNote: "Not classified: no rule matches this reason",
  });
  assert.equal(row.group, "Not classified");
  assert.equal(row.reason, "Ballast certificate missing");
  assert.equal(row.finding, null);
  assert.match(row.note ?? "", /no rule matches/);
});

test("classified rows retain their finding code and missing reasons are explicit", () => {
  const row = rejectionRowPresentation({
    group: "CATCHABLE", reasonText: null, findingCode: "PO_NUMBER_MISSING", groupNote: null,
  });
  assert.equal(row.group, "Catchable");
  assert.equal(row.reason, "No reason text supplied");
  assert.equal(row.finding, "PO_NUMBER_MISSING");
});
