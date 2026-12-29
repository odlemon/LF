import test from "node:test";
import assert from "node:assert/strict";
import { batchDurationLabel } from "./batchDuration.ts";

test("reports the recorded batch duration without inventing missing times", () => {
  assert.equal(batchDurationLabel(28825), "Processing time: 28.8 seconds");
  assert.equal(batchDurationLabel(1000), "Processing time: 1 second");
  assert.equal(batchDurationLabel(250), "Processing time: 250 ms");
  for (const missing of [null, undefined, -1, NaN, Infinity]) assert.equal(batchDurationLabel(missing), null);
});
