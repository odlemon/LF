import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const origin = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3001";

test("firm admin can configure Clio without redisplaying the secret", async ({ page }, testInfo) => {
  const evidence = testInfo.outputPath("captures");
  test.setTimeout(90_000);
  const token = Buffer.from(JSON.stringify({ sub: "qa@lysp.local", exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url");
  await page.addInitScript((value) => localStorage.setItem("token", value), `qa.${token}.mock-signature`);
  let saved = false;
  let authorized = false;
  let syncStatus = "CONNECTED";
  let syncStarted = false;
  let syncStatusPolls = 0;
  let requestBody: Record<string, unknown> | null = null;
  let authorizeBody: Record<string, unknown> | null = null;
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "eu.app.clio.com") { authorized = true; return route.fulfill({ contentType: "text/html", body: "<main>Mock Clio consent page</main>" }); }
    if (!/\/api\/v1\//.test(url.pathname) && !/\/v1\//.test(url.pathname)) return route.continue();
    const method = route.request().method();
    if (url.pathname.endsWith("/auth/me")) return route.fulfill({ json: { uid: "admin", email: "qa@lysp.local", firstName: "QA", lastName: "User", roles: [{ name: "FIRM_ADMIN", permissions: [{ name: "DATAROOM_READ" }, { name: "DATAROOM_ADMIN" }] }] } });
    if (url.pathname.endsWith("/data-room/datasets")) return route.fulfill({ json: { content: [{ uid: "dataset-a", name: "Clio time entries", category: "TIME_ENTRIES", status: "PENDING", totalDocuments: 0, processedDocuments: 0, failedDocuments: 0, skippedDocuments: 0, totalRecords: 0 }], totalPages: 1, totalElements: 1 } });
    if (url.pathname.endsWith("/pms-connectors") && method === "GET") {
      if (syncStarted) {
        syncStatusPolls += 1;
        if (syncStatusPolls >= 3) syncStatus = "COMPLETED";
      }
      return route.fulfill({ json: authorized ? [{ uid: "connector-a", firmUid: "firm-a", datasetUid: "dataset-a", systemType: "CLIO_MANAGE", displayName: "Clio Manage", baseUrl: "https://eu.app.clio.com/api/v4", active: true, syncIntervalHours: 24, lastSyncStatus: syncStatus, lastSyncMessage: syncStatus === "SUBMITTED" ? "Submitted for asynchronous import" : null, lastSyncedAt: null }] : [] });
    }
    if (url.pathname.endsWith("/pms-connectors/clio-manage/authorize") && method === "POST") {
      authorizeBody = route.request().postDataJSON();
      authorized = true;
      return route.fulfill({ json: { authorizationUrl: "https://eu.app.clio.com/oauth/authorize?client_id=firm-app-id&state=test-state" } });
    }
    if (url.pathname.endsWith("/pms-connectors/connector-a/sync-now") && method === "POST") { syncStatus = "SUBMITTED"; syncStarted = true; syncStatusPolls = 0; return route.fulfill({ json: { uid: "connector-a", firmUid: "firm-a", datasetUid: "dataset-a", systemType: "CLIO_MANAGE", displayName: "Clio Manage", baseUrl: "https://eu.app.clio.com/api/v4", active: true, syncIntervalHours: 24, lastSyncStatus: syncStatus, lastSyncMessage: "Submitted for asynchronous import" } }); }
    if (url.pathname.endsWith("/integrations/clio-manage/settings")) {
      if (method === "PUT") { requestBody = route.request().postDataJSON(); saved = true; }
      return route.fulfill({ json: saved ? { configured: true, clientId: "firm-app-id", region: "EU", secretConfigured: true, connectionStatus: "REAUTH_REQUIRED", callbackUrl: "http://127.0.0.1:8080/api/v1/data-room/pms-connectors/clio-manage/callback" } : { configured: false, secretConfigured: false, connectionStatus: "NOT_CONFIGURED" } });
    }
    return route.fulfill({ status: 404, json: { message: "Not mocked" } });
  });

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${origin}/settings/data-room/pms-connectors`);
  await expect(page.locator("#clio-settings-title")).toBeVisible();
  await page.getByLabel("Client ID").fill("firm-app-id");
  await page.getByLabel("Client secret", { exact: true }).fill("example-secret-for-test");
  await page.getByLabel("Clio account region").click();
  await page.getByRole("option", { name: "Europe", exact: true }).click();
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Client secret saved")).toBeVisible();
  await expect(page.getByText("Clio authorization needs to be renewed. Reconnect the account below.")).toBeVisible();
  await expect(page.getByLabel("Client secret", { exact: true })).toHaveCount(0);
  await expect(page.locator("input").filter({ visible: true }).evaluateAll((inputs) => inputs.some((input) => (input as HTMLInputElement).value === "example-secret-for-test"))).resolves.toBe(false);
  expect(requestBody).toEqual({ clientId: "firm-app-id", clientSecret: "example-secret-for-test", region: "EU" });
  await page.reload();
  await expect(page.locator("#clio-settings-title")).toBeVisible();
  await expect(page.getByLabel("Client ID")).toHaveValue("firm-app-id");
  await expect(page.getByText("Client secret saved")).toBeVisible();
  await expect(page.getByLabel("Client secret", { exact: true })).toHaveCount(0);
  await expect(page.locator("input").filter({ visible: true }).evaluateAll((inputs) => inputs.some((input) => (input as HTMLInputElement).value === "example-secret-for-test"))).resolves.toBe(false);
  const mark = page.getByRole("img", { name: "Clio", exact: true }).first();
  await expect(mark).toBeVisible();
  await expect.poll(() => mark.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth > 0)).toBe(true);
  await mkdir(evidence, { recursive: true });
  await page.screenshot({ path: join(evidence, "clio-settings-desktop.png"), fullPage: true, animations: "disabled" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: join(evidence, "clio-settings-mobile.png"), fullPage: true, animations: "disabled" });
  await page.getByLabel("Destination dataset").click();
  await page.getByRole("option", { name: "Clio time entries", exact: true }).click();
  await page.getByRole("button", { name: "Connect to Clio Manage" }).click();
  await expect(page.getByText("Mock Clio consent page")).toBeVisible();
  expect(authorizeBody).toEqual({ datasetUid: "dataset-a", region: "EU", displayName: "Clio Manage" });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${origin}/settings/data-room/pms-connectors`);
  await expect(page.locator("#clio-settings-title")).toBeVisible();
  await expect(page.getByText("Clio time entries · Active")).toBeVisible();
  await page.getByRole("button", { name: "Sync now" }).click();
  await expect(page.getByText(/Sync submitted for processing/)).toBeVisible();
  await expect(page.getByText("Last sync: SUBMITTED")).toBeVisible();
  await page.getByRole("region", { name: "Connect your account" }).screenshot({ path: join(evidence, "clio-sync-submitted-desktop.png"), animations: "disabled" });
  await expect(page.getByText("Last sync: COMPLETED")).toBeVisible({ timeout: 12_000 });
  await expect(page.getByText(/Sync completed/)).toBeVisible();
  await page.getByRole("region", { name: "Connect your account" }).screenshot({ path: join(evidence, "clio-sync-completed-desktop.png"), animations: "disabled" });
});
