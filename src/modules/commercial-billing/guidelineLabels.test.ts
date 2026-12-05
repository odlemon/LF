import { test } from "node:test";
import assert from "node:assert/strict";
import { clauseLabel, guidelineDiffKey, guidelineStatusLabel } from "./guidelineLabels.ts";

test("clause labels read in plain words", () => {
  assert.equal(clauseLabel("Clause 2.2 - Hourly rate cap (partner): USD 1150"), "Clause 2.2");
  assert.equal(clauseLabel("cl. 2.2"), "Clause 2.2");
  assert.equal(clauseLabel("2.2"), "Clause 2.2");
  assert.equal(clauseLabel("cl. p1\u00B61 - Hourly rate cap (partner): USD 900"), "Page 1, paragraph 1");
  assert.equal(clauseLabel("P3\u00B62"), "Page 3, paragraph 2");
  assert.equal(clauseLabel("Page 4, paragraph 1 - x"), "Page 4, paragraph 1");
  assert.equal(clauseLabel("Schedule B"), "Schedule B");
  assert.equal(clauseLabel(null), "");
});

test("a version's label says what it is doing today", () => {
  const today = "2026-12-06";
  assert.equal(guidelineStatusLabel({ status: "DRAFT", effectiveFrom: "2026-01-01" }, today), "Draft");
  assert.equal(guidelineStatusLabel({ status: "PUBLISHED", effectiveFrom: "2026-01-01", effectiveTo: "2026-12-05" }, today), "Ended");
  assert.equal(guidelineStatusLabel({ status: "PUBLISHED", effectiveFrom: "2026-12-06", effectiveTo: "2027-02-28" }, today), "In force");
  assert.equal(guidelineStatusLabel({ status: "PUBLISHED", effectiveFrom: "2027-03-01" }, today), "Starts later");
  assert.equal(guidelineStatusLabel({ status: "SUPERSEDED", effectiveFrom: "2026-01-01" }, today), "Replaced");
});

test("a diff key reads in words", () => {
  assert.equal(guidelineDiffKey("HOURLY_RATE_CAP USD (Clause 2.2)"), "Hourly rate cap USD (Clause 2.2)");
  assert.equal(guidelineDiffKey("HOURLY_RATE_CAP USD (cl. p1¶1 - Hourly rate cap (partner): USD 900)"), "Hourly rate cap USD (Page 1, paragraph 1)");
  assert.equal(guidelineDiffKey("Partner"), "Partner");
});
