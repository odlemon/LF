import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const origin = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3001";
const evidence = join(process.cwd(), "public", "ratebook-preflight-evidence");

test("mock identity UI requires biller attestation and repeats it for a corrected invoice", async ({ page }) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(15_000);
  page.setDefaultNavigationTimeout(25_000);
  const token = Buffer.from(JSON.stringify({ sub: "qa@lysp.local", exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url");
  await page.addInitScript((value) => localStorage.setItem("token", value), `qa.${token}.mock-signature`);
  const submittedMultiparts: string[] = [];
  const reviewIdentity = {
    status: "CONFIRMATION_REQUIRED", confirmedBy: null, confirmedAt: null,
    namespace: "EBILLING", sourceSystem: "Brightflag", clientIdentifier: "00042", entityIdentifier: "ENTITY-9",
    resolvedClientProfileUid: "client-profile-1", resolvedEntityProfileUid: "entity-profile-9",
    dates: [{ serviceDate: "2026-11-10", clientStatus: "MATCHED", entityStatus: "MATCHED",
      resolvedClientProfileUid: "client-profile-1", resolvedEntityProfileUid: "entity-profile-9",
      matterStatus: "MATCHED", matterMappingUid: "matter-map-1", matterClientProfileUid: "client-profile-1",
      resolvedMatterReference: "MAT-1" }],
  };
  const confirmedIdentity = { ...reviewIdentity, status: "CONFIRMED", confirmedBy: "biller-qa@example.test", confirmedAt: "2026-11-27T10:30:00Z" };
  const line = {
    lineNumber: 1, lineReference: "LINE-001", serviceDate: "2026-11-10", timekeeperId: "TK-1042",
    grade: "Senior Associate", hours: 2.5, unitRate: 500, taskCode: "L120", amount: 1250,
    agreement: null, guideline: null, agreedRate: null, rateSource: null, timekeeperApproved: null,
  };
  const reviewDetail = {
    check: {
      uid: "check-identity-1", invoiceUid: "invoice-identity-1", previousCheckUid: null,
      revision: 1, latest: true, clientProfileUid: "client-profile-1", invoiceReference: "INV-IDENTITY-1",
      matterReference: "MAT-1", currency: "GBP", verdict: "REVIEW", receivedAt: "2026-11-27T00:00:00Z",
      lineCount: 1, findingCount: 1, invoiceAmount: 1250,
      exposure: { currency: "GBP", total: 0, byIssue: {} }, outcomeTypes: [], billingRoute: "EBILLING",
      billingPlatform: "Brightflag", coverageSnapshots: [],
    },
    identity: reviewIdentity, lines: [line],
    findings: [{ code: "IDENTITY_CONFIRMATION_REQUIRED", severity: "REVIEW", lineNumber: 1, lineReference: "LINE-001",
      owner: "CLIENT_COVERAGE", message: "Biller confirmation is required for the uploaded invoice identifiers.",
      suggestedAction: "Verify the client and entity identifiers against this invoice, then upload a corrected revision if needed.",
      agreement: null, guideline: null, sourceDocumentReference: null, sourceClause: null, sourceDocumentUid: null,
      sourcePageNumber: null, sourceExcerpt: null, citationStatus: null, expectedRate: null, actualRate: null, exposureAmount: 0 }],
    outcomes: [], coverageSnapshots: [], coverageFindings: [],
  };
  const unconfirmedRevisionDetail = {
    ...reviewDetail,
    check: { ...reviewDetail.check, uid: "check-identity-2", previousCheckUid: "check-identity-1", revision: 2 },
    identity: reviewIdentity,
  };
  const confirmedDetail = {
    ...reviewDetail,
    check: { ...reviewDetail.check, uid: "check-identity-3", previousCheckUid: "check-identity-2", revision: 3, verdict: "READY", findingCount: 0 },
    identity: confirmedIdentity, findings: [],
  };
  const sourceInvoiceCsv = "line_reference,service_date,timekeeper_id,grade,hours,unit_rate,task_code,invoice_reference,matter_reference,currency,client_identifier,entity_identifier\nLINE-001,2026-11-10,TK-1042,Senior Associate,2.5,500,L120,INV-IDENTITY-1,MAT-1,GBP,00042,ENTITY-9\n";
  const legacyInvoiceCsv = "line_reference,service_date,timekeeper_id,grade,hours,unit_rate,task_code\nLINE-001,2026-11-10,TK-1042,Senior Associate,2.5,500,L120\n";

  // All API responses in this test are Playwright mocks; this is UI contract evidence, not a live integration test.
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (!/\/api\/v1\//.test(url.pathname)) return route.continue();
    const method = route.request().method();
    if (url.pathname.endsWith("/auth/me")) return route.fulfill({ json: { uid: "admin", email: "qa@lysp.local", firstName: "QA", lastName: "User", roles: [{ name: "FIRM_ADMIN", permissions: [{ name: "PREFLIGHT_READ" }, { name: "PREFLIGHT_WRITE" }, { name: "CLIENT_READ" }, { name: "RATEBOOK_READ" }] }] } });
    if (url.pathname.endsWith("/clients")) return route.fulfill({ json: [{ uid: "client-profile-1", name: "Example Client" }] });
    if (url.pathname.endsWith("/preflight/checks") && method === "GET") return route.fulfill({ json: { items: [], limit: 25, offset: 0, total: 0 } });
    if (url.pathname.endsWith("/preflight/summary")) return route.fulfill({ json: { invoicesChecked: 0, checksRun: 0, currentHolds: 0, currentReviews: 0, currentPasses: 0, invoicesAccepted: 0, invoicesRejected: 0, invoicesWithPayments: 0 } });
    if (url.pathname.endsWith("/preflight/guidelines")) return route.fulfill({ json: [] });
    if (url.pathname.endsWith("/preflight/identity-preview") && method === "POST") {
      const legacy = (route.request().postData() ?? "").includes("legacy.csv");
      return route.fulfill({ json: {
        documentDigest: (legacy ? "b" : "a").repeat(64), lineCount: 1,
        extracted: legacy
          ? { invoiceReference: null, matterReference: null, currency: null, clientIdentifier: null, entityIdentifier: null }
          : { invoiceReference: "INV-IDENTITY-1", matterReference: "MAT-1", currency: "GBP", clientIdentifier: "00042", entityIdentifier: "ENTITY-9" },
        dates: [{ serviceDate: "2026-11-10", clientStatus: legacy ? "NOT_PROVIDED" : "MATCHED", clientCandidates: legacy ? [] : [{ clientProfileUid: "client-profile-1", clientName: "Example Client" }], entityStatus: legacy ? "NOT_PROVIDED" : "MATCHED", entityCandidates: legacy ? [] : [{ clientProfileUid: "entity-profile-9", clientName: "Example UK" }] }],
      } });
    }
    if (url.pathname.endsWith("/preflight/checks") && method === "POST") {
      submittedMultiparts.push(route.request().postData() ?? "");
      const result = submittedMultiparts.length === 1 ? reviewDetail : submittedMultiparts.length === 2 ? unconfirmedRevisionDetail : confirmedDetail;
      return route.fulfill({ status: 201, json: result });
    }
    if (url.pathname.endsWith("/preflight/checks/check-identity-1")) return route.fulfill({ json: reviewDetail });
    if (url.pathname.endsWith("/preflight/checks/check-identity-2")) return route.fulfill({ json: unconfirmedRevisionDetail });
    if (url.pathname.endsWith("/preflight/checks/check-identity-3")) return route.fulfill({ json: confirmedDetail });
    return route.fulfill({ status: 200, json: [] });
  });

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${origin}/commercial-billing?view=preflight`);
  await page.getByRole("button", { name: "Check draft invoice" }).click();
  await page.getByLabel("Client profile").fill("client-profile-1");
  await page.getByLabel("Invoice reference").fill("INV-IDENTITY-1");
  await page.getByLabel("Invoice currency").fill("GBP");
  await page.getByLabel("Billing route").selectOption("EBILLING");
  await page.getByLabel("Billing platform").fill("Brightflag");
  await expect(page.getByLabel("Identity source system")).toHaveValue("Brightflag");
  await page.getByLabel("Client identifier").fill("00042");
  await page.getByLabel("Entity identifier (optional)").fill("ENTITY-9");
  await expect(page.getByLabel("Identity confirmation")).not.toBeChecked();
  await expect(page.getByLabel("Identity source system")).toHaveAttribute("maxlength", "100");
  await expect(page.getByLabel("Client identifier")).toHaveAttribute("maxlength", "255");
  await expect(page.getByLabel("Entity identifier (optional)")).toHaveAttribute("maxlength", "255");
  await page.getByLabel("Invoice CSV").setInputFiles({ name: "invoice.csv", mimeType: "text/csv", buffer: Buffer.from(sourceInvoiceCsv) });
  await expect(page.getByRole("region", { name: "Invoice identity preview" })).toContainText("Preview only · biller confirmation required");
  await expect(page.getByRole("region", { name: "Invoice identity preview" })).toContainText("Example Client");
  await expect(page.getByLabel("Identity confirmation")).not.toBeChecked();
  await page.evaluate(() => {
    const label = document.createElement("div");
    label.textContent = "MOCK EVIDENCE · PLAYWRIGHT API RESPONSES · NOT A LIVE INTEGRATION";
    label.setAttribute("aria-label", "Mock UI evidence, not a live integration");
    label.style.cssText = "position:fixed;top:8px;right:8px;z-index:99999;padding:8px 12px;border-radius:8px;background:#111;color:#fff;font:600 12px sans-serif;letter-spacing:.04em";
    document.body.appendChild(label);
  });
  await mkdir(evidence, { recursive: true });
  await page.screenshot({ path: join(evidence, "invoice-identity-preview-mock-evidence.png"), fullPage: true, animations: "disabled" });
  await page.getByLabel("Identity confirmation").check();
  await page.getByLabel("Client identifier").fill("00043");
  await expect(page.getByLabel("Identity confirmation")).not.toBeChecked();
  await expect(page.getByRole("region", { name: "Invoice identity preview" })).toHaveCount(0);
  await page.getByLabel("Client identifier").fill("00042");
  await page.getByLabel("Identity confirmation").check();
  await page.getByLabel("Entity identifier (optional)").fill("ENTITY-10");
  await expect(page.getByLabel("Identity confirmation")).not.toBeChecked();
  await page.getByLabel("Entity identifier (optional)").fill("ENTITY-9");
  await page.getByLabel("Identity confirmation").check();
  await page.getByLabel("Client profile").fill("client-profile-2");
  await expect(page.getByLabel("Identity confirmation")).not.toBeChecked();
  await page.getByLabel("Client profile").fill("client-profile-1");
  await page.getByLabel("Invoice CSV").setInputFiles({ name: "legacy.csv", mimeType: "text/csv", buffer: Buffer.from(legacyInvoiceCsv) });
  await expect(page.getByRole("region", { name: "Invoice identity preview" })).toContainText("Not present in CSV");
  await expect(page.getByLabel("Client profile")).toHaveValue("");
  await expect(page.getByLabel("Invoice reference")).toHaveValue("");
  await expect(page.getByLabel("Matter reference")).toHaveValue("");
  await expect(page.getByLabel("Invoice currency")).toHaveValue("");
  await expect(page.getByLabel("Client identifier")).toHaveValue("");
  await expect(page.getByLabel("Entity identifier (optional)")).toHaveValue("");
  await page.getByLabel("Client profile").fill("client-profile-1");
  await page.getByLabel("Invoice reference").fill("INV-IDENTITY-1");
  await page.getByLabel("Matter reference").fill("MAT-1");
  await page.getByLabel("Invoice currency").fill("GBP");
  await page.getByLabel("Client identifier").fill("00042");
  await page.getByLabel("Entity identifier (optional)").fill("ENTITY-9");
  await expect(page.getByLabel("Identity confirmation")).not.toBeChecked();
  await page.getByRole("button", { name: "Run invoice check" }).click();

  const detail = page.getByRole("region", { name: "Invoice check detail" });
  const identityEvidence = detail.getByRole("region", { name: "Invoice identity evidence" });
  await expect(detail.getByRole("heading", { name: "INV-IDENTITY-1 · revision 1" })).toBeVisible();
  await expect(detail.getByText("Review", { exact: true }).first()).toBeVisible();
  await expect(identityEvidence.getByText("Confirmation required", { exact: true })).toBeVisible();
  await expect(identityEvidence.getByText("REVIEW · confirmation required", { exact: true })).toBeVisible();
  await expect(identityEvidence).toContainText("Ratebook target: MAT-1");
  await expect(identityEvidence).not.toContainText("Confirmed by");
  await expect(identityEvidence).not.toContainText("Confirmed at");
  expect(submittedMultiparts[0]).toContain('name="identityConfirmed"\r\n\r\nfalse');
  expect(submittedMultiparts[0]).toContain('name="clientIdentifier"\r\n\r\n00042');
  expect(submittedMultiparts[0]).toContain('name="entityIdentifier"\r\n\r\nENTITY-9');
  await detail.getByText("Invoice lines (1)").click();
  await expect(detail).toContainText("£1,250.00");

  await page.evaluate(() => {
    if (document.querySelector('[aria-label="Mock UI evidence, not a live integration"]')) return;
    const label = document.createElement("div");
    label.textContent = "MOCK EVIDENCE · PLAYWRIGHT API RESPONSES · NOT A LIVE INTEGRATION";
    label.setAttribute("aria-label", "Mock UI evidence, not a live integration");
    label.style.cssText = "position:fixed;top:8px;right:8px;z-index:99999;padding:8px 12px;border-radius:8px;background:#111;color:#fff;font:600 12px sans-serif;letter-spacing:.04em";
    document.body.appendChild(label);
  });
  await mkdir(evidence, { recursive: true });
  await page.screenshot({ path: join(evidence, "invoice-identity-review-required-mock-evidence.png"), fullPage: true, animations: "disabled" });

  await detail.getByRole("button", { name: "Upload corrected revision" }).click();
  await expect(detail.getByLabel("Identity confirmation")).not.toBeChecked();
  await expect(detail.getByLabel("Identity source system")).toHaveValue("Brightflag");
  await expect(detail.getByLabel("Client identifier")).toHaveValue("00042");
  await expect(detail.getByLabel("Entity identifier (optional)")).toHaveValue("ENTITY-9");
  await detail.getByLabel("Invoice CSV").setInputFiles({ name: "corrected-invoice-unconfirmed.csv", mimeType: "text/csv", buffer: Buffer.from(sourceInvoiceCsv) });
  await detail.getByRole("button", { name: "Run revision check" }).click();
  await expect(detail.getByRole("heading", { name: "INV-IDENTITY-1 · revision 2" })).toBeVisible();
  await expect(detail).toContainText("1 lines · £1,250.00");
  await expect(detail.getByText("Review", { exact: true }).first()).toBeVisible();
  await expect(detail.getByRole("region", { name: "Invoice identity evidence" }).getByText("REVIEW · confirmation required", { exact: true })).toBeVisible();
  expect(submittedMultiparts[1]).toContain('name="identityConfirmed"\r\n\r\nfalse');
  expect(submittedMultiparts[1]).toContain('name="identitySourceSystem"\r\n\r\nBrightflag');
  expect(submittedMultiparts[1]).toContain('name="clientIdentifier"\r\n\r\n00042');
  expect(submittedMultiparts[1]).toContain('name="entityIdentifier"\r\n\r\nENTITY-9');

  await detail.getByRole("button", { name: "Upload corrected revision" }).click();
  await expect(detail.getByLabel("Identity confirmation")).not.toBeChecked();
  await expect(detail.getByLabel("Client identifier")).toHaveValue("00042");
  await expect(detail.getByLabel("Entity identifier (optional)")).toHaveValue("ENTITY-9");
  await detail.getByLabel("Invoice CSV").setInputFiles({ name: "corrected-invoice.csv", mimeType: "text/csv", buffer: Buffer.from(sourceInvoiceCsv) });
  await expect(detail.getByRole("region", { name: "Invoice identity preview" })).toBeVisible();
  await detail.getByLabel("Identity confirmation").check();
  await detail.getByRole("button", { name: "Run revision check" }).click();
  await expect(detail.getByRole("heading", { name: "INV-IDENTITY-1 · revision 3" })).toBeVisible();
  await expect(detail).toContainText("1 lines · £1,250.00");
  expect(submittedMultiparts).toHaveLength(3);
  expect(submittedMultiparts[2]).toContain('name="identityConfirmed"\r\n\r\ntrue');
  expect(submittedMultiparts[2]).toContain('name="clientIdentifier"\r\n\r\n00042');
  expect(submittedMultiparts[2]).toContain('name="entityIdentifier"\r\n\r\nENTITY-9');
  await expect(identityEvidence.getByText("Confirmed", { exact: true })).toBeVisible();
  await expect(identityEvidence).toContainText("Confirmed by");
  await expect(identityEvidence).toContainText("biller-qa@example.test");
  await expect(identityEvidence).toContainText("Confirmed at");
  await expect(identityEvidence).toContainText("2026");
});
