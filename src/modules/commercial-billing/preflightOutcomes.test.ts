import { test } from "node:test";
import assert from "node:assert/strict";
import { outcomeCsv } from "./reports/outcome-report.ts";
import { toCsv } from "./reports/report-csv.ts";
import type { ReportRate } from "./reports/preflight-reports.types";

const rate: ReportRate = { basis: "RECORDED", n: 5, count: 2, percent: 40, sufficient: true };
const insufficient: ReportRate = { basis: "RECORDED", n: 1, count: 0, percent: null, sufficient: false };

test("each grouping exports client reductions and firm write-downs separately by currency", () => {
  for (const noun of ["Client", "Platform", "Biller"]) {
    const { header, rows } = outcomeCsv(noun, [{
      label: `${noun} A`, decidedInvoices: 5, rejectedInvoices: 2, rejectionRate: rate,
      reducedInvoices: 1, reductionRate: insufficient,
      recordedReductions: [{ currency: "USD", amount: 123.45 }, { currency: "GBP", amount: 10 }],
      writeDowns: [{ currency: "EUR", amount: 80 }, { currency: "USD", amount: 7.5 }],
    }]);
    assert.equal(header[0], noun);
    assert.equal(header[6], "Recorded reductions");
    assert.equal(header[7], "Write-downs and write-offs");
    assert.deepEqual(rows[0], [`${noun} A`, 5, 2, "40.0", 1, "insufficient data", "USD 123.45; GBP 10.00", "EUR 80.00; USD 7.50", "RECORDED"]);
    assert.match(toCsv(header, rows), /USD 123\.45; GBP 10\.00,EUR 80\.00; USD 7\.50,RECORDED/);
  }
});

test("write-downs remain in the export when there are no decided invoices or client reductions", () => {
  const { rows } = outcomeCsv("Client", [{
    label: "Client B", decidedInvoices: 0, rejectedInvoices: 0, rejectionRate: insufficient,
    reducedInvoices: 0, reductionRate: insufficient, recordedReductions: [],
    writeDowns: [{ currency: "GBP", amount: 0 }],
  }]);
  assert.equal(rows[0][6], "");
  assert.equal(rows[0][7], "GBP 0.00");
  assert.deepEqual(outcomeCsv("Client", []).rows, []);
});
