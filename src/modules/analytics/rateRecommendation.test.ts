import { test } from "node:test";
import assert from "node:assert/strict";
import { recommendationFigures } from "./rateRecommendation.ts";

test("insufficient data shows no rate and no delta", () => {
  assert.deepEqual(
    recommendationFigures({ currentRate: 225, recommendedRate: 0, confidence: "INSUFFICIENT_DATA", dataSufficient: false }),
    { rate: null, deltaPct: null },
  );
});

test("a real recommendation keeps its rate and delta", () => {
  const figures = recommendationFigures({ currentRate: 200, recommendedRate: 220, confidence: "HIGH", dataSufficient: true });
  assert.equal(figures.rate, 220);
  assert.equal(Math.round(figures.deltaPct ?? 0), 10);
});
