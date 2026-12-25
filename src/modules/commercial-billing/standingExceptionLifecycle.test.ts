import { test } from "node:test";
import assert from "node:assert/strict";
import { standingExceptionLifecycle } from "./standingExceptionLifecycle.ts";

test("an active exception is effective inside its period, scheduled before it, and expired after it", () => {
  assert.equal(standingExceptionLifecycle({ status: "ACTIVE", effectiveFrom: "2026-12-24", effectiveTo: "2027-01-23" }, "2026-12-25"), "EFFECTIVE");
  assert.equal(standingExceptionLifecycle({ status: "ACTIVE", effectiveFrom: "2026-12-24", effectiveTo: "2027-01-23" }, "2026-12-24"), "EFFECTIVE");
  assert.equal(standingExceptionLifecycle({ status: "ACTIVE", effectiveFrom: "2026-12-24", effectiveTo: "2027-01-23" }, "2027-01-23"), "EFFECTIVE");
  assert.equal(standingExceptionLifecycle({ status: "ACTIVE", effectiveFrom: "2026-12-24", effectiveTo: "2027-01-23" }, "2026-12-23"), "SCHEDULED");
  assert.equal(standingExceptionLifecycle({ status: "ACTIVE", effectiveFrom: "2026-12-24", effectiveTo: "2027-01-23" }, "2027-01-24"), "EXPIRED");
});

test("a revoked exception stays revoked even when its period has not ended", () => {
  assert.equal(standingExceptionLifecycle({ status: "REVOKED", effectiveFrom: "2026-12-24", effectiveTo: "2027-01-23" }, "2026-12-25"), "REVOKED");
});
