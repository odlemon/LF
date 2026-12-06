/** Shapes of the dashboard chart series; the figures come from the firm's own data (useFirmDashboard). */

export type TrendPoint = {
  month: string;
  feesWon: number;
  pipeline: number;
  marginPct: number;
  winRate: number;
};

export type StagePoint = {
  stage: string;
  count: number;
  value: number;
};

export type PracticePoint = {
  name: string;
  fees: number;
  matters: number;
};
