import { expect, test, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { requireLoopbackOrigin, restrictBrowserTo } from "./local-only";

const evidence = join(process.cwd(), "public", "ratebook-preflight-evidence");

function required(name: string): string {
  const value = process.env[name];
  if (!value?.trim()) throw new Error(`Set ${name} for the opted-in loopback matter identity run.`);
  return value;
}

test.skip(process.env.LYSP_QA_MATTER_MAPPING_LOCAL_ONLY !== "1", "Requires explicit opt-in to the loopback Lysp app and isolated PostgreSQL database.");

test("live matter ID mapping flows from client coverage through Preflight and persists in PostgreSQL", async ({ page, context }) => {
  test.setTimeout(150_000);
  page.setDefaultTimeout(20_000);
  page.setDefaultNavigationTimeout(30_000);

  const app = requireLoopbackOrigin("PLAYWRIGHT_BASE_URL", process.env.PLAYWRIGHT_BASE_URL, true);
  const backend = requireLoopbackOrigin("LYSP_QA_BACKEND_ORIGIN", process.env.LYSP_QA_BACKEND_ORIGIN);
  expect(new URL(backend).hostname).toBe("127.0.0.1");
  const browserBackend = `http://localhost:${new URL(backend).port}`;
  await restrictBrowserTo(context, [app, backend, browserBackend]);

  const email = required("LYSP_QA_EDITOR_EMAIL");
  const password = required("LYSP_QA_EDITOR_PASSWORD");
  const clientUid = required("LYSP_QA_CLIENT_PROFILE_UID");
  const clientIdentifier = required("LYSP_QA_CLIENT_IDENTIFIER");
  const entityIdentifier = required("LYSP_QA_ENTITY_IDENTIFIER");
  const identityNamespace = process.env.LYSP_QA_IDENTITY_NAMESPACE ?? "EBILLING";
  const sourceSystem = process.env.LYSP_QA_IDENTITY_SOURCE_SYSTEM ?? "Brightflag";
  const matterIdentifier = `0000${Date.now()}`;
  const matterReference = "QA-LIVE-MATTER-0001";
  const sourceReference = `qa-e2e:matter-identity:${Date.now()}`;
  const invoiceReference = `QA-MATTER-${Date.now()}`;
  const csv = Buffer.from(
    "line_reference,service_date,timekeeper_id,grade,hours,unit_rate,task_code,matter_identifier,currency\n"
      + `LINE-001,2026-11-27,TK-1042,Senior Associate,2.5,500,L120,${matterIdentifier},GBP\n`,
  );

  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto(`${app}/login`);
  await page.getByLabel(/email/i).fill(email);
  await page.locator('input[type="password"]').fill(password);
  const loginPromise = page.waitForResponse((response) =>
    new URL(response.url()).pathname === "/api/v1/auth/login" && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const loginResponse = await loginPromise;
  expect(loginResponse.status()).toBe(200);
  const login = await loginResponse.json() as { token: string; firmUid: string };
  expect(login.firmUid).toBeTruthy();

  await page.goto(`${app}/commercial-billing?view=clients`);
  await page.getByPlaceholder("Name or client ID").fill(clientUid);
  const clientRow = page.locator("table tbody tr").filter({ hasText: clientUid });
  await expect(clientRow).toBeVisible();
  await clientRow.getByRole("button").click();
  const clientDetail = page.getByRole("region", { name: /Coverage detail for/ });
  await expect(clientDetail.getByText(clientUid, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Add matter ID mapping" }).click();
  await page.getByLabel("System namespace").selectOption(identityNamespace);
  await page.getByLabel("Source system").fill(sourceSystem);
  await page.getByLabel("Exact source matter ID").fill(matterIdentifier);
  await page.getByLabel("Canonical Ratebook matter reference").fill(matterReference);
  await page.getByLabel("Effective from · inclusive").fill("2026-01-01");
  await page.getByLabel("Source reference · required").fill(sourceReference);
  await page.getByRole("button", { name: "Save matter mapping" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Matter ID mapping saved." })).toBeVisible();
  const mappingsRegion = page.getByRole("region", { name: "Matter identifier mappings" });
  await expect(mappingsRegion).toContainText(matterIdentifier);
  await expect(mappingsRegion).toContainText(matterReference);

  const headers = { Authorization: `Bearer ${login.token}` };
  const mappingResponse = await page.request.get(
    `${backend}/api/v1/ratebook/client-coverage/${clientUid}/matter-identifiers`, { headers },
  );
  expect(mappingResponse.status()).toBe(200);
  const persistedMappings = await mappingResponse.json() as Array<Record<string, unknown>>;
  const persistedMapping = persistedMappings.find((mapping) =>
    mapping.systemNamespace === identityNamespace && mapping.sourceSystem === sourceSystem
      && mapping.identifierValue === matterIdentifier && mapping.sourceReference === sourceReference,
  );
  expect(persistedMapping).toBeTruthy();
  expect(persistedMapping).toMatchObject({ clientProfileUid: clientUid, matterReference, effectiveFrom: "2026-01-01", effectiveTo: null });

  await mkdir(evidence, { recursive: true });
  await page.screenshot({ path: join(evidence, "matter-identifier-live-management-2026-11-27.png"), fullPage: true, animations: "disabled" });

  await page.goto(`${app}/commercial-billing?view=preflight`);
  await page.getByRole("button", { name: "Check draft invoice" }).click();
  await page.getByLabel("Client profile").fill(clientUid);
  await page.getByLabel("Invoice reference").fill(invoiceReference);
  await page.getByLabel("Invoice currency").fill("GBP");
  await page.getByLabel("Identity namespace").selectOption(identityNamespace);
  await page.getByLabel("Identity source system").fill(sourceSystem);
  await page.getByLabel("Client identifier").fill(clientIdentifier);
  await page.getByLabel("Entity identifier (optional)").fill(entityIdentifier);
  await page.getByLabel("Invoice CSV").setInputFiles({ name: "matter-invoice.csv", mimeType: "text/csv", buffer: csv });

  const preview = page.getByRole("region", { name: "Invoice identity preview" });
  await expect(preview).toContainText("Matched");
  await expect(preview).toContainText(matterIdentifier);
  await expect(preview).toContainText(matterReference);
  await expect(page.getByLabel("Matter ID · exact value from CSV")).toHaveValue(matterIdentifier);
  await expect(page.getByLabel("Matter reference")).toHaveValue(matterReference);
  await expect(page.getByLabel("Identity confirmation")).not.toBeChecked();
  await page.screenshot({ path: join(evidence, "matter-identity-live-preview-2026-11-27.png"), fullPage: true, animations: "disabled" });

  const checkResponsePromise = page.waitForResponse((response) =>
    new URL(response.url()).pathname === "/api/v1/preflight/checks"
      && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Run invoice check" }).click();
  const checkResponse = await checkResponsePromise;
  expect(checkResponse.status()).toBe(201);
  const created = await checkResponse.json() as { check: { uid: string }; identity: { status: string; dates: Array<Record<string, unknown>> } };
  expect(created.identity.status).toBe("CONFIRMATION_REQUIRED");
  expect(created.identity.dates[0]).toMatchObject({
    serviceDate: "2026-11-27",
    matterStatus: "MATCHED",
    matterMappingUid: persistedMapping?.uid,
    matterClientProfileUid: clientUid,
    resolvedMatterReference: matterReference,
  });
  expect(page.getByLabel("Identity confirmation")).not.toBeChecked();

  const detailResponse = await page.request.get(`${backend}/api/v1/preflight/checks/${created.check.uid}`, { headers });
  expect(detailResponse.status()).toBe(200);
  const detail = await detailResponse.json() as { identity: { status: string; dates: Array<Record<string, unknown>> } };
  expect(detail.identity.status).toBe("CONFIRMATION_REQUIRED");
  expect(detail.identity.dates[0]).toMatchObject({
    matterStatus: "MATCHED",
    matterMappingUid: persistedMapping?.uid,
    matterClientProfileUid: clientUid,
    resolvedMatterReference: matterReference,
  });
  await page.screenshot({ path: join(evidence, "matter-identity-live-review-2026-11-27.png"), fullPage: true, animations: "disabled" });
});

