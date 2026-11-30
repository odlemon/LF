import type { RateRecommendationResponse } from "./types.ts";

type Rec = Pick<RateRecommendationResponse, "currentRate" | "recommendedRate" | "confidence" | "dataSufficient">;

/**
 * The recommended rate and its change against the current rate, or nulls when there is no recommendation.
 * With insufficient data the backend sends a recommended rate of 0, which used to show as "$0 -100.0%".
 */
export function recommendationFigures(rec: Rec): { rate: number | null; deltaPct: number | null } {
  const insufficient =
    rec.dataSufficient === false || rec.confidence === "INSUFFICIENT_DATA" || !(rec.recommendedRate > 0);
  if (insufficient) return { rate: null, deltaPct: null };
  const deltaPct =
    rec.currentRate != null && rec.currentRate > 0
      ? ((rec.recommendedRate - rec.currentRate) / rec.currentRate) * 100
      : null;
  return { rate: rec.recommendedRate, deltaPct };
}
