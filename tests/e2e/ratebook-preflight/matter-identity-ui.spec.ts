import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const origin = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3001";
const evidence = join(process.cwd(), "public", "ratebook-preflight-evidence");
const coveragePath = "/api/v1/ratebook/client-coverage";

function token(subject: string) {
  const payload = Buffer.from(JSON.stringify({ sub: subject, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url");
  return `qa.${payload}.mock-signature`;
}

async function labelMockEvidence(page: import("@playwright/test").Page) {
  await page.evaluate(() => {
    const label = document.createElement("div");
    label.textContent = "MOCK EVIDENCE · PLAYWRIGHT API RESPONSES · NOT A LIVE INTEGRATION";
    label.setAttribute("aria-label", "Mock UI evidence, not a live integration");
    label.style.cssText = "position:fixed;top:8px;right:8px;z-index:99999;padding:8px 12px;border-radius:8px;background:#111;color:#fff;font:600 12px sans-serif;letter-spacing:.04em";
    document.body.appendChild(label);
  });
}

function multipartField(body: string, name: string) {
  return body.match(new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r\\n]*)`))?.[1] ?? "";
}

const csv = "line_reference,service_date,timekeeper_id,grade,hours,unit_rate,task_code,invoice_reference,matter_reference,matter_identifier,currency,client_identifier,entity_identifier\nLINE-001,2026-11-10,TK-1042,Senior Associate,2.5,500,L120,INV-MATTER-1,RAW-MATTER,0000042,GBP,00042,ENTITY-9\n";

test("previews exact matter matches and keeps corrections unconfirmed", async ({ page }) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(15_000);
  const submittedBodies: string[] = [];
  const identity = {
    status: "CONFIRMATION_REQUIRED", confirmedBy: null, confirmedAt: null,
    namespace: "PMS", sourceSystem: "Clio Manage", clientIdentifier: "00042", entityIdentifier: "ENTITY-9",
    resolvedClientProfileUid: "client-profile-1", resolvedEntityProfileUid: "entity-profile-9",
    dates: [{ serviceDate: "2026-11-10", clientStatus: "MATCHED", entityStatus: "MATCHED",
      resolvedClientProfileUid: "client-profile-1", resolvedEntityProfileUid: "entity-profile-9" }],
  };
  const line = {
    lineNumber: 1, lineReference: "LINE-001", serviceDate: "2026-11-10", timekeeperId: "TK-1042",
    grade: "Senior Associate", hours: 2.5, unitRate: 500, taskCode: "L120", amount: 1250,
    agreement: null, guideline: null, agreedRate: null, rateSource: null, timekeeperApproved: null,
  };
  const makeDetail = (revision: number) => ({
    check: {
      uid: `matter-check-${revision}`, invoiceUid: "matter-invoice-1", previousCheckUid: revision > 1 ? `matter-check-${revision - 1}` : null,
      revision, latest: true, clientProfileUid: "client-profile-1", invoiceReference: "INV-MATTER-1",
      matterReference: "MAT-2026-042", currency: "GBP", verdict: "REVIEW", receivedAt: "2026-11-27T09:00:00Z",
      lineCount: 1, findingCount: 1, invoiceAmount: 1250,
      exposure: { currency: "GBP", total: 0, byIssue: {} }, outcomeTypes: [], billingRoute: "MANUAL",
      billingPlatform: null, coverageSnapshots: [],
    },
    identity, lines: [line],
    findings: [{ code: "IDENTITY_CONFIRMATION_REQUIRED", severity: "REVIEW", lineNumber: 1, lineReference: "LINE-001",
      owner: "CLIENT_COVERAGE", message: "Biller confirmation is required for the uploaded invoice identifiers.",
      suggestedAction: "Verify the matter mapping and confirm the invoice identity.", agreement: null, guideline: null,
      sourceDocumentReference: null, sourceClause: null, sourceDocumentUid: null, sourcePageNumber: null,
      sourceExcerpt: null, citationStatus: null, expectedRate: null, actualRate: null, exposureAmount: 0 }],
    outcomes: [], coverageSnapshots: [], coverageFindings: [],
  });
  const details = [makeDetail(1), makeDetail(2)];
  await page.addInitScript((value) => localStorage.setItem("token", value), token("matter-ui@lysp.local"));
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (!/\/api\/v1\//.test(url.pathname)) return route.continue();
    const method = route.request().method();
    if (url.pathname.endsWith("/auth/me")) return route.fulfill({ json: { uid: "qa-admin", email: "matter-ui@lysp.local", firstName: "QA", lastName: "User", roles: [{ name: "FIRM_ADMIN", permissions: [{ name: "PREFLIGHT_READ" }, { name: "PREFLIGHT_WRITE" }, { name: "CLIENT_READ" }, { name: "RATEBOOK_READ" }] }] } });
    if (url.pathname.endsWith("/clients")) return route.fulfill({ json: [{ uid: "client-profile-1", name: "Example Client" }] });
    if (url.pathname.endsWith("/preflight/checks") && method === "GET") return route.fulfill({ json: { items: [], limit: 25, offset: 0, total: 0 } });
    if (url.pathname.endsWith("/preflight/summary")) return route.fulfill({ json: { invoicesChecked: 0, checksRun: 0, currentHolds: 0, currentReviews: 0, currentPasses: 0, invoicesAccepted: 0, invoicesRejected: 0, invoicesWithPayments: 0 } });
    if (url.pathname.endsWith("/preflight/guidelines")) return route.fulfill({ json: [] });
    if (url.pathname.endsWith("/preflight/identity-preview") && method === "POST") {
      const body = route.request().postData() ?? "";
      const missing = body.includes("missing.csv");
      const mismatch = body.includes("mismatch.csv");
      const unmapped = body.includes("unmapped.csv");
      const matterIdentifier = missing ? null : unmapped ? "0000999" : "0000042";
      const matterStatus = missing ? "NOT_PROVIDED" : mismatch ? "CLIENT_MISMATCH" : unmapped ? "NOT_MAPPED" : "MATCHED";
      const matterCandidates = matterStatus === "MATCHED" ? [{ mappingUid: "mapping-42", clientProfileUid: "client-profile-1", clientName: "Example Client", matterReference: "MAT-2026-042", effectiveFrom: "2026-01-01", effectiveTo: null }]
        : mismatch ? [{ mappingUid: "mapping-other", clientProfileUid: "client-profile-2", clientName: "Other Client", matterReference: "MAT-OTHER-9", effectiveFrom: "2026-01-01", effectiveTo: null }]
          : [];
      return route.fulfill({ json: {
        documentDigest: "a".repeat(64), lineCount: 1,
        extracted: { invoiceReference: "INV-MATTER-1", matterReference: "RAW-MATTER", matterIdentifier, currency: "GBP", clientIdentifier: "00042", entityIdentifier: "ENTITY-9" },
        dates: [{ serviceDate: "2026-11-10", clientStatus: "MATCHED", clientCandidates: [{ clientProfileUid: "client-profile-1", clientName: "Example Client" }], entityStatus: "MATCHED", entityCandidates: [{ clientProfileUid: "entity-profile-9", clientName: "Example UK" }], matterStatus, matterCandidates }],
      } });
    }
    if (url.pathname.endsWith("/preflight/checks") && method === "POST") {
      submittedBodies.push(route.request().postData() ?? "");
      return route.fulfill({ status: 201, json: details[Math.min(submittedBodies.length - 1, 1)] });
    }
    if (url.pathname.endsWith("/preflight/checks/matter-check-1")) return route.fulfill({ json: details[0] });
    if (url.pathname.endsWith("/preflight/checks/matter-check-2")) return route.fulfill({ json: details[1] });
    return route.fulfill({ status: 200, json: [] });
  });

  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.goto(`${origin}/commercial-billing?view=preflight`);
  await page.getByRole("button", { name: "Check draft invoice" }).click();
  await page.getByLabel("Identity source system").fill("Clio Manage");

  for (const [filename, status] of [["missing.csv", "Not provided"], ["unmapped.csv", "Not mapped"], ["mismatch.csv", "Client mismatch"]]) {
    await page.getByLabel("Invoice CSV").setInputFiles({ name: filename, mimeType: "text/csv", buffer: Buffer.from(csv) });
    await expect(page.getByRole("region", { name: "Invoice identity preview" })).toContainText(status);
  }

  await page.getByLabel("Invoice CSV").setInputFiles({ name: "mapped.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  const preview = page.getByRole("region", { name: "Invoice identity preview" });
  await expect(preview).toContainText("Matched");
  await expect(preview).toContainText("configured target only");
  await expect(preview).toContainText("0000042");
  await expect(preview).toContainText("MAT-2026-042");
  await expect(page.getByLabel("Matter ID · exact value from CSV")).toHaveValue("0000042");
  await expect(page.getByLabel("Matter reference")).toHaveValue("MAT-2026-042");
  await expect(page.getByLabel("Identity confirmation")).not.toBeChecked();
  await labelMockEvidence(page);
  await mkdir(evidence, { recursive: true });
  await page.screenshot({ path: join(evidence, "matter-identity-mapped-preview-mock-2026-11-27.png"), fullPage: true, animations: "disabled" });

  await page.getByRole("button", { name: "Run invoice check" }).click();
  const detail = page.getByRole("region", { name: "Invoice check detail" });
  await expect(detail.getByRole("heading", { name: "INV-MATTER-1 · revision 1" })).toBeVisible();
  expect(multipartField(submittedBodies[0], "matterIdentifier")).toBe("0000042");
  expect(multipartField(submittedBodies[0], "matterReference")).toBe("MAT-2026-042");
  expect(multipartField(submittedBodies[0], "identityConfirmed")).toBe("false");

  await detail.getByRole("button", { name: "Upload corrected revision" }).click();
  await expect(detail.getByLabel("Identity confirmation")).not.toBeChecked();
  await detail.getByLabel("Invoice CSV").setInputFiles({ name: "corrected-mapped.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(detail.getByLabel("Matter ID · exact value from CSV")).toHaveValue("0000042");
  await expect(detail.getByLabel("Identity confirmation")).not.toBeChecked();
  await detail.getByRole("button", { name: "Run revision check" }).click();
  await expect(detail.getByRole("heading", { name: "INV-MATTER-1 · revision 2" })).toBeVisible();
  expect(multipartField(submittedBodies[1], "matterIdentifier")).toBe("0000042");
  expect(multipartField(submittedBodies[1], "identityConfirmed")).toBe("false");
});

test("manages exact matter ID aliases and retains superseded history", async ({ page }) => {
  test.setTimeout(90_000);
  let submitted: Record<string, unknown> | undefined;
  let mappings: Array<{ uid: string; clientProfileUid: string; clientName: string; matterReference: string; systemNamespace: string; sourceSystem: string; identifierValue: string; effectiveFrom: string; effectiveTo: string | null; sourceReference: string; recordedBy: string; recordedAt: string; supersededBy: string | null; supersededAt: string | null; correctionReason: string | null }> = [
    { uid: "matter-map-old", clientProfileUid: "client-001", clientName: "Northstar Legal Services", matterReference: "MAT-OLD", systemNamespace: "PMS", sourceSystem: "Clio Manage", identifierValue: "0000042", effectiveFrom: "2025-01-01", effectiveTo: "2025-12-31", sourceReference: "legacy-export-4", recordedBy: "user-old", recordedAt: "2025-01-02T10:00:00Z", supersededBy: "matter-map-current", supersededAt: "2026-01-01T10:00:00Z", correctionReason: "Prior matter reference replaced" },
    { uid: "matter-map-current", clientProfileUid: "client-001", clientName: "Northstar Legal Services", matterReference: "MAT-2026-042", systemNamespace: "PMS", sourceSystem: "Clio Manage", identifierValue: "0000042", effectiveFrom: "2026-01-01", effectiveTo: null, sourceReference: "matter-schedule-7", recordedBy: "user-admin", recordedAt: "2026-01-02T10:00:00Z", supersededBy: null, supersededAt: null, correctionReason: null },
  ];
  const detail = {
    clientProfileUid: "client-001", clientName: "Northstar Legal Services", asOf: "2026-11-27",
    guidelineCoverageStatus: "PUBLISHED", hierarchyCoverageStatus: "RESOLVED",
    hierarchyAtDate: null, hierarchyHistory: [], externalIdentifiers: [], matterIdentifiers: mappings,
    billingCoverageAtDate: [], billingCoverageHistory: [],
  };
  await page.addInitScript((value) => localStorage.setItem("token", value), token("coverage-admin@lysp.local"));
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (!/\/api\/v1\//.test(url.pathname)) return route.continue();
    if (url.pathname.endsWith("/auth/me")) return route.fulfill({ json: { uid: "user-admin", email: "coverage-admin@lysp.local", firstName: "QA", lastName: "Admin", roles: [{ name: "FIRM_ADMIN", permissions: [{ name: "CLIENT_READ" }, { name: "RATEBOOK_READ" }, { name: "RATEBOOK_WRITE" }] }] } });
    if (url.pathname.endsWith("/clients")) return route.fulfill({ json: [{ uid: "client-001", name: "Northstar Legal Services" }] });
    if (url.pathname === coveragePath && route.request().method() === "GET") return route.fulfill({ json: { items: [{ clientProfileUid: "client-001", clientName: "Northstar Legal Services", parentClientProfileUid: null, parentClientName: null, pmsMappingCount: 1, ebillingMappingCount: 0, billingCoverageSummary: "COVERED", guidelineCoverageStatus: "PUBLISHED" }], page: 0, size: 50, totalElements: 1, hasNext: false } });
    if (url.pathname === `${coveragePath}/client-001/matter-identifiers` && route.request().method() === "GET") return route.fulfill({ json: mappings });
    if (url.pathname === `${coveragePath}/client-001/matter-identifiers` && route.request().method() === "POST") {
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      submitted = payload;
      const newUid = `matter-map-${mappings.length + 1}`;
      if (typeof payload.supersedesUid === "string") {
        mappings = mappings.map((mapping) => mapping.uid === payload.supersedesUid
          ? { ...mapping, supersededBy: newUid, supersededAt: "2026-11-27T10:00:00Z", correctionReason: String(payload.correctionReason) }
          : mapping);
      }
      mappings = [...mappings, { uid: newUid, clientProfileUid: "client-001", clientName: "Northstar Legal Services", ...payload, recordedBy: "user-admin", recordedAt: "2026-11-27T10:00:00Z", supersededBy: null, supersededAt: null, correctionReason: null } as typeof mappings[number]];
      return route.fulfill({ status: 201, json: { ...detail, matterIdentifiers: mappings } });
    }
    if (url.pathname === `${coveragePath}/client-001`) return route.fulfill({ json: detail });
    return route.fulfill({ status: 200, json: [] });
  });

  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.goto(`${origin}/commercial-billing?view=clients`);
  await expect(page.getByRole("heading", { name: "Northstar Legal Services" })).toBeVisible();
  const mappingsRegion = page.getByRole("region", { name: "Matter identifier mappings" });
  await expect(mappingsRegion).toContainText("Superseded · history");
  await expect(mappingsRegion).toContainText("MAT-OLD");
  await expect(mappingsRegion).toContainText("MAT-2026-042");
  await expect(mappingsRegion).toContainText("active agreement validity is checked separately");
  await page.getByRole("button", { name: "Add matter ID mapping" }).click();
  await page.getByLabel("System namespace").selectOption("EBILLING");
  await page.getByLabel("Source system").fill("Brightflag");
  await page.getByLabel("Exact source matter ID").fill("0000000781");
  await page.getByLabel("Configured canonical Ratebook reference").fill("MAT-2026-0781");
  await page.getByLabel("Effective from · inclusive").fill("2026-02-01");
  await page.getByLabel("Effective to · inclusive · optional").fill("2026-12-31");
  await page.getByLabel("Source reference · required").fill("brightflag-matter-export-22");
  await labelMockEvidence(page);
  await mkdir(evidence, { recursive: true });
  await page.screenshot({ path: join(evidence, "matter-identifier-management-mock-2026-11-27.png"), fullPage: true, animations: "disabled" });
  await page.getByRole("button", { name: "Save matter mapping" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Matter ID mapping saved." })).toBeVisible();
  await expect(mappingsRegion).toContainText("MAT-2026-0781");
  expect(submitted).toMatchObject({ systemNamespace: "EBILLING", sourceSystem: "Brightflag", identifierValue: "0000000781", matterReference: "MAT-2026-0781", effectiveFrom: "2026-02-01", effectiveTo: "2026-12-31", sourceReference: "brightflag-matter-export-22", supersedesUid: null });

  await page.getByRole("button", { name: "Add matter ID mapping" }).click();
  await page.getByLabel("Correct an active mapping · optional").selectOption("matter-map-current");
  await expect(page.getByLabel("Exact source matter ID")).toHaveValue("0000042");
  await page.getByLabel("Configured canonical Ratebook reference").fill("MAT-2026-042-CORRECTED");
  await page.getByLabel("Correction reason · required").fill("The signed matter schedule confirms this reference.");
  await page.getByRole("button", { name: "Save correction" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Matter mapping corrected." })).toBeVisible();
  await expect(mappingsRegion).toContainText("The signed matter schedule confirms this reference.");
  expect(submitted).toMatchObject({ supersedesUid: "matter-map-current", correctionReason: "The signed matter schedule confirms this reference.", identifierValue: "0000042", matterReference: "MAT-2026-042-CORRECTED" });
});
