import { expect, test } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PreflightSummary } from "../../../src/modules/commercial-billing/PreflightSummary";
import type { CheckSummary } from "../../../src/modules/commercial-billing/preflight.types";

const summary: CheckSummary = { invoicesChecked: 4, checksRun: 7, currentHolds: 1, currentReviews: 1,
  currentPasses: 2, invoicesAccepted: 2, invoicesRejected: 1, invoicesWithPayments: 1 };

test("labels all-time, current verdicts and potentially overlapping recorded outcomes", () => {
  const html = renderToStaticMarkup(createElement(PreflightSummary, { summary }));
  expect(html).toContain("All-time totals for the firm, across all clients and agreements");
  expect(html).toContain("Checks run, including revisions</dt><dd class=\"font-bold tabular-nums\">7</dd>");
  expect(html).toContain("Current check verdicts");
  expect(html).toContain("Recorded manual outcomes");
  expect(html).toContain("An invoice may appear in both counts");
});

test("renders an empty summary as zero counts", () => {
  const empty = Object.fromEntries(Object.keys(summary).map((key) => [key, 0])) as unknown as CheckSummary;
  const html = renderToStaticMarkup(createElement(PreflightSummary, { summary: empty }));
  expect((html.match(/>0<\/dd>/g) ?? [])).toHaveLength(7);
});
