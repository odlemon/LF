import { readFileSync } from "node:fs";
import { join } from "node:path";

const fixtures = join(__dirname, "../../fixtures/ratebook-preflight");
const engagement = JSON.parse(readFileSync(join(fixtures, "engagement.json"), "utf8")) as {
  clientName: string;
  matterTitle: string;
  currency: string;
  gradeRates: { ASSOC: number; PARTNER: number };
};

export const synthetic = {
  ...engagement,
  clientName: process.env.LYSP_QA_CLIENT_NAME ?? engagement.clientName,
  matterTitle: process.env.LYSP_QA_MATTER_TITLE ?? engagement.matterTitle,
  externalClientNumber: process.env.LYSP_QA_EXTERNAL_CLIENT_NUMBER ?? "QA-RB-C014",
  matterReference: process.env.LYSP_QA_MATTER_REFERENCE ?? "QA-RB-M042",
  effectiveFrom: "2026-11-01",
  effectiveTo: "2026-11-30",
  namedRates: { "TK-017": 360 },
  approvedTimekeepers: ["TK-017", "TK-026"],
  blockedTask: "L110",
  ruleSource: "QA-RB billing guidelines, November 2026",
  blockedTaskClause: "4.2",
  draft: {
    amountsInPence: { "QA-011": 147000, "QA-012": 80000, "QA-013": 65000 },
    totalInPence: 292000,
    rateVarianceInPence: 21000,
    unsupportedLineInPence: 80000,
    exposureInPence: 101000,
  },
  revised: {
    amountsInPence: { "QA-011": 126000, "QA-013": 65000 },
    totalInPence: 191000,
    exposureInPence: 0,
  },
} as const;

export function csvPath(revision: "draft" | "revised"): string {
  return join(fixtures, `${revision}.csv`);
}
