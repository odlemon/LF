import { test } from "node:test";
import assert from "node:assert/strict";
import { documentDisplayStatus } from "./documentDisplayStatus.ts";

test("a skipped document whose latest attempt was held reads as held for review", () => {
  assert.equal(documentDisplayStatus("SKIPPED", [{ attemptNumber: 1, status: "REVIEW_REQUIRED" }]), "REVIEW_REQUIRED");
});

test("only the latest attempt counts, and other statuses pass through", () => {
  assert.equal(documentDisplayStatus("SKIPPED", [
    { attemptNumber: 2, status: "SKIPPED" }, { attemptNumber: 1, status: "REVIEW_REQUIRED" },
  ]), "SKIPPED");
  assert.equal(documentDisplayStatus("SKIPPED", []), "SKIPPED");
  assert.equal(documentDisplayStatus("PROCESSED", [{ attemptNumber: 1, status: "REVIEW_REQUIRED" }]), "PROCESSED");
});
