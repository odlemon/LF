import { test } from "node:test";
import assert from "node:assert/strict";
import { gradeLabel, gradeLabelMap } from "./gradeLabels.ts";

test("grade codes read as the firm's grade names", () => {
  const labels = gradeLabelMap([{ code: "ASSOC", name: "Associate" }, { code: "SR_COUNSEL", name: "Senior Counsel" }]);
  assert.equal(gradeLabel("ASSOC", labels), "Associate");
  assert.equal(gradeLabel("sr_counsel", labels), "Senior Counsel");
});

test("a code the firm has not named reads as words, not as an identifier", () => {
  const labels = gradeLabelMap(undefined);
  assert.equal(gradeLabel("SR_COUNSEL", labels), "Sr counsel");
  assert.equal(gradeLabel("PARA", labels), "Para");
});
