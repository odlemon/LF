import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { BillingRoute, CoverageSnapshot, Finding, InvoiceCheckDetail } from "../../../src/modules/commercial-billing/preflight.types";

const app = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3001";
const coveragePath = "/api/v1/ratebook/client-coverage";

function makeToken() {
  const payload = Buffer.from(JSON.stringify({ sub: "coverage-ui@lysp.local", exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url");
  return `qa.${payload}.mock-signature`;
}

const clients = [
  {
    clientProfileUid: "client-001",
    clientName: "Northstar Legal Services",
    parentClientProfileUid: "parent-001",
    parentClientName: "Northstar Holdings",
    pmsMappingCount: 1,
    ebillingMappingCount: 1,
    billingCoverageSummary: "COVERED, NOT_COVERED",
    guidelineCoverageStatus: "PUBLISHED",
  },
  {
    clientProfileUid: "client-002",
    clientName: "Matter Labs",
    parentClientProfileUid: null,
    parentClientName: null,
    pmsMappingCount: 0,
    ebillingMappingCount: 1,
    billingCoverageSummary: "NOT_REQUIRED",
    guidelineCoverageStatus: "MISSING",
  },
  {
    clientProfileUid: "client-003",
    clientName: "Summit Counsel Group",
    parentClientProfileUid: null,
    parentClientName: null,
    pmsMappingCount: 0,
    ebillingMappingCount: 0,
    billingCoverageSummary: "UNKNOWN",
    guidelineCoverageStatus: "AMBIGUOUS",
  },
];

function detail(clientProfileUid: string, confirmed = false) {
  if (clientProfileUid === "client-002") {
    return {
      clientProfileUid,
      clientName: "Matter Labs",
      asOf: "2026-11-26",
      guidelineCoverageStatus: "MISSING",
      hierarchyCoverageStatus: "MISSING",
      hierarchyAtDate: null,
      hierarchyHistory: [],
      externalIdentifiers: [],
      billingCoverageAtDate: [{
        uid: "coverage-002",
        clientProfileUid,
        platform: "Elite 3E",
        status: "NOT_REQUIRED",
        effectiveFrom: "2026-01-01",
        effectiveTo: null,
        changeReason: "Client confirms billing through a different channel.",
        sourceReference: "engagement-terms-84",
        recordedBy: "user-author",
        confirmedBy: confirmed ? "user-reviewer" : null,
        confirmedAt: confirmed ? "2026-11-26T10:00:00Z" : null,
      }],
      billingCoverageHistory: [],
    };
  }
  if (clientProfileUid === "client-003") {
    return { clientProfileUid, clientName: "Summit Counsel Group", asOf: "2026-11-26",
      guidelineCoverageStatus: "AMBIGUOUS", hierarchyCoverageStatus: "MISSING", hierarchyAtDate: null,
      hierarchyHistory: [], externalIdentifiers: [], billingCoverageAtDate: [], billingCoverageHistory: [] };
  }
  const hierarchyRecord = {
    uid: "hierarchy-001",
    clientProfileUid,
    parentClientProfileUid: "parent-001",
    effectiveFrom: "2026-01-01",
    effectiveTo: null,
    changeReason: "Recorded corporate link",
    sourceReference: "client-schedule-11",
    recordedBy: "user-author",
    recordedAt: "2026-01-02T10:00:00Z",
    supersededBy: null,
    supersededAt: null,
  };
  const billingRecord = {
    uid: "coverage-001",
    clientProfileUid,
    platform: "Aderant",
    status: "COVERED",
    effectiveFrom: "2026-01-01",
    effectiveTo: null,
    recordedBy: "user-author",
    recordedAt: "2026-01-02T10:00:00Z",
    confirmedBy: null,
    confirmedAt: null,
    supersededBy: null,
    supersededAt: null,
  };
  return {
    clientProfileUid,
    clientName: "Northstar Legal Services",
    asOf: "2026-11-26",
    guidelineCoverageStatus: "PUBLISHED",
    hierarchyCoverageStatus: "RESOLVED",
    hierarchyAtDate: hierarchyRecord,
    hierarchyHistory: [hierarchyRecord],
    externalIdentifiers: [],
    billingCoverageAtDate: [billingRecord],
    billingCoverageHistory: [billingRecord],
  };
}

async function mockApp(page: import("@playwright/test").Page, permissions: string[], userUid = "user-reviewer") {
  let confirmedCoverage = false;
  await page.addInitScript((token) => localStorage.setItem("token", token), makeToken());
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (!/\/api\/v1\//.test(url.pathname) && !/\/v1\//.test(url.pathname)) return route.continue();
    if (url.pathname.endsWith("/auth/me")) {
      return route.fulfill({ status: 200, contentType: "application/json", json: {
        uid: userUid, email: "coverage-ui@lysp.local", firstName: "QA", lastName: "Reviewer",
        roles: [{ name: "FIRM_USER", permissions: permissions.map((name) => ({ name })) }],
      } });
    }
    if (url.pathname === coveragePath && route.request().method() === "GET") {
      return route.fulfill({ status: 200, contentType: "application/json", json: { items: clients, page: 0, size: 50, totalElements: clients.length, hasNext: false } });
    }
    if (url.pathname.startsWith(`${coveragePath}/`)) {
      const parts = url.pathname.slice(coveragePath.length + 1).split("/").map(decodeURIComponent);
      const clientUid = parts[0];
      if (route.request().method() === "GET" && parts.length === 1) {
        return route.fulfill({ status: 200, contentType: "application/json", json: detail(clientUid, confirmedCoverage) });
      }
      if (route.request().method() === "POST" && parts[1] === "billing-coverage" && parts[3] === "confirm") {
        confirmedCoverage = true;
        return route.fulfill({ status: 200, contentType: "application/json", json: detail(clientUid, confirmedCoverage) });
      }
      if (route.request().method() === "POST" && parts[1] === "billing-coverage") {
        const body = route.request().postDataJSON();
        return route.fulfill({ status: 201, contentType: "application/json", json: { ...detail(clientUid), lastCreatedCoverage: body } });
      }
    }
    return route.fulfill({ status: 404, contentType: "application/json", json: { message: "Unmocked test API route" } });
  });
}

test("imports an approval export from an empty agreement only after preview and confirmation", async ({ page }) => {
  await mockApp(page, ["RATEBOOK_READ", "RATEBOOK_WRITE"]);
  const calls: string[] = [];
  const agreement = {
    agreementUid: "agreement-001", clientProfileUid: "client-001", version: 1, status: "ACTIVE",
    source: "MANUAL", currency: "GBP", matterReference: "MAT-001", gradeRates: { ASSOC: 400 },
    timekeeperRates: {}, gradeRateCandidates: {}, approvedTimekeeperIds: [], approvedTimekeeperCount: 0,
  };
  await page.route("**/api/v1/ratebook/agreements**", async route => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (path.endsWith("/timekeepers/import")) {
      const dryRun = url.searchParams.get("dryRun");
      calls.push(dryRun ?? "");
      return route.fulfill({ json: {
        agreementUid: "agreement-001", imported: dryRun === "false", rowsRead: 2,
        additions: [{ rowNumber: 2, timekeeperId: "TK-1", sourceLevel: "Associate", grade: "ASSOC", effectiveFrom: "2026-12-01" }],
        matches: [], rejections: [{ rowNumber: 3, timekeeperId: "TK-2", reason: "Not approved: Pending" }], discrepancies: [],
      } });
    }
    if (path.endsWith("/timekeepers/coverage-gaps")) return route.fulfill({ json: [{
      uid: "gap-1", scope: "AGREEMENT", code: "TIMEKEEPER_LIST_NOT_LOADED", label: "Timekeeper list not loaded",
      firstSeenAt: "2026-12-01T10:00:00Z", reason: "Approval list not supplied.",
    }] });
    if (path.endsWith("/agreement-001")) return route.fulfill({ json: agreement });
    if (path.endsWith("/agreements")) return route.fulfill({ json: [agreement] });
    return route.fulfill({ json: [] });
  });
  await page.goto(`${app}/commercial-billing?view=ratebook&agreement=agreement-001`);
  await expect(page.getByText("No dated approvals yet")).toBeVisible();
  await expect(page.getByText("Approval list not supplied.")).toBeVisible();
  await page.getByRole("button", { name: "Import approval export" }).click();
  await page.getByRole("dialog", { name: "Import approval export" }).locator('input[type="file"]').setInputFiles({
    name: "approvals.csv", mimeType: "text/csv", buffer: Buffer.from("Timekeeper ID,Level,Status\nTK-1,Associate,Approved\nTK-2,Associate,Pending"),
  });
  await page.getByRole("button", { name: "Preview export" }).click();
  await expect(page.getByText(/Associate → ASSOC/)).toBeVisible();
  await expect(page.getByText(/Not approved: Pending/)).toBeVisible();
  expect(calls).toEqual(["true"]);
  await page.getByRole("button", { name: "Confirm import" }).click();
  await expect.poll(() => calls).toEqual(["true", "false"]);
});

test("shows historical coverage separately from rule precision", async ({ page }) => {
  await mockApp(page, ["PREFLIGHT_READ"]);
  await page.route("**/api/v1/preflight/reports/rule-scorecard**", route => route.fulfill({ json: {
    from: "2026-12-01", to: "2026-12-31", decidedInvoices: 2, readyThenRejected: 0,
    rules: [{ code: "RATE_EXCEEDED", title: "Rate exceeded", flagged: 2, confirmed: 1,
      falseAlarms: 1, missed: 0, precisionPercent: 50, keepsMissing: false }],
    coverageGaps: [{ code: "BILLING_ROUTE_UNKNOWN", title: "Billing route not confirmed", invoices: 2 }],
  } }));
  await page.goto(`${app}/commercial-billing/controls`);
  const observations = page.getByRole("region", { name: "Coverage observations" });
  await expect(observations).toBeVisible();
  await expect(observations.getByText("Billing route not confirmed")).toBeVisible();
  await expect(observations.getByText("2 decided invoices")).toBeVisible();
  await expect(observations.getByText(/precision/i)).toHaveCount(1);
  await expect(observations.getByText("50%")).toHaveCount(0);
  await expect(page.getByRole("row", { name: /Rate exceeded/ })).toContainText("50%");
});

function multipartField(body: string, name: string) {
  return body.match(new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r\\n]*)`))?.[1] ?? "";
}

async function mockPreflightRoutes(page: import("@playwright/test").Page) {
  const submittedBodies: string[] = [];
  const checks = new Map<string, InvoiceCheckDetail>();

  await page.route("**/api/v1/preflight/summary", (route) => route.fulfill({ status: 200, contentType: "application/json", json: {
    invoicesChecked: 0, checksRun: 0, currentHolds: 0, currentReviews: 0,
    currentReady: 0, invoicesAccepted: 0, invoicesRejected: 0, invoicesWithPayments: 0,
  } }));
  await page.route("**/api/v1/preflight/guidelines**", (route) => route.fulfill({ status: 200, contentType: "application/json", json: [] }));
  await page.route("**/api/v1/preflight/checks**", async (route) => {
    const url = new URL(route.request().url());
    if (route.request().method() === "POST" && url.pathname === "/api/v1/preflight/checks") {
      const body = route.request().postData() ?? "";
      submittedBodies.push(body);
      const billingRoute = multipartField(body, "billingRoute") as BillingRoute;
      const billingPlatform = multipartField(body, "billingPlatform") || null;
      const uid = `check-${submittedBodies.length}`;
      const coverageSnapshots: CoverageSnapshot[] = ["2026-11-03", "2026-11-05"].map((serviceDate, index) => ({
        serviceDate,
        clientProfileUid: "client-001",
        parentClientProfileUid: index === 0 ? null : "parent-001",
        billingRoute,
        billingPlatform,
        coverageStatus: billingRoute === "UNKNOWN" ? "UNKNOWN" : "PENDING",
        identifierStatus: index === 0 ? "RESOLVED" : "UNKNOWN",
        platformPackStatus: billingRoute === "EBILLING" ? "REVIEW" : "NOT_APPLICABLE",
        guidelineStatus: "PUBLISHED",
      }));
      const coverageFinding: Finding = {
        code: "CLIENT_COVERAGE_REVIEW",
        severity: "REVIEW",
        lineNumber: 1,
        lineReference: "coverage",
        ruleUid: null,
        owner: "CLIENT_COVERAGE",
        message: "Coverage needs confirmation for this service period.",
        suggestedAction: "Verify the client and platform records before submission.",
        agreement: null,
        guideline: null,
        sourceDocumentReference: null,
        sourceClause: null,
        sourceDocumentUid: null,
        sourcePageNumber: null,
        sourceExcerpt: null,
        citationStatus: null,
        expectedRate: null,
        actualRate: null,
        exposureAmount: 0,
      };
      const result: InvoiceCheckDetail = {
        check: {
          uid,
          invoiceUid: `invoice-${uid}`,
          clientProfileUid: multipartField(body, "clientProfileUid") || "client-003",
          invoiceReference: multipartField(body, "invoiceReference") || "INV-1001",
          matterReference: multipartField(body, "matterReference") || null,
          currency: multipartField(body, "currency") || "GBP",
          billingRoute,
          billingPlatform,
          previousCheckUid: null,
          revision: 1,
          latest: true,
          verdict: "REVIEW",
          receivedAt: "2026-11-26T10:00:00Z",
          lineCount: 2,
          findingCount: billingRoute === "EBILLING" ? 1 : 0,
          invoiceAmount: 1200,
          exposure: { currency: "GBP", total: 0, byIssue: {} },
          outcomeTypes: [],
          coverageSnapshots,
        },
        lines: [],
        findings: [],
        outcomes: [],
        coverageSnapshots,
        coverageFindings: billingRoute === "EBILLING" ? [coverageFinding] : [],
      };
      checks.set(uid, result);
      return route.fulfill({ status: 201, contentType: "application/json", json: result });
    }
    if (route.request().method() === "GET" && url.pathname === "/api/v1/preflight/checks") {
      const items = [...checks.values()].map(({ check }) => check);
      return route.fulfill({ status: 200, contentType: "application/json", json: { items, limit: 25, offset: 0, total: items.length } });
    }
    const uid = url.pathname.split("/").at(-1) ?? "";
    const result = checks.get(uid);
    return result
      ? route.fulfill({ status: 200, contentType: "application/json", json: result })
      : route.fulfill({ status: 404, contentType: "application/json", json: { message: "Check not found" } });
  });

  return submittedBodies;
}

test("renders explicit unknown and pending states, and permits only eligible second-user confirmation", async ({ page }, testInfo) => {
  await mockApp(page, ["RATEBOOK_READ", "RATEBOOK_WRITE", "CLIENT_COVERAGE_CONFIRM"]);
  const coverageRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes(coveragePath)) coverageRequests.push(request.url());
  });
  await page.goto(`${app}/commercial-billing?view=clients`);
  await expect(page.getByRole("heading", { name: "Clients & coverage" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Northstar Legal Services/ })).toBeVisible();
  const listRequest = coverageRequests.find((url) => new URL(url).pathname === coveragePath);
  expect(listRequest).toBeTruthy();
  expect(new URL(listRequest!).searchParams.get("page")).toBe("0");
  expect(new URL(listRequest!).searchParams.get("size")).toBe("50");
  expect(new URL(listRequest!).searchParams.get("asOf")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await expect(page.getByRole("row").filter({ hasText: "Summit Counsel Group" }).getByText("Unknown · no verified record")).toBeVisible();
  const northstarRow = page.getByRole("row").filter({ hasText: "Northstar Legal Services" });
  await expect(northstarRow.getByRole("cell", { name: /^1 \/ 1$/ })).toBeVisible();
  await expect(northstarRow.getByText("Covered", { exact: true })).toBeVisible();
  await expect(northstarRow.getByText("Not covered", { exact: true })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "Matter Labs" }).getByText("Not required · awaiting second user")).toBeVisible();
  await page.getByRole("button", { name: /Matter Labs/ }).click();
  const clientDetail = page.getByRole("region", { name: "Coverage detail for Matter Labs" });
  await expect(clientDetail.getByText("Not required · awaiting second user")).toBeVisible();
  await expect(page.getByText("Parent links do not inherit client rates, coverage, or other data in this view.")).toBeVisible();
  const evidenceDir = testInfo.outputPath("captures");
  await mkdir(evidenceDir, { recursive: true });
  await page.screenshot({ path: join(evidenceDir, "clients-coverage-desktop.png"), fullPage: true });
  await page.getByRole("button", { name: "Confirm not required" }).click();
  await expect(clientDetail.getByText(/Confirmed by Firm user/)).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  const widths = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }));
  expect(widths.document).toBeLessThanOrEqual(widths.viewport);
  const clientList = page.getByRole("region", { name: "Client coverage records" });
  await clientList.scrollIntoViewIfNeeded();
  await clientList.screenshot({ path: join(evidenceDir, "clients-coverage-mobile.png") });
});

test("shows the not-required confirmation as pending when the user lacks confirmation permission", async ({ page }) => {
  await mockApp(page, ["RATEBOOK_READ", "RATEBOOK_WRITE"]);
  await page.goto(`${app}/commercial-billing?view=clients`);
  const selectMatter = page.getByRole("button", { name: /Matter Labs/ });
  await selectMatter.focus();
  await selectMatter.press("Enter");
  await expect(selectMatter).toHaveAttribute("aria-pressed", "true");
  const clientDetail = page.getByRole("region", { name: "Coverage detail for Matter Labs" });
  await expect(clientDetail.getByText("Not required · awaiting second user")).toBeVisible();
  await expect(page.getByText(/Your account does not have confirmation permission/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirm not required" })).toHaveCount(0);
});

test("shows retryable error and clear empty states for the coverage list", async ({ page }) => {
  await mockApp(page, ["RATEBOOK_READ"]);
  let failed = true;
  await page.route((url) => url.pathname === coveragePath, async (route) => {
    if (failed) return route.fulfill({ status: 400, contentType: "application/json", json: { message: "Coverage list unavailable" } });
    return route.fulfill({ status: 200, contentType: "application/json", json: { items: [], page: 0, size: 50, totalElements: 0, hasNext: false } });
  });
  await page.goto(`${app}/commercial-billing?view=clients`);
  await expect(page.getByText("Coverage list unavailable")).toBeVisible();
  failed = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("No client coverage records yet")).toBeVisible();
  await expect(page.getByText("No parent or billing status is inferred.")).toBeVisible();
});

test("does not allow the original recorder to confirm their own not-required status", async ({ page }) => {
  await mockApp(page, ["RATEBOOK_READ", "RATEBOOK_WRITE", "CLIENT_COVERAGE_CONFIRM"], "user-author");
  await page.goto(`${app}/commercial-billing?view=clients`);
  await page.getByRole("button", { name: /Matter Labs/ }).click();
  const clientDetail = page.getByRole("region", { name: "Coverage detail for Matter Labs" });
  await expect(clientDetail.getByText(/The person who recorded it cannot confirm it/)).toBeVisible();
  await expect(clientDetail.getByRole("button", { name: "Confirm not required" })).toBeDisabled();
});

test("keeps all record-entry actions behind RATEBOOK_WRITE", async ({ page }) => {
  await mockApp(page, ["RATEBOOK_READ"]);
  await page.goto(`${app}/commercial-billing?view=clients`);
  await expect(page.getByRole("heading", { name: "Clients & coverage" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add hierarchy" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add identifier" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Record coverage" })).toHaveCount(0);
});

test("submits hierarchy and external identifier records using their declared fields", async ({ page }) => {
  const submitted: Record<string, Record<string, unknown>> = {};
  await mockApp(page, ["RATEBOOK_READ", "RATEBOOK_WRITE"]);
  await page.route(`**${coveragePath}/client-001/hierarchy`, async (route) => {
    submitted.hierarchy = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({ status: 201, contentType: "application/json", json: detail("client-001") });
  });
  await page.route(`**${coveragePath}/client-001/external-identifiers`, async (route) => {
    submitted.identifier = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({ status: 201, contentType: "application/json", json: detail("client-001") });
  });
  await page.goto(`${app}/commercial-billing?view=clients`);
  await expect(page.getByRole("heading", { name: "Northstar Legal Services" })).toBeVisible();

  await page.getByRole("button", { name: "Add hierarchy" }).click();
  await page.getByLabel("Parent client profile ID").fill("parent-001");
  await page.getByLabel("Change reason").fill("Verified parent relationship.");
  await page.getByLabel("Source reference · optional").fill("corporate-schedule-1");
  await page.getByRole("button", { name: "Save record" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Add client hierarchy saved." })).toBeVisible();

  await page.getByRole("button", { name: "Add identifier" }).click();
  await page.getByRole("button", { name: "System namespace" }).click();
  await page.getByRole("option", { name: "E-billing", exact: true }).click();
  await page.getByLabel("Source system").fill("Aderant");
  await page.getByRole("button", { name: "Identifier type" }).click();
  await page.getByRole("option", { name: "Billing entity ID", exact: true }).click();
  await page.getByLabel("Identifier value").fill("ACME-447");
  await page.getByLabel("Source reference · required").fill("client-master-export-12");
  await page.getByRole("button", { name: "Save record" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Add external identifier saved." })).toBeVisible();

  expect(submitted.hierarchy).toMatchObject({ parentClientProfileUid: "parent-001", changeReason: "Verified parent relationship.", sourceReference: "corporate-schedule-1" });
  expect(submitted.hierarchy.effectiveFrom).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(submitted.hierarchy.effectiveTo).toBeNull();
  expect(submitted.identifier).toMatchObject({ systemNamespace: "EBILLING", sourceSystem: "Aderant", identifierType: "ENTITY", identifierValue: "ACME-447", sourceReference: "client-master-export-12" });
  expect(submitted.identifier.effectiveFrom).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(submitted.identifier.effectiveTo).toBeNull();
});

test("submits a verified billing coverage record through the supplied API contract", async ({ page }) => {
  let submitted: Record<string, unknown> | undefined;
  await mockApp(page, ["RATEBOOK_READ", "RATEBOOK_WRITE"]);
  await page.route(`**${coveragePath}/client-001/billing-coverage`, async (route) => {
    if (route.request().method() === "POST") submitted = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({ status: 201, contentType: "application/json", json: detail("client-001") });
  });
  await page.goto(`${app}/commercial-billing?view=clients`);
  await expect(page.getByRole("heading", { name: "Northstar Legal Services" })).toBeVisible();
  await page.getByRole("button", { name: "Record coverage" }).click();
  await page.getByLabel("Billing platform").fill("Aderant Expert");
  await page.getByRole("button", { name: "Coverage status" }).click();
  await page.getByRole("option", { name: "Not covered · verified gap", exact: true }).click();
  await page.getByLabel("Change reason").fill("Verified with the firm's billing administrator.");
  await page.getByRole("button", { name: "Save record" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Record billing coverage saved." })).toBeVisible();
  expect(submitted).toMatchObject({ platform: "Aderant Expert", status: "NOT_COVERED", changeReason: "Verified with the firm's billing administrator." });
  expect(submitted?.effectiveFrom).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(submitted?.effectiveTo).toBeNull();
});

test("sends the explicit default route, requires an e-billing platform, and renders per-date snapshots", async ({ page }, testInfo) => {
  test.setTimeout(60_000);
  await mockApp(page, ["PREFLIGHT_READ", "PREFLIGHT_WRITE", "RATEBOOK_READ"]);
  const submittedBodies = await mockPreflightRoutes(page);
  await page.goto(`${app}/commercial-billing?view=preflight`);
  const draftDialog = page.getByRole("dialog", { name: "Check a draft invoice" });
  await page.getByRole("button", { name: "Check draft invoice" }).click();
  await expect(page.getByRole("button", { name: "Billing route", exact: true })).toHaveText("Unknown · not yet verified");
  await expect(draftDialog.getByLabel("Billing platform", { exact: true })).toHaveCount(0);
  await draftDialog.getByLabel("Client profile").fill("client-003");
  await draftDialog.getByLabel("Invoice reference").fill("INV-UNKNOWN-1");
  await draftDialog.getByLabel("Invoice currency").fill("GBP");
  await draftDialog.getByLabel("Identity source system").fill("Aderant");
  await draftDialog.getByLabel("Client identifier", { exact: true }).fill("ACME-447");
  await draftDialog.getByLabel("Invoice file", { exact: true }).setInputFiles({ name: "invoice.csv", mimeType: "text/csv", buffer: Buffer.from("line_reference,service_date,timekeeper_id,grade,hours,unit_rate,task_code\nL1,2026-11-03,TK-1,ASSOC,1,400,101\n") });
  await draftDialog.getByRole("checkbox", { name: "Identity confirmation" }).check();
  await draftDialog.getByRole("button", { name: "Run invoice check" }).click();
  await page.getByRole("button", { name: /Billing route & coverage evidence/ }).click();
  let evidence = page.getByRole("region", { name: "Billing route and coverage evidence" });
  await expect(evidence).toContainText("Unknown");
  await expect(evidence).toContainText(/3 Nov 2026|2026-11-03/);
  await expect(evidence).toContainText(/5 Nov 2026|2026-11-05/);
  expect(multipartField(submittedBodies[0], "billingRoute")).toBe("UNKNOWN");
  expect(multipartField(submittedBodies[0], "billingPlatform")).toBe("");

  await page.getByRole("dialog", { name: "Invoice check" }).getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Check draft invoice" }).click();
  await draftDialog.getByLabel("Client profile").fill("client-003");
  await draftDialog.getByLabel("Invoice reference").fill("INV-EBILL-2");
  await draftDialog.getByLabel("Invoice currency").fill("GBP");
  await page.getByRole("button", { name: "Billing route", exact: true }).click();
  await page.getByRole("option", { name: "E-billing platform", exact: true }).click();
  const platformInput = draftDialog.getByLabel("Billing platform", { exact: true });
  await expect(platformInput).toHaveAttribute("required", "");
  await platformInput.fill("Aderant Expert");
  await draftDialog.getByLabel("Client identifier", { exact: true }).fill("ACME-447");
  await draftDialog.getByLabel("Invoice file", { exact: true }).setInputFiles({ name: "invoice.csv", mimeType: "text/csv", buffer: Buffer.from("line_reference,service_date,timekeeper_id,grade,hours,unit_rate,task_code\nL2,2026-11-05,TK-2,ASSOC,1,500,101\n") });

  const evidenceDir = testInfo.outputPath("captures");
  await mkdir(evidenceDir, { recursive: true });
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  const uploadForm = draftDialog.locator("form");
  await uploadForm.screenshot({ path: join(evidenceDir, "preflight-route-desktop.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  const widths = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }));
  expect(widths.document).toBeLessThanOrEqual(widths.viewport);
  await uploadForm.screenshot({ path: join(evidenceDir, "preflight-route-mobile.png") });

  await draftDialog.getByRole("checkbox", { name: "Identity confirmation" }).check();
  await draftDialog.getByRole("button", { name: "Run invoice check" }).click();
  await page.getByRole("button", { name: /Billing route & coverage evidence/ }).click();
  evidence = page.getByRole("region", { name: "Billing route and coverage evidence" });
  await expect(evidence).toContainText("E-billing");
  await expect(evidence).toContainText("Aderant Expert");
  await expect(evidence).toContainText("Identifier");
  await expect(evidence).toContainText("Platform pack");
  await expect(evidence).toContainText("Guideline");
  await expect(evidence).toContainText("Coverage needs confirmation for this service period.");
  await evidence.screenshot({ path: join(evidenceDir, "preflight-route-evidence-mobile.png") });
  await page.setViewportSize({ width: 1600, height: 1000 });
  const desktopWidths = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth }));
  expect(desktopWidths.document).toBeLessThanOrEqual(desktopWidths.viewport);
  await evidence.screenshot({ path: join(evidenceDir, "preflight-route-evidence-desktop.png") });
  expect(multipartField(submittedBodies[1], "billingRoute")).toBe("EBILLING");
  expect(multipartField(submittedBodies[1], "billingPlatform")).toBe("Aderant Expert");
});
