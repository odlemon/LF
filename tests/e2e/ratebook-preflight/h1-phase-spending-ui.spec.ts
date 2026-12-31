import { expect, test, type Locator } from "@playwright/test";
import { requireLocalUrl, requireLoopbackOrigin, restrictBrowserTo } from "./local-only";

function required(name: string): string {
  const value = process.env[name];
  if (!value?.trim()) throw new Error(`Set ${name} for the H1 phase-spending browser check.`);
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

test.skip(process.env.LYSP_QA_LOCAL_ONLY !== "1", "Requires the opted-in isolated H1 rehearsal stack and existing clean check.");

test("Pricing user with RATEBOOK_FULL_VIEW sees H1 reviewed phase totals and no receipt finding for USD 49.99", async ({ page, context }) => {
  test.setTimeout(90_000);
  page.setDefaultTimeout(20_000);
  page.setDefaultNavigationTimeout(25_000);

  const app = requireLoopbackOrigin("PLAYWRIGHT_BASE_URL", process.env.PLAYWRIGHT_BASE_URL, true);
  const publicBackend = requireLoopbackOrigin("NEXT_PUBLIC_API_URL", process.env.NEXT_PUBLIC_API_URL, true);
  const cleanCheckUid = required("LYSP_QA_H1_CLEAN_CHECK_UID");
  const email = required("LYSP_QA_PRICING_EMAIL");
  const password = required("LYSP_QA_PRICING_PASSWORD");

  await restrictBrowserTo(context, [app, publicBackend]);
  await page.goto(requireLocalUrl(app, "/login"));
  await page.getByLabel(/email/i).fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(`${app}/dashboard`);

  const route = `/commercial-billing?view=preflight&check=${encodeURIComponent(cleanCheckUid)}`;
  await page.goto(requireLocalUrl(app, route));
  const detail = page.getByRole("region", { name: "Invoice check detail" });
  await expect(detail).toBeVisible();
  await expect(detail.getByRole("heading", { name: "H1-MERIDIAN-USD-0526 · revision 1", exact: true })).toBeVisible();
  await expect(detail).toContainText("Meridian Cold Storage Inc.");
  await expect(detail).toContainText("$1,877.49");
  await expect(detail.getByText("Ready", { exact: true }).first()).toBeVisible();

  const phaseSection = page.getByRole("region", { name: "Reviewed phase spending for this invoice" });
  await phaseSection.getByRole("button", { name: "Phase spending", exact: true }).click();
  await expect(phaseSection).toContainText("Totals are tied to this checked invoice revision.");

  const p1 = phaseSection.getByRole("article", { name: "Phase P1 spending" });
  const p2 = phaseSection.getByRole("article", { name: "Phase P2 spending" });
  const p3 = phaseSection.getByRole("article", { name: "Phase P3 spending" });
  const expectMetric = async (article: Locator, label: string, amount: string) => {
    const value = article.getByText(label, { exact: true }).locator("xpath=following-sibling::dd[1]");
    await expect(value).toContainText(amount);
  };
  await expect(p1).toBeVisible();
  await expect(p1).toContainText("2026-10-01 to 2027-03-31");
  await expect(p1).toContainText("Within cap");
  await expectMetric(p1, "Earlier fees", "0.00");
  await expectMetric(p1, "This bill", "1,827.50");
  await expectMetric(p1, "Fees used", "1,827.50");
  await expectMetric(p1, "Phase cap", "16,000.00");
  await expect(p1).toContainText("14,172.50 remains in the phase cap");

  await expect(p2).toBeVisible();
  await expect(p2).toContainText("2026-10-01 to 2027-03-31");
  await expect(p2).toContainText("Within cap");
  await expectMetric(p2, "Earlier fees", "0.00");
  await expectMetric(p2, "This bill", "0.00");
  await expectMetric(p2, "Fees used", "0.00");
  await expectMetric(p2, "Phase cap", "15,000.00");
  await expect(p2).toContainText("15,000.00 remains in the phase cap");

  await expect(p3).toBeVisible();
  await expect(p3).toContainText("2026-10-01 to 2027-03-31");
  await expect(p3).toContainText("Within cap");
  await expectMetric(p3, "Earlier fees", "0.00");
  await expectMetric(p3, "This bill", "0.00");
  await expectMetric(p3, "Fees used", "0.00");
  await expectMetric(p3, "Phase cap", "11,000.00");
  await expect(p3).toContainText("11,000.00 remains in the phase cap");

  const expenseAllowance = phaseSection.getByRole("article", { name: "Matter expense allowance" });
  await expect(expenseAllowance).toBeVisible();
  await expect(expenseAllowance).toContainText("2026-10-01 to 2027-03-31");
  await expect(expenseAllowance).toContainText("Within cap");
  await expectMetric(expenseAllowance, "Prior-expense ledger as of", "2026-12-21");
  await expectMetric(expenseAllowance, "Earlier supported expenses", "0.00");
  await expectMetric(expenseAllowance, "This bill billed expenses", "49.99");
  await expectMetric(expenseAllowance, "This bill supported expenses", "49.99");
  await expectMetric(expenseAllowance, "Projected expenses used", "49.99");
  await expectMetric(expenseAllowance, "Expense allowance", "3,500.00");
  await expect(expenseAllowance).toContainText("3,450.01 remains in the expense allowance");

  const intake = page.getByRole("region", { name: "Imported file and reconciliation evidence" });
  await intake.getByRole("button", { name: "Imported file & reconciliation", exact: true }).click();
  await expect(intake).toContainText("5 fee · 1 expense · 0 adjustment");
  const cleanExpense = intake.getByRole("row").filter({ hasText: "8 · 6" });
  await expect(cleanExpense).toHaveCount(1);
  await expect(cleanExpense).toContainText("Expense");
  await expect(cleanExpense).toContainText("49.99");

  await expect(detail.getByRole("button", { name: "Findings (0)", exact: true })).toBeVisible();
  await expect(detail.getByText(/receipt required/i)).toHaveCount(0);
  await expect(detail.getByRole("heading", { name: "H1-MERIDIAN-USD-0526 · revision 1", exact: true })).toBeVisible();
});
