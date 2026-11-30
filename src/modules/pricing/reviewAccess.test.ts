import { test } from "node:test";
import assert from "node:assert/strict";
import { opensReviewView, reviewTarget, stageOwnerLabel } from "./reviewAccess.ts";

const atFinance = {
  id: "S1",
  status: "PENDING_FINANCE" as const,
  preferred: true,
  currentStageApproverPermission: "SCENARIO_APPROVE_FINANCE",
};

test("finance reviews a scenario waiting at the Finance stage", () => {
  assert.equal(opensReviewView(["FINANCE"], ["SCENARIO_APPROVE_FINANCE", "SCENARIO_READ"], atFinance), true);
});

test("a user without the stage permission keeps the workspace", () => {
  assert.equal(opensReviewView(["ASSOCIATE"], ["SCENARIO_READ"], atFinance), false);
  assert.equal(opensReviewView(["FINANCE"], ["SCENARIO_APPROVE_FINANCE"], { ...atFinance, status: "DRAFT" as const }), false);
});

test("partners always review and admins never do", () => {
  assert.equal(opensReviewView(["PARTNER"], [], undefined), true);
  assert.equal(opensReviewView(["ADMIN", "PARTNER"], ["SCENARIO_APPROVE_FINANCE"], atFinance), false);
});

test("the review target follows ?review=, then preferred, then pending", () => {
  const list = [
    { id: "A", status: "DRAFT" as const, preferred: false },
    { id: "B", status: "PENDING_PARTNER" as const, preferred: false },
    { id: "C", status: "DRAFT" as const, preferred: true },
  ];
  assert.equal(reviewTarget(list, "B")?.id, "B");
  assert.equal(reviewTarget(list, null)?.id, "C");
  assert.equal(reviewTarget(list.slice(0, 2), null)?.id, "B");
});

test("a later stage is labelled by its name, not the partner", () => {
  assert.equal(
    stageOwnerLabel({ currentStageSequence: 2, currentStageName: "Finance", assignedPartnerName: "Melissa Ellsworth" }),
    "Finance",
  );
  assert.equal(
    stageOwnerLabel({ currentStageSequence: 1, currentStageName: "Partner", assignedPartnerName: "Melissa Ellsworth" }),
    "Melissa Ellsworth",
  );
});
