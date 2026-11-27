import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { csvPath, synthetic } from "./fixture";
import { requireLocalUrl, requireLoopbackOrigin } from "./local-only";

test("local target guards reject remote and ambiguous destinations", () => {
  const app = requireLoopbackOrigin("app", "http://127.0.0.1:3001");
  expect(requireLocalUrl(app, "/ratebook")).toBe(`${app}/ratebook`);
  expect(requireLoopbackOrigin("app", "http://[::1]:3001/")).toBe("http://[::1]:3001");
  expect(requireLoopbackOrigin("app", "http://localhost:3001", true)).toBe("http://localhost:3001");

  for (const input of [undefined, "https://app.lysp.ai", "http://localhost:3001", "http://127.1:3001",
    "http://127.0.0.1:3001@outside.invalid", "http://127.0.0.1:3001/api", "http://127.0.0.1:80",
    "http://127.0.0.1:65536", "http://127.0.0.1:3001\n"]) {
    expect(() => requireLoopbackOrigin("app", input)).toThrow(/loopback|invalid port/);
  }
  expect(() => requireLoopbackOrigin("app", "http://localhost.outside.invalid:3001", true)).toThrow(/loopback/);
  for (const path of ["https://outside.invalid/x", "//outside.invalid/x", "/\\outside.invalid/x"]) {
    expect(() => requireLocalUrl(app, path)).toThrow(/local origin/);
  }
});

test("synthetic CSV revisions match the independent pence totals", () => {
  for (const revision of ["draft", "revised"] as const) {
    const [header, ...rows] = readFileSync(csvPath(revision), "utf8").trim().split(/\r?\n/);
    expect(header).toBe("line_reference,service_date,timekeeper_id,grade,hours,unit_rate,task_code");
    const amounts = Object.fromEntries(rows.map((row) => {
      const [line, , , , hours, rate] = row.split(",");
      return [line, Math.round(Number(hours) * Number(rate) * 100)];
    }));
    expect(rows).toHaveLength(Object.keys(amounts).length);
    expect(amounts).toEqual(synthetic[revision].amountsInPence);
    expect(Object.values(amounts).reduce((sum, amount) => sum + amount, 0)).toBe(synthetic[revision].totalInPence);
  }
  expect(synthetic.draft.totalInPence - synthetic.revised.totalInPence).toBe(synthetic.draft.exposureInPence);
  expect(synthetic.draft.rateVarianceInPence + synthetic.draft.unsupportedLineInPence).toBe(synthetic.draft.exposureInPence);
});
