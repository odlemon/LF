import { expect, test, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { requireLoopbackOrigin, restrictBrowserTo } from "./local-only";

const evidence = join(process.cwd(), "public", "ratebook-preflight-evidence");

function required(name: string): string {
  const value = process.env[name];
  if (!value?.trim()) throw new Error(`Set ${name} for the isolated local invoice identity run.`);
  return value;
}

async function runCheck(page: Page, label: string) {
  const responsePromise = page.waitForResponse((response) =>
    new URL(response.url()).pathname === "/api/v1/preflight/checks"
      && response.request().method() === "POST",
    { timeout: 45_000 },
  );
  await page.getByRole("button", { name: label }).click();
  const response = await responsePromise;
  expect(response.status(), "invoice check is accepted by the live backend").toBe(201);
  return response.json();
}

test.skip(process.env.LYSP_QA_LOCAL_ONLY !== "1", "Requires an opted-in loopback Lysp backend and isolated PostgreSQL database.");

test("live invoice identity confirmation survives corrected revisions in PostgreSQL", async ({ page, context }) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(15_000);
  page.setDefaultNavigationTimeout(25_000);

  const app = requireLoopbackOrigin("PLAYWRIGHT_BASE_URL", process.env.PLAYWRIGHT_BASE_URL, true);
  const backend = requireLoopbackOrigin("LYSP_QA_BACKEND_ORIGIN", process.env.LYSP_QA_BACKEND_ORIGIN);
  expect(new URL(backend).hostname).toBe("127.0.0.1");
  const browserBackend = `http://localhost:${new URL(backend).port}`;
  await restrictBrowserTo(context, [app, backend, browserBackend]);

  const email = required("LYSP_QA_EDITOR_EMAIL");
  const password = required("LYSP_QA_EDITOR_PASSWORD");
  const clientIdentifier = required("LYSP_QA_CLIENT_IDENTIFIER");
  const entityIdentifier = required("LYSP_QA_ENTITY_IDENTIFIER");
  const matterIdentifier = required("LYSP_QA_MATTER_IDENTIFIER");
  const runId = required("LYSP_QA_RUN_ID");
  const invoiceReference = `QA-LIVE-${Date.now()}`;
  const csv = Buffer.from(
    "line_reference,service_date,timekeeper_id,grade,hours,unit_rate,task_code,matter_identifier\n"
      + `LINE-001,2026-11-10,TK-1042,Senior Associate,2.5,500,L120,${matterIdentifier}\n`,
  );

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${app}/login`);
  await page.getByLabel(/email/i).fill(email);
  await page.locator('input[type="password"]').fill(password);
  const loginPromise = page.waitForResponse((response) =>
    new URL(response.url()).pathname === "/api/v1/auth/login"
      && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const loginResponse = await loginPromise;
  expect(loginResponse.status()).toBe(200);
  const login = await loginResponse.json() as { token: string; userUid: string; firmUid: string };
  expect(login.firmUid).toBeTruthy();
  expect(login.token).toBeTruthy();
  await expect(page).toHaveURL(`${app}/dashboard`);

  // Create a disposable firm-local client, then create its source IDs and matter target
  // through the real administration UI before checking an invoice against those records.
  const headers = { Authorization: `Bearer ${login.token}` };
  const clientName = `Codex local R01 QA ${runId}`;
  const clientResponse = await page.request.post(`${backend}/api/v1/clients`, {
    headers,
    data: {
      name: clientName,
      type: "CORPORATE",
      tier: "STANDARD",
      contactEmail: `qa-${runId}@example.test`,
      contactName: "Local QA Fixture",
      country: "United States",
    },
  });
  expect(clientResponse.status(), "temporary firm-local client is created").toBe(200);
  const client = await clientResponse.json() as { uid: string; name: string };
  const clientUid = client.uid;
  expect(client.name).toBe(clientName);

  await page.goto(`${app}/commercial-billing?view=clients`);
  await page.getByRole("button", { name: new RegExp(clientUid) }).click();
  await expect(page.getByRole("region", { name: /Coverage detail for/ })).toBeVisible();

  for (const [identifierType, identifierValue] of [
    ["CLIENT", clientIdentifier],
    ["ENTITY", entityIdentifier],
  ]) {
    await page.getByRole("button", { name: "Add identifier", exact: true }).click();
    const editor = page.locator("#client-coverage-editor");
    await editor.getByLabel("System namespace").fill("EBILLING");
    await editor.getByLabel("Source system").fill("Brightflag");
    await editor.getByLabel("Identifier type").fill(identifierType);
    await editor.getByLabel("Identifier value").fill(identifierValue);
    await editor.getByLabel("Effective from").fill("2026-01-01");
    await editor.getByLabel("Source reference · optional").fill(`local:codex-r01:${runId}`);
    await editor.getByRole("button", { name: "Save record" }).click();
    await expect(page.getByText("Add external identifier saved.", { exact: true })).toBeVisible();
    await expect(page.getByText(identifierValue, { exact: true })).toBeVisible();
  }

  await page.getByRole("button", { name: "Add matter ID mapping" }).click();
  const mappingForm = page.locator("#matter-identifier-editor");
  await mappingForm.getByLabel("System namespace").selectOption("EBILLING");
  await mappingForm.getByLabel("Source system").fill("Brightflag");
  await mappingForm.getByLabel("Exact source matter ID").fill(matterIdentifier);
  await mappingForm.getByLabel("Configured canonical Ratebook reference").fill(`MAT-${runId}`);
  await mappingForm.getByLabel("Effective from · inclusive").fill("2026-01-01");
  await mappingForm.getByLabel("Source reference · required").fill(`local:codex-r01:${runId}`);
  await mappingForm.getByRole("button", { name: "Save matter mapping" }).click({ timeout: 30_000 });
  await expect(page.getByRole("region", { name: "Matter identifier mappings" }))
    .toContainText(`MAT-${runId}`);

  await page.goto(`${app}/commercial-billing?view=preflight`);
  await page.getByRole("button", { name: "Check draft invoice" }).click();
  await page.getByLabel("Client profile").fill(clientUid);
  await page.getByLabel("Invoice reference").fill(invoiceReference);
  await page.getByLabel("Invoice currency").fill("GBP");
  await page.getByLabel("Billing route").selectOption("EBILLING");
  await page.getByLabel("Billing platform").fill("Brightflag");
  await expect(page.getByLabel("Identity source system")).toHaveValue("Brightflag");
  await page.getByLabel("Client identifier").fill(clientIdentifier);
  await page.getByLabel("Entity identifier (optional)").fill(entityIdentifier);
  await page.getByLabel("Invoice CSV").setInputFiles({
    name: "invoice.csv", mimeType: "text/csv", buffer: csv,
  });

  const first = await runCheck(page, "Run invoice check");
  expect(first.identity.status).toBe("CONFIRMATION_REQUIRED");
  expect(first.identity.dates[0].clientStatus).toBe("MATCHED");
  expect(first.identity.dates[0].entityStatus).toBe("MATCHED");
  expect(first.identity.dates[0].matterStatus).toBe("MATCHED");
  expect(first.identity.confirmedBy).toBeNull();
  const firstUid = first.check.uid as string;
  const detail = page.getByRole("region", { name: "Invoice check detail" });
  let identityEvidence = detail.getByRole("region", { name: "Invoice identity evidence" });
  await expect(detail.getByRole("heading", { name: `${invoiceReference} · revision 1` })).toBeVisible();
  await expect(identityEvidence.getByText("REVIEW · confirmation required", { exact: true })).toBeVisible();

  await detail.getByRole("button", { name: "Upload corrected revision" }).click();
  await expect(detail.getByLabel("Identity confirmation")).not.toBeChecked();
  await detail.getByLabel("Invoice CSV").setInputFiles({
    name: "corrected-unconfirmed.csv", mimeType: "text/csv", buffer: csv,
  });
  await detail.getByLabel("Client identifier").fill(clientIdentifier);
  await detail.getByLabel("Entity identifier (optional)").fill(entityIdentifier);
  const second = await runCheck(page, "Run revision check");
  expect(second.check.revision).toBe(2);
  expect(second.check.previousCheckUid).toBe(firstUid);
  expect(second.identity.status).toBe("CONFIRMATION_REQUIRED");
  expect(second.identity.confirmedBy).toBeNull();

  await detail.getByRole("button", { name: "Upload corrected revision" }).click();
  await expect(detail.getByLabel("Identity confirmation")).not.toBeChecked();
  await detail.getByLabel("Invoice CSV").setInputFiles({
    name: "corrected-confirmed.csv", mimeType: "text/csv", buffer: csv,
  });
  await detail.getByLabel("Client identifier").fill(clientIdentifier);
  await detail.getByLabel("Entity identifier (optional)").fill(entityIdentifier);
  await detail.getByLabel("Identity confirmation").check();
  const third = await runCheck(page, "Run revision check");
  expect(third.check.revision).toBe(3);
  expect(third.check.previousCheckUid).toBe(second.check.uid);
  expect(third.identity.status).toBe("CONFIRMED");
  expect(third.identity.confirmedBy).toBeTruthy();
  expect(third.identity.confirmedAt).toBeTruthy();
  await expect(detail.getByText("Invoice level · Owner Billing", { exact: true })).toBeVisible();

  identityEvidence = detail.getByRole("region", { name: "Invoice identity evidence" });
  await expect(detail.getByRole("heading", { name: `${invoiceReference} · revision 3` })).toBeVisible();
  await expect(identityEvidence.getByText("Confirmed", { exact: true })).toBeVisible();
  await expect(identityEvidence).toContainText("Confirmed by");
  await expect(identityEvidence).toContainText("Confirmed at");
  await expect(identityEvidence).toContainText(`Ratebook target: MAT-${runId}`);

  // Fresh authenticated HTTP GETs reload every revision from the live backend/DB.
  const persistedFirstResponse = await page.request.get(
    `${backend}/api/v1/preflight/checks/${firstUid}`, { headers },
  );
  expect(persistedFirstResponse.status()).toBe(200);
  const persistedFirst = await persistedFirstResponse.json();
  expect(persistedFirst.identity.status).toBe("CONFIRMATION_REQUIRED");
  expect(persistedFirst.check.latest).toBe(false);
  const persistedSecondResponse = await page.request.get(
    `${backend}/api/v1/preflight/checks/${second.check.uid}`, { headers },
  );
  expect(persistedSecondResponse.status()).toBe(200);
  const persistedSecond = await persistedSecondResponse.json();
  expect(persistedSecond.identity.status).toBe("CONFIRMATION_REQUIRED");
  expect(persistedSecond.check.latest).toBe(false);
  expect(persistedSecond.check.previousCheckUid).toBe(firstUid);
  const persistedLatestResponse = await page.request.get(
    `${backend}/api/v1/preflight/checks/${third.check.uid}`, { headers },
  );
  expect(persistedLatestResponse.status()).toBe(200);
  const persistedLatest = await persistedLatestResponse.json();
  expect(persistedLatest.identity.status).toBe("CONFIRMED");
  expect(persistedLatest.identity.confirmedBy).toBe(third.identity.confirmedBy);
  expect(persistedLatest.identity.confirmedAt).toBe(third.identity.confirmedAt);
  expect(persistedLatest.identity.dates[0].matterStatus).toBe("MATCHED");
  expect(persistedLatest.identity.dates[0].resolvedMatterReference).toBe(`MAT-${runId}`);
  expect(persistedLatest.check.latest).toBe(true);

  await mkdir(evidence, { recursive: true });
  await page.screenshot({
    path: join(evidence, "invoice-identity-live-confirmed-2026-11-27.png"),
    fullPage: true,
    animations: "disabled",
  });
});
