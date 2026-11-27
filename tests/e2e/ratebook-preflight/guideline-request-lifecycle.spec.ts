import { expect, test } from "@playwright/test";

test("tracks a guideline request from client response through a cited draft and publication", async ({ page, context }, testInfo) => {
  test.setTimeout(120_000);
  const app = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3001";
  const appOrigin = new URL(app).origin;
  const tokenPayload = Buffer.from(JSON.stringify({ sub: "qa-guidelines@lysp.local", exp: Math.floor(Date.now() / 1000) + 3600 }))
    .toString("base64url");
  const token = `qa.${tokenPayload}.mock-signature`;
  const timestamp = "2026-11-27T08:00:00Z";
  let requests: Record<string, unknown>[] = [];
  const events: Record<string, unknown>[] = [];
  let guidelineDrafts: Record<string, unknown>[] = [];
  const sourceDocument = {
    uid: "pdf-qa-001", clientProfileUid: "client-qa-001", originalFileName: "Orrin Vale OCG.pdf",
    contentType: "application/pdf", sizeBytes: 18432, sha256: "a".repeat(64), pageCount: 4,
    uploadedBy: "qa-user-002", uploadedAt: timestamp,
  };
  const coverageGaps = () => guidelineDrafts.some((draft) => draft.status === "PUBLISHED") ? [] : [{
    clientProfileUid: "client-qa-001", clientName: "Orrin Vale Logistics",
    coverageStatus: "EXPIRED", lastCoverageTo: "2026-10-31",
    activeRequestUid: requests[0] && !["CLOSED", "CANCELLED"].includes(String(requests[0].status)) ? requests[0].uid : null,
    activeRequestStatus: requests[0] && !["CLOSED", "CANCELLED"].includes(String(requests[0].status)) ? requests[0].status : null,
    activeRequestDueOn: requests[0] && !["CLOSED", "CANCELLED"].includes(String(requests[0].status)) ? requests[0].dueOn : null,
  }];

  await page.addInitScript((savedToken) => localStorage.setItem("token", savedToken), token);
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (/\/v1\//.test(url.pathname)) {
      const method = route.request().method();
      if (url.pathname.endsWith("/auth/me")) {
        await route.fulfill({ status: 200, contentType: "application/json", json: {
          id: "qa-user-001", uid: "qa-user-001", email: "qa-guidelines@lysp.local", firstName: "QA", lastName: "Reviewer",
          roles: [{ name: "FIRM_ADMIN", permissions: [{ name: "PREFLIGHT_READ" }, { name: "PREFLIGHT_WRITE" }, { name: "PREFLIGHT_PUBLISH" }] }],
        } });
      } else if (url.pathname.endsWith("/guideline-requests") && method === "GET") {
        await route.fulfill({ status: 200, contentType: "application/json", json: requests });
      } else if (url.pathname.endsWith("/guideline-requests/coverage-gaps") && method === "GET") {
        await route.fulfill({ status: 200, contentType: "application/json", json: coverageGaps() });
      } else if (url.pathname.endsWith("/guideline-requests") && method === "POST") {
        const body = route.request().postDataJSON() as Record<string, unknown>;
        const request = {
          uid: "qa-request-001", clientProfileUid: body.clientProfileUid, entityProfileUid: null,
          matterReference: body.matterReference ?? null, ownerUid: "qa-user-001", dueOn: body.dueOn ?? null,
          status: "REQUESTED", clientResponse: null, clientResponseAt: null, sourceDocumentUid: null,
          coverageFrom: null, coverageTo: null, coverageDatesUnavailableReason: null, linkedGuidelineUid: null,
          createdBy: "qa-user-001", createdAt: timestamp,
          updatedBy: "qa-user-001", updatedAt: timestamp,
        };
        requests = [request];
        events.push({ uid: "qa-event-001", requestUid: request.uid, fromStatus: null, toStatus: "REQUESTED",
          ownerUid: request.ownerUid, dueOn: request.dueOn, clientResponse: null, clientResponseAt: null,
          sourceDocumentUid: null, coverageFrom: null, coverageTo: null, coverageDatesUnavailableReason: null,
          linkedGuidelineUid: null, note: "Request created",
          changedBy: "qa-user-001", changedAt: timestamp });
        await route.fulfill({ status: 201, contentType: "application/json", json: request });
      } else if (url.pathname.endsWith("/guideline-requests/qa-request-001/draft") && method === "POST") {
        const body = route.request().postDataJSON() as { guidelineUid: string };
        requests = [{ ...requests[0], linkedGuidelineUid: body.guidelineUid, updatedBy: "qa-user-001", updatedAt: "2026-11-27T08:15:00Z" }];
        events.push({ uid: "qa-event-draft", requestUid: "qa-request-001", fromStatus: "DOCUMENT_RECEIVED",
          toStatus: "DOCUMENT_RECEIVED", ownerUid: requests[0].ownerUid, dueOn: requests[0].dueOn,
          clientResponse: requests[0].clientResponse, clientResponseAt: null, sourceDocumentUid: "pdf-qa-001",
          coverageFrom: requests[0].coverageFrom, coverageTo: requests[0].coverageTo,
          coverageDatesUnavailableReason: null, linkedGuidelineUid: body.guidelineUid,
          note: "Draft guideline linked; independent publication is still required.",
          changedBy: "qa-user-001", changedAt: "2026-11-27T08:15:00Z" });
        await route.fulfill({ status: 200, contentType: "application/json", json: requests[0] });
      } else if (url.pathname.endsWith("/guideline-requests/qa-request-001/updates") && method === "POST") {
        const body = route.request().postDataJSON() as Record<string, unknown>;
        const prior = requests[0];
        const updated: Record<string, unknown> = { ...prior, ...body, updatedAt: `2026-11-27T08:${String(5 + events.length).padStart(2, "0")}:00Z`, updatedBy: "qa-user-001" };
        requests = [updated];
        events.push({ uid: `qa-event-${events.length + 1}`, requestUid: "qa-request-001", fromStatus: prior.status,
          toStatus: body.status, ownerUid: updated.ownerUid, dueOn: updated.dueOn, clientResponse: updated.clientResponse,
          clientResponseAt: null, sourceDocumentUid: updated.sourceDocumentUid, coverageFrom: updated.coverageFrom,
          coverageTo: updated.coverageTo, coverageDatesUnavailableReason: updated.coverageDatesUnavailableReason,
          linkedGuidelineUid: updated.linkedGuidelineUid, note: body.note, changedBy: "qa-user-001", changedAt: updated.updatedAt });
        await route.fulfill({ status: 200, contentType: "application/json", json: updated });
      } else if (url.pathname.endsWith("/preflight/guidelines") && method === "POST") {
        const body = route.request().postDataJSON() as Record<string, unknown>;
        const draft = { ...body, uid: "qa-guideline-001", version: 1, status: "DRAFT", createdBy: "qa-user-002", publishedBy: null, publishedAt: null };
        guidelineDrafts = [draft];
        await route.fulfill({ status: 201, contentType: "application/json", json: draft });
      } else if (url.pathname.endsWith("/preflight/guidelines/qa-guideline-001/publish") && method === "POST") {
        guidelineDrafts = guidelineDrafts.map((draft) => ({ ...draft, status: "PUBLISHED", publishedBy: "qa-user-001", publishedAt: "2026-11-27T08:20:00Z" }));
        requests = [{ ...requests[0], status: "CLOSED", updatedBy: "qa-user-001", updatedAt: "2026-11-27T08:20:00Z" }];
        events.push({ uid: "qa-event-published", requestUid: "qa-request-001", fromStatus: "DOCUMENT_RECEIVED",
          toStatus: "CLOSED", ownerUid: requests[0].ownerUid, dueOn: requests[0].dueOn,
          clientResponse: requests[0].clientResponse, clientResponseAt: null, sourceDocumentUid: "pdf-qa-001",
          coverageFrom: requests[0].coverageFrom, coverageTo: requests[0].coverageTo,
          coverageDatesUnavailableReason: null, linkedGuidelineUid: "qa-guideline-001",
          note: "Closed when published guideline qa-guideline-001 v1 became effective.",
          changedBy: "qa-user-001", changedAt: "2026-11-27T08:20:00Z" });
        await route.fulfill({ status: 200, contentType: "application/json", json: guidelineDrafts[0] });
      } else if (url.pathname.endsWith("/guideline-requests/qa-request-001/events")) {
        await route.fulfill({ status: 200, contentType: "application/json", json: events });
      } else if (url.pathname.endsWith("/guideline-documents") && method === "GET") {
        await route.fulfill({ status: 200, contentType: "application/json", json: [sourceDocument] });
      } else if (url.pathname.endsWith("/preflight/guidelines")) {
        await route.fulfill({ status: 200, contentType: "application/json", json: guidelineDrafts });
      } else if (url.pathname.endsWith("/preflight/summary")) {
        await route.fulfill({ status: 200, contentType: "application/json", json: {
          invoicesChecked: 0, checksRun: 0, currentHolds: 0, currentReviews: 0,
          currentPasses: 0, invoicesAccepted: 0, invoicesRejected: 0, invoicesWithPayments: 0,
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

  await page.goto(`${app}/commercial-billing?view=preflight`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Client guidelines", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Guideline requests", exact: true })).toBeVisible();
  const coverageQueue = page.getByRole("listitem").filter({ hasText: "Orrin Vale Logistics" });
  await expect(coverageQueue.getByText("Expired on 2026-10-31", { exact: true })).toBeVisible();
  await coverageQueue.getByRole("button", { name: "Start guideline request", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Start a guideline request" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Client profile", exact: true })).toHaveValue("client-qa-001");
  await page.getByRole("combobox", { name: "Client profile", exact: true }).fill("client-qa-001");
  await page.getByLabel("Matter reference (optional)", { exact: true }).fill("MAT-QA-014");
  await page.getByLabel("Due date", { exact: true }).fill("2026-12-10");
  await page.getByRole("button", { name: "Create request", exact: true }).click();

  await expect(coverageQueue.getByRole("button", { name: "Start guideline request", exact: true })).toHaveCount(0);
  await expect(coverageQueue).toContainText("Request Requested");
  await expect(page.getByText("client-qa-001 · matter MAT-QA-014", { exact: true })).toBeVisible();
  const card = page.locator("li").filter({ hasText: "MAT-QA-014" });
  await expect(card.getByText("Requested", { exact: true }).first()).toBeVisible();
  await card.getByText("Update request", { exact: true }).click();
  await page.getByRole("combobox", { name: "Status", exact: true }).selectOption("SENT");
  await page.getByRole("textbox", { name: "Update note for audit history", exact: true }).fill("Sent to client contact by billing team");
  await card.getByRole("button", { name: "Save request update", exact: true }).click();
  await expect(card.getByText("Sent", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Status", exact: true })).toBeVisible();
  await page.getByRole("combobox", { name: "Status", exact: true }).selectOption("DOCUMENT_RECEIVED");
  await page.getByLabel("Received guideline PDF").selectOption("pdf-qa-001");
  await page.getByLabel("Coverage starts").fill("2026-01-01");
  await page.getByLabel("Coverage ends").fill("2026-12-31");
  await page.getByRole("textbox", { name: "Update note for audit history", exact: true }).fill("Received signed guideline PDF");
  await card.getByRole("button", { name: "Save request update", exact: true }).click();
  await expect(card.getByText("Document received", { exact: true }).first()).toBeVisible();
  await card.getByRole("button", { name: "Draft guideline from received PDF", exact: true }).click();
  await expect(page.getByRole("heading", { name: "New client guideline", exact: true })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Client profile", exact: true })).toHaveValue("client-qa-001");
  const sourceField = page.locator('select[name="source-document-0"]');
  await expect(sourceField).toHaveValue("pdf-qa-001");
  await expect(page.getByLabel("Effective from")).toHaveValue("2026-01-01");
  await expect(page.getByLabel("Effective to")).toHaveValue("2026-12-31");
  await page.getByLabel("Source page (1-based PDF viewer page)").fill("1");
  await page.getByLabel("Verbatim source excerpt").fill("The current guideline applies to all time entries.");
  await page.getByLabel("Source clause").fill("All time entries must follow the published guideline.");
  await page.getByRole("button", { name: "Save guideline draft", exact: true }).click();
  await expect(page.getByText("Linked guideline · qa-guideline-001", { exact: true })).toBeVisible();
  const publishButton = page.getByRole("button", { name: "Publish guideline", exact: true });
  await expect(publishButton).toBeVisible();
  await publishButton.click();
  await expect(card.locator("span").filter({ hasText: /^Closed$/ })).toBeVisible();
  await expect(page.getByText("No e-billed client profiles need a current published guideline.", { exact: true })).toBeVisible();
  await card.getByText("Audit history", { exact: true }).click();
  await expect(card.getByText("Closed when published guideline qa-guideline-001 v1 became effective.", { exact: true })).toBeVisible();
  await page.getByLabel("Guideline request tracker").screenshot({
    path: testInfo.outputPath("guideline-request-lifecycle.png"), animations: "disabled",
  });
});
