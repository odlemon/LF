import { expect, test, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const app = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3001";
const evidence = join(process.cwd(), "public", "ratebook-preflight-evidence");
const clioUid = "clio-connector-001";
const datasetUid = "dataset-legal-matters-001";

// Mirrors the backend PmsConnectorConfig entity JSON returned by GET/list/sync-now.
const connector = (overrides: Record<string, unknown> = {}) => ({
  uid: clioUid,
  firmUid: "firm-lysp-qa-001",
  datasetUid,
  systemType: "CLIO_MANAGE",
  displayName: "Clio Manage",
  baseUrl: "https://app.clio.com/api/v4",
  syncIntervalHours: 24,
  active: true,
  lastSyncedAt: "2026-11-26T08:30:00",
  lastSyncStatus: "SUCCESS",
  lastSyncMessage: "Imported 128 time entries and 42 matters.",
  ...overrides,
});

async function setup(page: Page) {
  const payload = Buffer.from(JSON.stringify({ sub: "clio-ui@lysp.local", exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url");
  await page.addInitScript((token) => localStorage.setItem("token", token), `qa.${payload}.mock-signature`);
  let authorized = false;
  let latest = connector();
  const authorizeBodies: Record<string, unknown>[] = [];
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (!/\/api\/v1\//.test(url.pathname) && !/\/v1\//.test(url.pathname)) return route.continue();
    const method = route.request().method();
    if (url.pathname.endsWith("/auth/me")) {
      return route.fulfill({ status: 200, contentType: "application/json", json: {
        uid: "clio-qa-user", email: "clio-ui@lysp.local", firstName: "QA", lastName: "User",
        roles: [{ name: "FIRM_ADMIN", permissions: [{ name: "DATAROOM_READ" }, { name: "DATAROOM_ADMIN" }] }],
      } });
    }
    if (url.pathname.endsWith("/data-room/datasets") && method === "GET") {
      return route.fulfill({ status: 200, contentType: "application/json", json: {
        content: [{ uid: datasetUid, name: "Historical matters and time", category: "TIME_ENTRIES", status: "COMPLETE", totalDocuments: 2, processedDocuments: 2, failedDocuments: 0, skippedDocuments: 0, totalRecords: 128, createdAt: "2026-11-20T10:00:00" }],
        totalPages: 1, totalElements: 1, number: 0, size: 20,
      } });
    }
    if (url.pathname.endsWith("/pms-connectors/clio-manage/authorize") && method === "POST") {
      authorizeBodies.push(route.request().postDataJSON() as Record<string, unknown>);
      authorized = true;
      return route.fulfill({ status: 200, contentType: "application/json", json: { authorizationUrl: `${new URL(app).origin}/settings/data-room/pms-connectors?clioConnection=connected&connectorUid=${clioUid}` } });
    }
    if (url.pathname.endsWith("/pms-connectors") && method === "GET") {
      return route.fulfill({ status: 200, contentType: "application/json", json: authorized ? [latest] : [] });
    }
    if (url.pathname.endsWith(`/pms-connectors/${clioUid}/test-connection`) && method === "POST") {
      return route.fulfill({ status: 200, contentType: "application/json", json: { reachable: true } });
    }
    if (url.pathname.endsWith(`/pms-connectors/${clioUid}/sync-now`) && method === "POST") {
      latest = connector({ lastSyncedAt: "2026-11-26T09:14:00", lastSyncStatus: "SUCCESS", lastSyncMessage: "Imported 128 time entries and 42 matters." });
      return route.fulfill({ status: 200, contentType: "application/json", json: latest });
    }
    return route.fulfill({ status: 404, contentType: "application/json", json: { message: `Unmocked API ${method} ${url.pathname}` } });
  });
  return { authorizeBodies };
}

test("connects Clio Manage with explicit region and dataset, then tests and syncs", async ({ page }) => {
  const { authorizeBodies } = await setup(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${app}/settings/data-room/pms-connectors`);
  await expect(page.getByRole("heading", { name: "Connect your practice system" })).toBeVisible();
  await expect(page.getByText("PMS data only")).toBeVisible();
  await page.getByLabel("Destination dataset").click();
  await page.getByRole("button", { name: "Historical matters and time", exact: true }).click();
  await page.getByRole("button", { name: /Europe/ }).click();
  await page.getByRole("button", { name: /Connect to Clio Manage/ }).click();
  await expect(page).toHaveURL(/clioConnection=connected/);
  await expect.poll(() => authorizeBodies).toEqual([{ datasetUid, region: "EU", displayName: "Clio Manage" }]);
  await expect(page.getByRole("heading", { name: "Connected PMS systems" })).toBeVisible();
  await expect(page.getByRole("article").getByText("Historical matters and time", { exact: true })).toBeVisible();
  await expect(page.getByRole("article").getByText("Europe", { exact: true })).toBeVisible();
  await expect(page.getByRole("article").getByText("Connected", { exact: true })).toBeVisible();
  await expect(page.getByText("Nov 26, 2026", { exact: false }).first()).toBeVisible();

  await page.getByRole("button", { name: "Test connection" }).click();
  await expect(page.locator("article p[role='status']")).toContainText("Connection test passed");
  await page.getByRole("button", { name: "Sync now" }).click();
  await expect(page.getByText("Imported 128 time entries and 42 matters.")).toBeVisible();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("lysp.clio-manage.regions"))).toContain(clioUid);

  await mkdir(evidence, { recursive: true });
  await page.screenshot({ path: join(evidence, "clio-manage-connected-desktop.png"), fullPage: true, animations: "disabled" });
});

test("Clio connection panel stays usable on mobile and blocks connection without a dataset", async ({ page }) => {
  await setup(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${app}/settings/data-room/pms-connectors`);
  await expect(page.getByRole("heading", { name: "Clio Manage" })).toBeVisible();
  const connect = page.getByRole("button", { name: /Connect to Clio Manage/ });
  await expect(connect).toBeDisabled();
  await page.getByLabel("Destination dataset").click();
  await page.getByRole("button", { name: "Historical matters and time", exact: true }).click();
  await expect(connect).toBeEnabled();
  await expect(page.getByText(/eBilling platform mappings and invoice coverage are managed separately/)).toBeVisible();
  await page.waitForTimeout(2500);
  const markState = await page.evaluate(() => {
    const mark = document.querySelector<HTMLImageElement>('[data-testid="clio-brand-mark"]');
    return { loaded: Boolean(mark?.complete && mark.naturalWidth > 0), fallback: Boolean(document.querySelector('[data-testid="clio-wordmark-fallback"]')) };
  });
  expect(markState.loaded || markState.fallback, "official Clio mark rendered, or accessible wordmark fallback appeared").toBe(true);
  console.log(`Clio official mark rendered in Playwright: ${markState.loaded}`);
  await mkdir(evidence, { recursive: true });
  await page.screenshot({ path: join(evidence, "clio-manage-setup-mobile.png"), fullPage: true, animations: "disabled" });
});
