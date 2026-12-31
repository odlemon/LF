import { test } from "node:test";
import assert from "node:assert/strict";
import { groupFindings, repeatedLinesLabel } from "./groupFindings.ts";
import type { Finding } from "./preflight.types.ts";

function finding(overrides: Partial<Finding>): Finding {
  return {
    code: "GUIDELINES_MISSING", severity: "REVIEW", lineNumber: 2, lineReference: "1", ruleUid: null, owner: "GUIDELINES",
    message: "No published guideline covers this date.", suggestedAction: "Publish the applicable client guideline.",
    agreement: null, guideline: null, sourceDocumentReference: null, sourceClause: null, sourceDocumentUid: null,
    sourcePageNumber: null, sourceExcerpt: null, citationStatus: null, expectedRate: null, actualRate: null,
    exposureAmount: 0, ...overrides,
  };
}

test("a coverage note repeated on every line is shown once, and the hold comes first", () => {
  const findings = [
    finding({ lineNumber: 2, lineReference: "1" }),
    finding({ lineNumber: 3, lineReference: "2" }),
    finding({ code: "AGREED_RATE_EXCEEDED", severity: "HOLD", owner: "BILLING", lineNumber: 4, lineReference: "3",
      message: "The billed rate exceeds the agreed rate.", actualRate: 1750, expectedRate: 1665, exposureAmount: 127.5 }),
    finding({ lineNumber: 4, lineReference: "3" }),
  ];
  const groups = groupFindings(findings);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].kind, "single");
  assert.equal(groups[0].finding.code, "AGREED_RATE_EXCEEDED");
  assert.equal(groups[1].kind, "repeated");
  assert.equal(groups[1].kind === "repeated" && groups[1].findings.length, 3);
});

test("findings someone can act on line by line are never folded", () => {
  const findings = [
    finding({ exposureAmount: 10 }),
    finding({ exposureAmount: 10, lineNumber: 3 }),
    finding({ exceptionEligible: true, lineNumber: 4 }),
    finding({ exceptionEligible: true, lineNumber: 5 }),
    finding({ ruleUid: "r1", lineNumber: 6 }),
    finding({ ruleUid: "r1", lineNumber: 7 }),
    finding({ lineNumber: 0 }),
    finding({ lineNumber: 0 }),
  ];
  assert.ok(groupFindings(findings).every((group) => group.kind === "single"));
});

test("unquantified amounts never count as positive exposure during grouping", () => {
  const first = finding({
    code: "BILLING_INCREMENT_VIOLATION", ruleUid: null, exposureAmount: null,
    message: "0.35 hours is not a multiple of the agreed 0.25-hour increment.",
  });
  const second = finding({ ...first, lineNumber: 3, lineReference: "2" });
  const groups = groupFindings([first, second]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].kind, "repeated");
  assert.equal(groups[0].kind === "repeated" && groups[0].findings.length, 2);
});

test("a note on one line only stays a single finding", () => {
  const groups = groupFindings([finding({})]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].kind, "single");
});

test("the repeated label names the invoice's own line IDs and counts the rest", () => {
  const many = Array.from({ length: 8 }, (_, index) => finding({ lineNumber: index + 2, lineReference: `A-${index + 1}` }));
  assert.equal(repeatedLinesLabel(many), "On 8 lines · A-1, A-2, A-3, A-4, A-5, A-6 and 2 more");
  assert.equal(repeatedLinesLabel([finding({ lineReference: "" , lineNumber: 5 }), finding({ lineReference: "", lineNumber: 6 })]), "On 2 lines · row 5, row 6");
});
