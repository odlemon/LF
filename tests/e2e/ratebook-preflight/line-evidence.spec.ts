import { expect, test } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LineEvidence } from "../../../src/modules/commercial-billing/LineEvidence";
import type { CheckLine } from "../../../src/modules/commercial-billing/preflight.types";

const line: CheckLine = {
  lineNumber: 2, lineReference: "L1", serviceDate: "2026-11-10", timekeeperId: "TK-017",
  grade: "ASSOC", hours: 2, unitRate: 400, taskCode: null, amount: 800,
  agreement: { uid: "agreement/1", version: 2 }, guideline: { uid: "guideline-1", version: 3 },
  agreedRate: 360.125, rateSource: "TIMEKEEPER", timekeeperApproved: true,
};

function render(value: CheckLine, canReadRatebook = true) {
  return renderToStaticMarkup(createElement(LineEvidence, { line: value, currency: "GBP", canReadRatebook }));
}

test("shows recorded named rate, approval, and linked versions", () => {
  const html = render(line);
  expect(html).toContain("360.125");
  expect(html).toContain("named timekeeper rate");
  expect(html).toContain("Timekeeper: Approved");
  expect(html).toContain("Ratebook v2");
  expect(html).toContain("agreement%2F1");
  expect(html).toContain("Guideline v3");
});

test("distinguishes grade rate and an unapproved timekeeper", () => {
  const html = render({ ...line, rateSource: "GRADE", timekeeperApproved: false }, false);
  expect(html).toContain("grade rate");
  expect(html).toContain("Timekeeper: Not approved");
  expect(html).not.toContain("<a ");
});

test("does not infer evidence for an older or unmatched check", () => {
  const html = render({ ...line, agreedRate: null, rateSource: null, timekeeperApproved: null, agreement: null, guideline: null });
  expect(html).toContain("Agreed rate: Not recorded");
  expect(html).toContain("Timekeeper: Not recorded");
  expect(html).not.toContain("Ratebook v");
  expect(html).not.toContain("Guideline v");
});
