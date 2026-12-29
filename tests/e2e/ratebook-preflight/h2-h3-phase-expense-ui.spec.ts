import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { requireLocalUrl, requireLoopbackOrigin, restrictBrowserTo } from "./local-only";

type PhaseExpected = {
  code: "P1" | "P2" | "P3";
  prior: string;
  current: string;
  used: string;
  cap: string;
  remaining?: string;
  over?: string;
};

type ExpenseRowExpected = { fileRow: number; line: number; code: string; net: string; gross: string };
type FindingLineExpected = { line: number; fileRow: number; severity: "Hold" | "Review"; message: string; source?: string; supporting?: string };
type CheckExpected = {
  label: string;
  uidEnv: string;
  invoice: string;
  revision: number;
  client: string;
  matter: string;
  status: "Hold" | "Ready";
  lineCount: number;
  gross: string;
  feeCount: number;
  expenseCount: number;
  period: string;
  phases: PhaseExpected[];
  findingCount: number;
  findingLines: FindingLineExpected[];
  noFindingLines: Array<{ line: number; fileRow: number }>;
  expenseRows: ExpenseRowExpected[];
  allowance?: { billed: string; projected: string; supported: string | null; remaining?: string };
};

const h2Period = "2026-11-01 to 2027-02-28";
const h3Period = "2026-10-15 to 2027-05-15";

const checks: CheckExpected[] = [
  {
    label: "H2 Kestrel seeded revision",
    uidEnv: "LYSP_QA_H2_SEEDED_CHECK_UID",
    invoice: "H2-KESTREL-EUR-0426",
    revision: 1,
    client: "Kestrel Rail Systems GmbH",
    matter: "KRS-DE-2027-208",
    status: "Hold",
    lineCount: 8,
    gross: "6,673.23",
    feeCount: 6,
    expenseCount: 2,
    period: h2Period,
    phases: [
      { code: "P1", prior: "1,225.00", current: "5,342.75", used: "6,567.75", cap: "18,000.00", remaining: "11,432.25" },
      { code: "P2", prior: "11,900.00", current: "140.00", used: "12,040.00", cap: "12,000.00", over: "40.00" },
      { code: "P3", prior: "4,000.00", current: "0.00", used: "4,000.00", cap: "5,000.00", remaining: "1,000.00" },
    ],
    findingCount: 5,
    findingLines: [
      { line: 2, fileRow: 4, severity: "Hold", message: "0.1 hours is not a multiple of the agreed 0.25-hour increment.", source: "4.2" },
      { line: 3, fileRow: 5, severity: "Hold", message: "above the 8-hour daily limit", source: "4.5" },
      { line: 5, fileRow: 7, severity: "Hold", message: "which the client does not pay for", source: "Appendix C item 3" },
      { line: 6, fileRow: 8, severity: "Hold", message: "Phase P2 fees exceed the source-backed EUR 12000.00 cap by EUR 40.00.", source: "Schedule B section 2" },
      { line: 7, fileRow: 9, severity: "Review", message: "Required receipt for expense code E107 is not verified for this revision.", source: "For a direct non-travel courier/document-delivery expense coded E107" },
    ],
    noFindingLines: [{ line: 1, fileRow: 3 }, { line: 4, fileRow: 6 }, { line: 8, fileRow: 10 }],
    expenseRows: [
      { fileRow: 9, line: 7, code: "E107", net: "50.00", gross: "59.50" },
      { fileRow: 10, line: 8, code: "E108", net: "75.00", gross: "89.25" },
    ],
  },
  {
    label: "H2 Kestrel clean revision",
    uidEnv: "LYSP_QA_H2_CLEAN_CHECK_UID",
    invoice: "H2-KESTREL-EUR-0526",
    revision: 1,
    client: "Kestrel Rail Systems GmbH",
    matter: "KRS-DE-2027-208",
    status: "Ready",
    lineCount: 4,
    gross: "931.17",
    feeCount: 3,
    expenseCount: 1,
    period: h2Period,
    phases: [
      { code: "P1", prior: "1,225.00", current: "0.00", used: "1,225.00", cap: "18,000.00", remaining: "16,775.00" },
      { code: "P2", prior: "11,900.00", current: "0.00", used: "11,900.00", cap: "12,000.00", remaining: "100.00" },
      { code: "P3", prior: "4,000.00", current: "752.50", used: "4,752.50", cap: "5,000.00", remaining: "247.50" },
    ],
    findingCount: 0,
    findingLines: [],
    noFindingLines: [{ line: 4, fileRow: 6 }],
    expenseRows: [{ fileRow: 6, line: 4, code: "E107", net: "30.00", gross: "35.70" }],
  },
  {
    label: "H2 Kestrel corrected revision",
    uidEnv: "LYSP_QA_H2_RESUBMISSION_CHECK_UID",
    invoice: "H2-KESTREL-EUR-0426",
    revision: 2,
    client: "Kestrel Rail Systems GmbH",
    matter: "KRS-DE-2027-208",
    status: "Ready",
    lineCount: 4,
    gross: "6,060.07",
    feeCount: 4,
    expenseCount: 0,
    period: h2Period,
    phases: [
      { code: "P1", prior: "1,225.00", current: "5,092.50", used: "6,317.50", cap: "18,000.00", remaining: "11,682.50" },
      { code: "P2", prior: "11,900.00", current: "0.00", used: "11,900.00", cap: "12,000.00", remaining: "100.00" },
      { code: "P3", prior: "4,000.00", current: "0.00", used: "4,000.00", cap: "5,000.00", remaining: "1,000.00" },
    ],
    findingCount: 0,
    findingLines: [],
    noFindingLines: [],
    expenseRows: [],
  },
  {
    label: "H3 Alder seeded revision",
    uidEnv: "LYSP_QA_H3_SEEDED_CHECK_UID",
    invoice: "H3-ALDER-CAD-0426",
    revision: 1,
    client: "Alder Coast Infrastructure S.A.",
    matter: "ACI-CA-2027-419",
    status: "Hold",
    lineCount: 9,
    gross: "1,235.05",
    feeCount: 2,
    expenseCount: 7,
    period: h3Period,
    allowance: { billed: "857.48", projected: "1,857.48", supported: null },
    phases: [
      { code: "P1", prior: "4,250.00", current: "318.75", used: "4,568.75", cap: "25,000.00", remaining: "20,431.25" },
      { code: "P2", prior: "0.00", current: "0.00", used: "0.00", cap: "20,000.00", remaining: "20,000.00" },
      { code: "P3", prior: "0.00", current: "0.00", used: "0.00", cap: "15,000.00", remaining: "15,000.00" },
    ],
    findingCount: 5,
    findingLines: [
      { line: 2, fileRow: 4, severity: "Hold", message: "The timekeeper is outside the approved list.", source: "3.1" },
      { line: 3, fileRow: 5, severity: "Hold", message: "TRIP approval TRIP-01 does not cover this subject, date, matter and reference.", source: "§5.6", supporting: "No second traveler is approved." },
      { line: 3, fileRow: 5, severity: "Hold", message: "ATTENDEE approval ATTEND-03 does not cover this subject, date, matter and reference.", source: "§5.6", supporting: "AC003 is not approved as an attendee on TRIP-01." },
      { line: 6, fileRow: 8, severity: "Hold", message: "Required category-specific receipt or supplier invoice is not verified for this revision.", source: "§5.2" },
      { line: 8, fileRow: 10, severity: "Hold", message: "Billed line net CAD 137.50 exceeds source SUPPLIER-125-B actual cost CAD 125.00 by CAD 12.50. Markup is not authorized.", source: "§5.4", supporting: "source SUPPLIER-125-B, subject Harbour Survey Ltd" },
    ],
    noFindingLines: [
      { line: 4, fileRow: 6 }, { line: 5, fileRow: 7 }, { line: 9, fileRow: 11 },
    ],
    expenseRows: [
      { fileRow: 5, line: 3, code: "E110", net: "210.00", gross: "220.50" },
      { fileRow: 6, line: 4, code: "E110", net: "150.00", gross: "157.50" },
      { fileRow: 7, line: 5, code: "E110", net: "149.99", gross: "157.49" },
      { fileRow: 8, line: 6, code: "E107", net: "45.00", gross: "47.25" },
      { fileRow: 9, line: 7, code: "E119", net: "125.00", gross: "131.25" },
      { fileRow: 10, line: 8, code: "E119", net: "137.50", gross: "144.38" },
      { fileRow: 11, line: 9, code: "E107", net: "39.99", gross: "41.99" },
    ],
  },
  {
    label: "H3 Alder clean revision",
    uidEnv: "LYSP_QA_H3_CLEAN_CHECK_UID",
    invoice: "H3-ALDER-CAD-0526",
    revision: 1,
    client: "Alder Coast Infrastructure S.A.",
    matter: "ACI-CA-2027-419",
    status: "Ready",
    lineCount: 3,
    gross: "979.12",
    feeCount: 2,
    expenseCount: 1,
    period: h3Period,
    allowance: { billed: "39.99", projected: "1,039.99", supported: "39.99", remaining: "4,960.01" },
    phases: [
      { code: "P1", prior: "4,250.00", current: "892.50", used: "5,142.50", cap: "25,000.00", remaining: "19,857.50" },
      { code: "P2", prior: "0.00", current: "0.00", used: "0.00", cap: "20,000.00", remaining: "20,000.00" },
      { code: "P3", prior: "0.00", current: "0.00", used: "0.00", cap: "15,000.00", remaining: "15,000.00" },
    ],
    findingCount: 0,
    findingLines: [],
    noFindingLines: [{ line: 3, fileRow: 5 }],
    expenseRows: [{ fileRow: 5, line: 3, code: "E107", net: "39.99", gross: "41.99" }],
  },
  {
    label: "H3 Alder corrected revision",
    uidEnv: "LYSP_QA_H3_RESUBMISSION_CHECK_UID",
    invoice: "H3-ALDER-CAD-0426",
    revision: 2,
    client: "Alder Coast Infrastructure S.A.",
    matter: "ACI-CA-2027-419",
    status: "Ready",
    lineCount: 7,
    gross: "889.86",
    feeCount: 1,
    expenseCount: 6,
    period: h3Period,
    allowance: { billed: "634.98", projected: "1,634.98", supported: "634.98", remaining: "4,365.02" },
    phases: [
      { code: "P1", prior: "4,250.00", current: "212.50", used: "4,462.50", cap: "25,000.00", remaining: "20,537.50" },
      { code: "P2", prior: "0.00", current: "0.00", used: "0.00", cap: "20,000.00", remaining: "20,000.00" },
      { code: "P3", prior: "0.00", current: "0.00", used: "0.00", cap: "15,000.00", remaining: "15,000.00" },
    ],
    findingCount: 0,
    findingLines: [],
    noFindingLines: [
      { line: 2, fileRow: 4 }, { line: 3, fileRow: 5 }, { line: 4, fileRow: 6 },
      { line: 5, fileRow: 7 }, { line: 6, fileRow: 8 }, { line: 7, fileRow: 9 },
    ],
    expenseRows: [
      { fileRow: 4, line: 2, code: "E110", net: "150.00", gross: "157.50" },
      { fileRow: 5, line: 3, code: "E110", net: "149.99", gross: "157.49" },
      { fileRow: 6, line: 4, code: "E107", net: "45.00", gross: "47.25" },
      { fileRow: 7, line: 5, code: "E119", net: "125.00", gross: "131.25" },
      { fileRow: 8, line: 6, code: "E119", net: "125.00", gross: "131.25" },
      { fileRow: 9, line: 7, code: "E107", net: "39.99", gross: "41.99" },
    ],
  },
];

function required(name: string): string {
  const value = process.env[name];
  if (!value?.trim()) throw new Error(`Set ${name} for this H2/H3 UI check.`);
  return value;
}

test.use({
  locale: "en-GB",
  serviceWorkers: "block",
  proxy: { server: "http://127.0.0.1:1", bypass: "localhost,127.0.0.1,[::1]" },
  trace: "off",
  video: "off",
  screenshot: "off",
});

test.skip(process.env.LYSP_QA_LOCAL_ONLY !== "1", "Requires the opted-in isolated rehearsal UI/API and existing checks; this spec starts no services.");

async function loginAndOpenCheck(page: Page, context: BrowserContext, fixture: CheckExpected) {
  page.setDefaultTimeout(20_000);
  page.setDefaultNavigationTimeout(25_000);
  const app = requireLoopbackOrigin("PLAYWRIGHT_BASE_URL", process.env.PLAYWRIGHT_BASE_URL, true);
  const backend = requireLoopbackOrigin("NEXT_PUBLIC_API_URL", process.env.NEXT_PUBLIC_API_URL, true);
  const checkUid = required(fixture.uidEnv);
  await restrictBrowserTo(context, [app, backend]);
  await page.goto(requireLocalUrl(app, "/login"));
  await page.getByLabel(/email/i).fill(required("LYSP_QA_PRICING_EMAIL"));
  await page.locator('input[type="password"]').fill(required("LYSP_QA_PRICING_PASSWORD"));
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(`${app}/dashboard`);
  await page.goto(requireLocalUrl(app, `/commercial-billing?view=preflight&check=${encodeURIComponent(checkUid)}`));
}

async function expectMetric(article: Locator, label: string, amount: string) {
  const value = article.getByText(label, { exact: true }).locator("xpath=following-sibling::dd[1]");
  await expect(value).toContainText(amount);
}

async function verifyCheck(page: Page, fixture: CheckExpected, context: BrowserContext) {
  await loginAndOpenCheck(page, context, fixture);
  const detail = page.getByRole("region", { name: "Invoice check detail" });
  await expect(detail).toBeVisible();
  await expect(detail.getByRole("heading", { name: `${fixture.invoice} · revision ${fixture.revision}`, exact: true })).toBeVisible();
  await expect(detail).toContainText(fixture.client);
  await expect(detail).toContainText(fixture.matter);
  await expect(detail).toContainText(`${fixture.lineCount} ${fixture.lineCount === 1 ? "line" : "lines"}`);
  await expect(detail).toContainText(fixture.gross);
  const status = detail.getByRole("region", { name: "Effective invoice status" });
  await expect(status.getByText(fixture.status, { exact: true })).toBeVisible();
  const phaseSection = page.getByRole("region", { name: "Reviewed phase spending for this invoice" });
  await phaseSection.getByRole("button", { name: "Phase spending", exact: true }).click();
  await expect(phaseSection).toContainText("Totals are tied to this checked invoice revision.");
  if (fixture.allowance) {
    const allowance = phaseSection.getByRole("article", { name: "Matter expense allowance" });
    await expect(allowance).toBeVisible();
    await expectMetric(allowance, "Earlier supported expenses", "1,000.00");
    await expectMetric(allowance, "This bill billed expenses", fixture.allowance.billed);
    await expectMetric(allowance, "This bill supported expenses", fixture.allowance.supported ?? "Not established");
    await expectMetric(allowance, "Projected expenses used", fixture.allowance.projected);
    await expectMetric(allowance, "Expense allowance", "6,000.00");
    await expect(allowance).toContainText(fixture.allowance.supported === null ? "Support needs review" : "Within cap");
    if (fixture.allowance.remaining) await expect(allowance).toContainText(`${fixture.allowance.remaining} remains in the expense allowance`);
  }
  for (const expected of fixture.phases) {
    const article = phaseSection.getByRole("article", { name: `Phase ${expected.code} spending` });
    await expect(article).toBeVisible();
    await expect(article).toContainText(fixture.period);
    await expectMetric(article, "Earlier fees", expected.prior);
    await expectMetric(article, "This bill", expected.current);
    await expectMetric(article, "Fees used", expected.used);
    await expectMetric(article, "Phase cap", expected.cap);
    if (expected.over) {
      await expect(article).toContainText("Over cap");
      await expect(article).toContainText(`${expected.over} over the phase cap`);
    } else {
      await expect(article).toContainText("Within cap");
      await expect(article).toContainText(`${expected.remaining} remains in the phase cap`);
    }
  }

  const findingsButton = detail.getByRole("button", { name: `Findings (${fixture.findingCount})`, exact: true });
  await expect(findingsButton).toBeVisible();
  const findingsSection = findingsButton.locator("xpath=ancestor::section[1]");
  const findingRows = findingsSection.locator("ul.space-y-3 > li");
  await expect(findingRows).toHaveCount(fixture.findingCount);
  for (const expected of fixture.findingLines) {
    const line = findingRows.filter({ hasText: `Line ${expected.line} · file row ${expected.fileRow}` })
      .filter({ hasText: expected.message });
    await expect(line).toHaveCount(1);
    await expect(line).toContainText(expected.severity);
    await expect(line).toContainText(expected.message);
    if (expected.source) await expect(line).toContainText(expected.source);
    if (expected.supporting) {
      const transaction = line.getByText("Transaction evidence", { exact: false }).locator("xpath=parent::div");
      await expect(transaction).toBeVisible();
      await expect(transaction).toContainText(expected.supporting);
      await transaction.getByRole("button", { name: "Review cited PDF page" }).click();
      await expect(transaction.locator("iframe[title^='PDF viewer page']")).toBeVisible();
    }
  }
  for (const expected of fixture.noFindingLines) {
    await expect(findingRows.filter({ hasText: `Line ${expected.line} · file row ${expected.fileRow}` })).toHaveCount(0);
  }

  const intake = page.getByRole("region", { name: "Imported file and reconciliation evidence" });
  await intake.getByRole("button", { name: "Imported file & reconciliation", exact: true }).click();
  await expect(intake).toContainText(`${fixture.lineCount} total · ${fixture.feeCount} fee · ${fixture.expenseCount} expense · 0 adjustment`);
  await expect(intake).toContainText("Totals reconciled");
  for (const expected of fixture.expenseRows) {
    const row = intake.getByRole("row").filter({ hasText: `${expected.fileRow} · ${expected.line}` });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText("Expense");
    await expect(row).toContainText(expected.code);
    await expect(row.getByRole("cell").nth(5)).toContainText(expected.net);
    await expect(row.getByRole("cell").nth(7)).toContainText(expected.gross);
  }

  if (fixture.revision > 1) {
    await detail.getByRole("button", { name: "Open previous revision", exact: true }).click();
    const previous = page.getByRole("region", { name: "Invoice check detail" });
    await expect(previous.getByRole("heading", { name: `${fixture.invoice} · revision 1`, exact: true })).toBeVisible();
    await expect(previous.getByRole("region", { name: "Effective invoice status" }).getByText("Hold", { exact: true })).toBeVisible();
  }
}

for (const fixture of checks) {
  test(`${fixture.label}: status, phase totals, findings, and expense rows are visible`, async ({ page, context }) => {
    test.setTimeout(90_000);
    await verifyCheck(page, fixture, context);
  });
}
