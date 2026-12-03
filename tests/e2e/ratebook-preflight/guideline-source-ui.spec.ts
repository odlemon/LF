import { expect, test, type Locator, type Page } from "@playwright/test";

/** The app uses its own dropdown (a button that opens a listbox), not a native select. */
async function choose(page: Page, trigger: Locator, option: RegExp | string) {
  await trigger.click();
  await page.getByText(option).last().click();
}

function pdfFixture(pages: string[]) {
  const objects: string[] = [];
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = "<< /Type /Pages /Kids [" + pages.map((_, index) => (4 + index * 2) + " 0 R").join(" ") + "] /Count " + pages.length + " >>";
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  pages.forEach((page, index) => {
    const pageObject = 4 + index * 2;
    const streamObject = pageObject + 1;
    const safeText = page.replace(/[\\()]/g, (character) => "\\" + character);
    const stream = "BT /F1 12 Tf 48 700 Td (" + safeText + ") Tj ET";
    objects[pageObject] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents " + streamObject + " 0 R >>";
    objects[streamObject] = "<< /Length " + Buffer.byteLength(stream, "ascii") + " >>\nstream\n" + stream + "\nendstream";
  });
  let body = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (let index = 1; index < objects.length; index++) {
    offsets[index] = Buffer.byteLength(body, "ascii");
    body += index + " 0 obj\n" + objects[index] + "\nendobj\n";
  }
  const xrefOffset = Buffer.byteLength(body, "ascii");
  body += "xref\n0 " + objects.length + "\n0000000000 65535 f \n";
  for (let index = 1; index < objects.length; index++) {
    body += offsets[index].toString().padStart(10, "0") + " 00000 n \n";
  }
  body += "trailer\n<< /Size " + objects.length + " /Root 1 0 R >>\nstartxref\n" + xrefOffset + "\n%%EOF\n";
  return Buffer.from(body, "ascii");
}

test("authors can cite a reviewed guideline PDF page @guideline-source-ui", async ({ page, context }, testInfo) => {
  test.setTimeout(45_000);
  const app = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3001";
  const appOrigin = new URL(app).origin;
  const tokenPayload = Buffer.from(JSON.stringify({ sub: "qa-ui@lysp.local", exp: Math.floor(Date.now() / 1000) + 3600 }))
    .toString("base64url");
  const token = `qa.${tokenPayload}.mock-signature`;
  const sourceDocument = {
    uid: "qa-guideline-source-document",
    clientProfileUid: "client-qa-001",
    originalFileName: "outside-counsel-guidelines.pdf",
    contentType: "application/pdf",
    sizeBytes: 64,
    sha256: "a".repeat(64),
    pageCount: 4,
    uploadedBy: "qa-user-001",
    uploadedAt: "2026-11-26T01:00:00Z",
  };
  const sourceExcerpt = "The client requires a matter reference on every invoice.";
  const sourcePdf = pdfFixture(["Outside counsel guidelines", sourceExcerpt, "Rates and staffing", "Expenses"]);
  let uploaded = false;
  let submittedRule: Record<string, unknown> | undefined;

  await page.addInitScript((savedToken) => localStorage.setItem("token", savedToken), token);
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (/\/v1\//.test(url.pathname)) {
      const method = route.request().method();
      if (url.pathname.endsWith("/auth/me")) {
        await route.fulfill({ status: 200, contentType: "application/json", json: {
          uid: "qa-user-001", email: "qa-ui@lysp.local", firstName: "QA", lastName: "Reviewer",
          roles: [{ name: "FIRM_ADMIN", permissions: [{ name: "PREFLIGHT_READ" }, { name: "PREFLIGHT_WRITE" }, { name: "PREFLIGHT_PUBLISH" }] }],
        } });
      } else if (url.pathname.endsWith("/guideline-documents") && method === "GET") {
        await route.fulfill({ status: 200, contentType: "application/json", json: uploaded ? [sourceDocument] : [] });
      } else if (url.pathname.endsWith("/guideline-documents") && method === "POST") {
        uploaded = true;
        await route.fulfill({ status: 201, contentType: "application/json", json: sourceDocument });
      } else if (url.pathname.includes("/guideline-documents/qa-guideline-source-document/pages/2/preview")) {
        await route.fulfill({ status: 200, contentType: "image/svg+xml", body: `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="920"><rect width="100%" height="100%" fill="white"/><text x="48" y="80" font-size="22">PDF viewer page 2</text><text x="48" y="150" font-size="16">${sourceExcerpt}</text></svg>` });
      } else if (url.pathname.includes("/guideline-documents/qa-guideline-source-document/download")) {
        await route.fulfill({ status: 200, contentType: "application/pdf", body: sourcePdf });
      } else if (url.pathname.endsWith("/preflight/guidelines") && method === "GET") {
        await route.fulfill({ status: 200, contentType: "application/json", json: [] });
      } else if (url.pathname.endsWith("/preflight/guidelines") && method === "POST") {
        const body = route.request().postDataJSON() as { rules?: Record<string, unknown>[] };
        submittedRule = body.rules?.[0];
        await route.fulfill({ status: 201, contentType: "application/json", json: {
          uid: "qa-guideline-001", clientProfileUid: "client-qa-001", version: 1,
          effectiveFrom: "2026-11-26", effectiveTo: null, rules: [], status: "DRAFT",
          createdBy: "qa-user-001", createdAt: "2026-11-26T01:00:00Z",
          publishedBy: null, publishedAt: null,
        } });
      } else if (url.pathname.endsWith("/preflight/summary")) {
        await route.fulfill({ status: 200, contentType: "application/json", json: {
          invoicesChecked: 0, checksRun: 0, currentHolds: 0, currentReviews: 0,
          currentReady: 0, invoicesAccepted: 0, invoicesRejected: 0, invoicesWithPayments: 0,
        } });
      } else if (url.pathname.endsWith("/preflight/checks")) {
        await route.fulfill({ status: 200, contentType: "application/json", json: { items: [], limit: 25, offset: 0, total: 0 } });
      } else if (url.pathname.includes("/clients")) {
        await route.fulfill({ status: 200, contentType: "application/json", json: [] });
      } else {
        await route.fulfill({ status: 200, contentType: "application/json", json: [] });
      }
      return;
    }
    if (url.origin === appOrigin) {
      await route.continue();
      return;
    }
    await route.abort();
  });

  await page.goto(`${app}/commercial-billing?view=preflight`);
  await expect(page.getByRole("heading", { name: "Client guidelines", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Draft guideline", exact: true }).click();
  await page.getByRole("dialog", { name: "New client guideline" }).getByPlaceholder("Enter the client profile ID").fill("client-qa-001");
  await page.getByLabel("Upload a guideline PDF", { exact: true }).setInputFiles({
    name: sourceDocument.originalFileName,
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.7\nQA fixture"),
  });
  await expect(page.getByText("outside-counsel-guidelines.pdf PDF validated · 4 pages", { exact: true })).toBeVisible();
  await expect(page.getByText("4 pages · 1 KB")).toBeVisible();
  await choose(page, page.getByRole("button", { name: /^Rule kind/i }), /manual/i);
  await expect(page.getByRole("note")).toContainText("Manual rule · always REVIEW");
  await expect(page.getByRole("note")).toContainText("cannot become PASS here");
  await page.getByRole("dialog", { name: "New client guideline" })
    .screenshot({ path: testInfo.outputPath("guideline-manual-rule-review.png"), animations: "disabled" });
  await choose(page, page.getByRole("button", { name: /^Source document$/i }), /outside-counsel-guidelines/i);
  await page.getByLabel("Source page (1-based PDF viewer page)", { exact: true }).fill("2");
  await page.getByLabel("Source clause", { exact: true }).fill("§ 4.2");
  await page.getByLabel("Verbatim source excerpt", { exact: true }).fill(sourceExcerpt);
  await expect(page.getByText(/Citations are checked against text extracted/)).toBeVisible();
  await page.getByRole("button", { name: "Review cited PDF page", exact: true }).click();
  const sourcePage = page.getByRole("img", { name: "PDF viewer page 2 from outside-counsel-guidelines.pdf", exact: true });
  await expect(sourcePage).toBeVisible();
  await expect(sourcePage).toHaveJSProperty("naturalWidth", 720);
  await page.getByRole("dialog", { name: "New client guideline" })
    .screenshot({ path: testInfo.outputPath("guideline-source-citation.png"), animations: "disabled" });
  await page.getByLabel("Effective from", { exact: true }).fill("2026-11-26");
  await page.getByRole("button", { name: "Save guideline draft", exact: true }).click();
  await expect.poll(() => submittedRule).toMatchObject({
    kind: "MANUAL_REVIEW_REQUIRED",
    sourceDocumentUid: sourceDocument.uid,
    sourcePageNumber: 2,
    sourceExcerpt,
    sourceClause: "§ 4.2",
  });
});

test("a different publisher reviews the cited page before publishing @guideline-source-ui", async ({ page, context }, testInfo) => {
  test.setTimeout(45_000);
  const app = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3001";
  const appOrigin = new URL(app).origin;
  const tokenPayload = Buffer.from(JSON.stringify({ sub: "publisher@lysp.local", exp: Math.floor(Date.now() / 1000) + 3600 }))
    .toString("base64url");
  const token = `qa.${tokenPayload}.mock-signature`;
  const sourceDocumentUid = "qa-guideline-source-document";
  const sourceFileName = "outside-counsel-guidelines.pdf";
  const sourceExcerpt = "The client requires a matter reference on every invoice.";
  let published = false;
  const guideline = () => ({
    uid: "qa-guideline-001", clientProfileUid: "client-qa-001", version: 1,
    effectiveFrom: "2026-11-26", effectiveTo: null, status: published ? "PUBLISHED" : "DRAFT",
    createdBy: "qa-author-001", createdAt: "2026-11-26T01:00:00Z",
    publishedBy: published ? "qa-publisher-002" : null, publishedAt: published ? "2026-11-26T02:00:00Z" : null,
    rules: [{
      uid: "qa-rule-001", kind: "REQUIRED_MATTER_REFERENCE", taskCode: null, currency: null, rateCap: null,
      sourceDocumentUid, sourceDocumentReference: sourceFileName, sourcePageNumber: 2,
      sourceClause: "§ 4.2", sourceExcerpt, citationStatus: "QUOTE_FOUND_IN_PDF_TEXT",
    }],
  });

  await page.addInitScript((savedToken) => localStorage.setItem("token", savedToken), token);
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (/\/v1\//.test(url.pathname)) {
      const method = route.request().method();
      if (url.pathname.endsWith("/auth/me")) {
        await route.fulfill({ status: 200, contentType: "application/json", json: {
          uid: "qa-publisher-002", email: "publisher@lysp.local", firstName: "QA", lastName: "Publisher",
          roles: [{ name: "FIRM_ADMIN", permissions: [{ name: "PREFLIGHT_READ" }, { name: "PREFLIGHT_WRITE" }, { name: "PREFLIGHT_PUBLISH" }] }],
        } });
      } else if (url.pathname.endsWith(`/guideline-documents/${sourceDocumentUid}/pages/2/preview`)) {
        await route.fulfill({ status: 200, contentType: "image/svg+xml", body: `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="920"><rect width="100%" height="100%" fill="white"/><text x="48" y="80" font-size="22">PDF viewer page 2</text><text x="48" y="150" font-size="16">${sourceExcerpt}</text></svg>` });
      } else if (url.pathname.endsWith("/preflight/guidelines/qa-guideline-001/publish") && method === "POST") {
        published = true;
        await route.fulfill({ status: 200, contentType: "application/json", json: guideline() });
      } else if (url.pathname.endsWith("/preflight/guidelines/qa-guideline-001/diff") && method === "GET") {
        await route.fulfill({ status: 200, contentType: "application/json", json: {
          subject: "guideline", clientProfileUid: "client-qa-001", fromVersion: null, toVersion: 1,
          added: [], removed: [], changed: [], unchanged: 0,
        } });
      } else if (url.pathname.endsWith("/preflight/guidelines") && method === "GET") {
        await route.fulfill({ status: 200, contentType: "application/json", json: [guideline()] });
      } else if (url.pathname.endsWith("/preflight/summary")) {
        await route.fulfill({ status: 200, contentType: "application/json", json: {
          invoicesChecked: 0, checksRun: 0, currentHolds: 0, currentReviews: 0,
          currentReady: 0, invoicesAccepted: 0, invoicesRejected: 0, invoicesWithPayments: 0,
        } });
      } else if (url.pathname.endsWith("/preflight/checks")) {
        await route.fulfill({ status: 200, contentType: "application/json", json: { items: [], limit: 25, offset: 0, total: 0 } });
      } else if (url.pathname.includes("/clients")) {
        await route.fulfill({ status: 200, contentType: "application/json", json: [] });
      } else {
        await route.fulfill({ status: 200, contentType: "application/json", json: [] });
      }
      return;
    }
    if (url.origin === appOrigin) {
      await route.continue();
      return;
    }
    await route.abort();
  });

  await page.goto(`${app}/commercial-billing?view=preflight`);
  await expect(page.getByRole("heading", { name: "Client guidelines", exact: true })).toBeVisible();
  await page.locator("details").filter({ hasText: "Rules and sources" }).first().evaluate((el) => { (el as HTMLDetailsElement).open = true; });
  await expect(page.getByText("Quote found in PDF text", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Review cited PDF page", exact: true }).click();
  const sourcePage = page.getByRole("img", { name: "PDF viewer page 2 from outside-counsel-guidelines.pdf", exact: true });
  await expect(sourcePage).toBeVisible();
  await expect(sourcePage).toHaveJSProperty("naturalWidth", 720);
  const guidelinePanel = page.locator("section").filter({ has: page.getByRole("heading", { name: "Client guidelines", exact: true }) }).first();
  await guidelinePanel.screenshot({ path: testInfo.outputPath("independent-publisher-source-review.png"), animations: "disabled" });
  await page.getByRole("button", { name: "Publish guideline", exact: true }).click();
  await expect.poll(() => published).toBe(true);
  await expect(page.getByText("Published", { exact: true })).toBeVisible();
});

test("invoice findings show citation provenance and download the cited PDF @guideline-source-ui", async ({ page, context }, testInfo) => {
  test.setTimeout(45_000);
  const app = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3001";
  const appOrigin = new URL(app).origin;
  const tokenPayload = Buffer.from(JSON.stringify({ sub: "qa-ui@lysp.local", exp: Math.floor(Date.now() / 1000) + 3600 }))
    .toString("base64url");
  const token = `qa.${tokenPayload}.mock-signature`;
  const sourceDocument = {
    uid: "qa-guideline-source-document",
    clientProfileUid: "client-qa-001",
    originalFileName: "outside-counsel-guidelines.pdf",
    contentType: "application/pdf",
    sizeBytes: 64,
    sha256: "a".repeat(64),
    pageCount: 4,
    uploadedBy: "qa-user-001",
    uploadedAt: "2026-11-26T01:00:00Z",
  };
  const sourceExcerpt = "The client requires a matter reference on every invoice.";
  const sourcePdf = pdfFixture(["Outside counsel guidelines", sourceExcerpt, "Rates and staffing", "Expenses"]);
  const check = {
    uid: "qa-check-001", invoiceUid: "qa-invoice-001", previousCheckUid: null, revision: 1, latest: true,
    clientProfileUid: sourceDocument.clientProfileUid, invoiceReference: "INV-QA-002", matterReference: null,
    currency: "GBP", verdict: "HOLD", receivedAt: "2026-11-26T01:00:00Z", lineCount: 1, findingCount: 1,
    invoiceAmount: 120, exposure: { currency: "GBP", total: 120, byIssue: { MATTER_REFERENCE_REQUIRED: 120 } },
    outcomeTypes: [],
  };
  const revisionTwo = {
    ...check, uid: "qa-check-002", previousCheckUid: check.uid, revision: 2, latest: true,
    receivedAt: "2026-11-26T03:00:00Z",
  };
  const finding = {
    code: "MATTER_REFERENCE_REQUIRED", severity: "HOLD", lineNumber: 1, lineReference: "L1",
    owner: "GUIDELINES", message: "A matter reference is required.", suggestedAction: "Add the matter reference.",
    agreement: null, guideline: { uid: "qa-guideline-001", version: 1 }, ruleUid: "qa-rule-001",
    sourceDocumentReference: sourceDocument.originalFileName, sourceClause: "§ 4.2",
    sourceDocumentUid: sourceDocument.uid, sourcePageNumber: 2, sourceExcerpt,
    citationStatus: "QUOTE_FOUND_IN_PDF_TEXT", expectedRate: null, actualRate: null, exposureAmount: 120,
  };
  const manualFinding = {
    code: "GUIDELINE_MANUAL_REVIEW_REQUIRED", severity: "REVIEW", lineNumber: 0, lineReference: null,
    owner: "GUIDELINES", message: "A manual guideline rule requires a human reviewer.",
    suggestedAction: "Review the cited source and record a decision.", agreement: null,
    guideline: { uid: "qa-guideline-001", version: 1 }, ruleUid: "qa-manual-rule-001",
    sourceDocumentReference: sourceDocument.originalFileName, sourceClause: "§ 5.1",
    sourceDocumentUid: sourceDocument.uid, sourcePageNumber: 3,
    sourceExcerpt: "The client requires prior approval for unusual expenses.",
    citationStatus: "QUOTE_FOUND_IN_PDF_TEXT", expectedRate: null, actualRate: null, exposureAmount: 0,
  };
  const submittedPayments: Record<string, unknown>[] = [];
  const submittedPaymentCheckUids: string[] = [];
  const recordedPayments: Record<string, unknown>[] = [];
  const submittedManualReviewRequests: Record<string, unknown>[] = [];
  const submittedManualReviewDecisions: Record<string, unknown>[] = [];
  const manualReviewEvents: Record<string, unknown>[] = [];
  let partnerReviewMode = false;
  let loseFirstPaymentResponse = true;
  let revisionTwoVisible = false;

  await page.addInitScript((savedToken) => localStorage.setItem("token", savedToken), token);
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (/\/v1\//.test(url.pathname)) {
      const method = route.request().method();
      if (url.pathname.endsWith("/auth/me")) {
        await route.fulfill({ status: 200, contentType: "application/json", json: {
          uid: partnerReviewMode ? "qa-partner-001" : "qa-user-001",
          email: partnerReviewMode ? "jordan.partner@lysp.local" : "qa-ui@lysp.local",
          firstName: partnerReviewMode ? "Jordan" : "QA", lastName: partnerReviewMode ? "Partner" : "Biller",
          roles: partnerReviewMode
            ? [{ name: "PARTNER", permissions: [{ name: "PREFLIGHT_READ" }, { name: "PREFLIGHT_REVIEW" }] }]
            : [{ name: "ADMIN", permissions: [{ name: "PREFLIGHT_READ" }, { name: "PREFLIGHT_WRITE" }] }],
        } });
      } else if (url.pathname.includes("/guideline-documents/qa-guideline-source-document/pages/2/preview")) {
        await route.fulfill({ status: 200, contentType: "image/svg+xml", body: `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="920"><rect width="100%" height="100%" fill="white"/><text x="48" y="80" font-size="22">PDF viewer page 2</text><text x="48" y="150" font-size="16">${sourceExcerpt}</text></svg>` });
      } else if (url.pathname.endsWith("/guideline-documents/qa-guideline-source-document/download")) {
        await route.fulfill({ status: 200, contentType: "application/pdf", body: sourcePdf });
      } else if (url.pathname.endsWith("/preflight/guidelines")) {
        await route.fulfill({ status: 200, contentType: "application/json", json: [] });
      } else if (url.pathname.endsWith("/preflight/summary")) {
        await route.fulfill({ status: 200, contentType: "application/json", json: {
          invoicesChecked: 1, checksRun: 1, currentHolds: 1, currentReviews: 0,
          currentReady: 0, invoicesAccepted: 0, invoicesRejected: 0, invoicesWithPayments: 0,
        } });
      } else if (url.pathname.endsWith("/preflight/checks") && method === "GET") {
        const visibleCheck = revisionTwoVisible ? revisionTwo : check;
        await route.fulfill({ status: 200, contentType: "application/json", json: { items: [visibleCheck], limit: 25, offset: 0, total: 1 } });
      } else if (url.pathname.endsWith("/preflight/reviewers") && method === "GET") {
        await route.fulfill({ status: 200, contentType: "application/json", json: [{ uid: "qa-partner-001", displayName: "Jordan Partner" }] });
      } else if (/\/preflight\/checks\/[^/]+\/manual-review-requests$/.test(url.pathname) && method === "POST") {
        const submitted = route.request().postDataJSON() as Record<string, unknown>;
        submittedManualReviewRequests.push(submitted);
        manualReviewEvents.push({
          uid: "qa-manual-request-001", ruleUid: submitted.ruleUid, type: "REQUESTED",
          requestUid: "qa-manual-request-001", reviewerUid: submitted.reviewerUid, reviewerName: "Jordan Partner",
          reason: submitted.reason, nextAction: null, recordedBy: "qa-user-001", recordedByName: "QA Biller", recordedAt: "2026-11-26T02:00:00Z",
        });
        await route.fulfill({ status: 200, contentType: "application/json", json: {
          check, lines: [], findings: [finding, manualFinding], outcomes: recordedPayments,
          effectiveVerdict: "HOLD", manualReviewEvents,
        } });
      } else if (/\/preflight\/checks\/[^/]+\/manual-review-requests\/[^/]+\/decision$/.test(url.pathname) && method === "POST") {
        const submitted = route.request().postDataJSON() as Record<string, unknown>;
        submittedManualReviewDecisions.push(submitted);
        manualReviewEvents.push({
          uid: "qa-manual-decision-001", ruleUid: manualFinding.ruleUid, type: submitted.decision,
          requestUid: "qa-manual-request-001", reviewerUid: "qa-partner-001", reviewerName: "Jordan Partner",
          reason: submitted.reason, nextAction: submitted.nextAction, recordedBy: "qa-partner-001", recordedByName: "Jordan Partner", recordedAt: "2026-11-26T02:15:00Z",
        });
        await route.fulfill({ status: 200, contentType: "application/json", json: {
          check, lines: [], findings: [finding, manualFinding], outcomes: recordedPayments,
          effectiveVerdict: "HOLD", manualReviewEvents,
        } });
      } else if (method === "GET" && /\/preflight\/invoices\/[^/]+\/ledger$/.test(url.pathname)) {
        const paid = recordedPayments.reduce((total, payment) => total + Number(payment.amount ?? 0), 0);
        await route.fulfill({ status: 200, contentType: "application/json", json: {
          invoice: { uid: "qa-invoice-001", invoiceReference: "INV-QA-002", currency: "GBP", clientProfileUid: "qa-client-001", clientName: null },
          events: recordedPayments,
          revisions: [
            { checkUid: check.uid, revision: 1, latest: !revisionTwoVisible, receivedAt: "2026-11-25T10:00:00Z", invoiceAmount: 1000, matterReference: null, entityProfileUid: null, agreements: [] },
            ...(revisionTwoVisible ? [{ checkUid: revisionTwo.uid, revision: 2, latest: true, receivedAt: "2026-11-26T10:00:00Z", invoiceAmount: 1000, matterReference: null, entityProfileUid: null, agreements: [] }] : []),
          ],
          reconciliation: { currency: "GBP", billed: 1000, billedCheckUid: check.uid, reduced: 0, accepted: null, expected: 1000,
            received: paid, reversed: 0, refunded: 0, paidNet: paid, realizedPaid: null, balance: 1000 - paid,
            status: paid > 0 ? "PARTIALLY_PAID" : "UNSUBMITTED", realizationLabel: "UNVERIFIED", reasons: [] },
        } });
      } else if (/\/preflight\/invoices\/[^/]+\/ledger-events$/.test(url.pathname) && method === "POST") {
        const submittedPayment = route.request().postDataJSON() as Record<string, unknown>;
        const submittedCheckUid = String(submittedPayment.checkUid ?? "");
        submittedPaymentCheckUids.push(submittedCheckUid);
        submittedPayments.push(submittedPayment);
        const existingPayment = recordedPayments.find((payment) => payment.idempotencyKey === submittedPayment.idempotencyKey);
        if (existingPayment) {
          await route.fulfill({ status: 200, contentType: "application/json", json: existingPayment });
          return;
        }
        const recordedPayment = {
          uid: `qa-payment-event-${recordedPayments.length + 1}`, checkRevision: submittedCheckUid === revisionTwo.uid ? 2 : 1,
          settledAmountInvoiceCurrency: null, fxRate: null, fxRateSource: null, fxRateDate: null, reversesEventUid: null,
          reasonCode: null, reasonText: null, reductionKind: null, sourceSystem: null, sourceTransactionId: null,
          sourceReference: null, observedAt: null, importRunId: null, allocation: null,
          ...submittedPayment, checkUid: submittedCheckUid, amount: Number(submittedPayment.amount),
          currency: "GBP", source: "MANUAL", recordedBy: "qa-user-001", recordedAt: "2026-11-26T02:00:00Z",
        };
        recordedPayments.push(recordedPayment);
        if (loseFirstPaymentResponse) {
          loseFirstPaymentResponse = false;
          revisionTwoVisible = true;
          await route.fulfill({ status: 503, contentType: "application/json", json: { message: "Temporary response loss" } });
          return;
        }
        await route.fulfill({ status: 201, contentType: "application/json", json: recordedPayment });
      } else if (method === "GET" && /\/preflight\/checks\/[^/]+$/.test(url.pathname)) {
        const selectedCheckUid = url.pathname.match(/\/preflight\/checks\/([^/]+)$/)?.[1];
        const selectedCheck = selectedCheckUid === revisionTwo.uid ? revisionTwo : check;
        await route.fulfill({ status: 200, contentType: "application/json", json: {
          check: selectedCheck, lines: [], findings: [finding, manualFinding], outcomes: recordedPayments,
          effectiveVerdict: "HOLD", manualReviewEvents: selectedCheck.uid === check.uid ? manualReviewEvents : [],
        } });
      } else if (method === "GET" && url.pathname.endsWith("/paired-pdf")) {
        await route.fulfill({ status: 200, contentType: "application/json", body: "" });
      } else if (url.pathname.includes("/clients")) {
        await route.fulfill({ status: 200, contentType: "application/json", json: [] });
      } else {
        await route.fulfill({ status: 200, contentType: "application/json", json: [] });
      }
      return;
    }
    if (url.origin === appOrigin) {
      await route.continue();
      return;
    }
    await route.abort();
  });

  await page.goto(`${app}/commercial-billing?view=preflight`);
  await page.getByRole("button", { name: "INV-QA-002", exact: true }).click();
  const findingRow = page.getByRole("listitem").filter({ hasText: sourceExcerpt });
  await expect(findingRow.getByText("Quote found in PDF text", { exact: true })).toBeVisible();
  await expect(findingRow.getByText(sourceExcerpt)).toBeVisible();
  await findingRow.getByRole("button", { name: "Review cited PDF page", exact: true }).click();
  const sourcePage = findingRow.getByRole("img", { name: "PDF viewer page 2 from outside-counsel-guidelines.pdf", exact: true });
  await expect(sourcePage).toBeVisible();
  await expect(sourcePage).toHaveJSProperty("naturalWidth", 720);
  await findingRow.screenshot({ path: testInfo.outputPath("guideline-finding-source.png"), animations: "disabled" });
  const manualFindingRow = page.getByRole("listitem").filter({ hasText: manualFinding.message });
  await manualFindingRow.getByLabel("Assign partner reviewer", { exact: true }).click();
  await page.getByText("Jordan Partner").last().click();
  await manualFindingRow.getByLabel("Context for the partner", { exact: true }).fill("Please check whether the invoice includes the client's required approval.");
  const requestResponse = page.waitForResponse((response) => response.url().includes("/preflight/checks/qa-check-001/manual-review-requests") && response.request().method() === "POST");
  await manualFindingRow.getByRole("button", { name: "Send for partner review", exact: true }).click();
  await requestResponse;
  expect(submittedManualReviewRequests).toEqual([{
    ruleUid: "qa-manual-rule-001", reviewerUid: "qa-partner-001",
    reason: "Please check whether the invoice includes the client's required approval.",
  }]);
  await expect(manualFindingRow.getByRole("status")).toContainText("Partner review requested · assigned to Jordan Partner");
  await expect(manualFindingRow.getByText("Awaiting the assigned partner. Only that reviewer can decide this request.")).toBeVisible();
  await expect(manualFindingRow.getByRole("button", { name: "Record partner decision", exact: true })).toHaveCount(0);

  partnerReviewMode = true;
  await page.reload();
  await page.getByRole("button", { name: "INV-QA-002", exact: true }).click();
  const partnerFindingRow = page.getByRole("listitem").filter({ hasText: manualFinding.message });
  await partnerFindingRow.getByLabel("Reason for this decision", { exact: true }).fill("The invoice record confirms that the required approval was obtained.");
  const decisionResponse = page.waitForResponse((response) => response.url().includes("/manual-review-requests/qa-manual-request-001/decision") && response.request().method() === "POST");
  await partnerFindingRow.getByRole("button", { name: "Record partner decision", exact: true }).click();
  await decisionResponse;
  expect(submittedManualReviewDecisions).toEqual([{
    decision: "VERIFIED_COMPLIANT", reason: "The invoice record confirms that the required approval was obtained.", nextAction: null,
  }]);
  await expect(partnerFindingRow.getByRole("status")).toContainText("Verified compliant by Jordan Partner");
  await expect(page.getByRole("region", { name: "Effective invoice status" })).toContainText("Hold");
  await expect(partnerFindingRow.getByRole("list", { name: "Manual review history" })).toContainText("Review requested from Jordan Partner");
  await expect(partnerFindingRow.getByRole("list", { name: "Manual review history" })).toContainText("Verified compliant · Jordan Partner");
  await partnerFindingRow.screenshot({ path: testInfo.outputPath("manual-guideline-partner-review-history.png"), animations: "disabled" });
  partnerReviewMode = false;
  await page.reload();
  await page.getByRole("button", { name: "INV-QA-002", exact: true }).click();
  const downloadReady = page.waitForEvent("download");
  await findingRow.getByRole("button", { name: "Download cited PDF", exact: true }).click();
  const download = await downloadReady;
  expect(download.suggestedFilename()).toBe(sourceDocument.originalFileName);

  await page.getByRole("button", { name: "Record outcome", exact: true }).click();
  const outcomeForm = page.getByRole("button", { name: "Save outcome", exact: true }).locator("xpath=ancestor::form");
  await choose(page, outcomeForm.getByRole("button", { name: /^Outcome/i }), /payment received/i);
  await outcomeForm.locator('input[name="occurredOn"]').fill("2026-11-26");
  await outcomeForm.locator('input[name="amount"]').fill("100.25");
  const lostResponse = page.waitForResponse((response) => response.url().includes("/preflight/invoices/qa-invoice-001/ledger-events") && response.status() === 503);
  await outcomeForm.getByRole("button", { name: "Save outcome", exact: true }).click();
  await lostResponse;
  await expect.poll(() => submittedPayments[0]).toMatchObject({
    type: "PAYMENT_RECEIVED", occurredOn: "2026-11-26", amount: "100.25", currency: "GBP",
    idempotencyKey: expect.stringMatching(/^[0-9a-f-]{36}$/i),
  });
  const firstIdempotencyKey = String(submittedPayments[0].idempotencyKey);
  await page.reload();
  await page.getByRole("button", { name: "INV-QA-002", exact: true }).click();
  await page.getByRole("button", { name: "Record outcome", exact: true }).click();
  const retryForm = page.getByRole("button", { name: "Save outcome", exact: true }).locator("xpath=ancestor::form");
  await expect(retryForm.locator('input[name="occurredOn"]')).toHaveValue("2026-11-26");
  await expect(retryForm.locator('input[name="amount"]')).toHaveValue("100.25");
  await retryForm.getByRole("button", { name: "Save outcome", exact: true }).click();
  await expect.poll(() => submittedPayments).toHaveLength(2);
  expect(submittedPaymentCheckUids).toEqual(["qa-check-001", "qa-check-002"]);
  expect(submittedPayments[1].idempotencyKey).toBe(firstIdempotencyKey);

  await page.getByRole("button", { name: "Record outcome", exact: true }).click();
  const secondOutcomeForm = page.getByRole("button", { name: "Save outcome", exact: true }).locator("xpath=ancestor::form");
  await choose(page, secondOutcomeForm.getByRole("button", { name: /^Outcome/i }), /payment received/i);
  await secondOutcomeForm.locator('input[name="occurredOn"]').fill("2026-11-26");
  await secondOutcomeForm.locator('input[name="amount"]').fill("100.25");
  await secondOutcomeForm.getByRole("button", { name: "Save outcome", exact: true }).click();
  await expect.poll(() => submittedPayments).toHaveLength(3);
  expect(submittedPayments[2].idempotencyKey).not.toBe(firstIdempotencyKey);
  await expect(page.getByRole("region", { name: "Invoice ledger" })).toContainText("200.50");
  await page.getByRole("region", { name: "Invoice check detail" })
    .screenshot({ path: testInfo.outputPath("payment-outcome-received.png"), animations: "disabled" });
});
