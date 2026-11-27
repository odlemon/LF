import { expect, test, type Page, type Route } from "@playwright/test";

const documentFixture = {
  uid: "doc-a",
  datasetUid: "dataset-a",
  category: "TIME_ENTRIES",
  originalFilename: "time-export.csv",
  filePath: "documents/time-export.csv",
  fileSizeBytes: 1024,
  fileType: "CSV",
  status: "PROCESSED",
  recordsExtracted: 4,
  rowsAttempted: 4,
  rowsFailed: 0,
  columnMappingStatus: "PARTIAL",
  columnMapping: {
    "Client Matter": "clientName",
    "Matter ID": null,
    Hours: "hoursLogged",
    Role: "feeEarnerLevelCode",
    Narrative: "taskDescription",
  },
  retryCount: 0,
  createdAt: "2026-11-20T10:00:00Z",
};

const fourRowAssessment = {
  documentUid: "doc-a",
  documentStatus: "PROCESSED",
  assessmentStatus: "AVAILABLE",
  counts: {
    storedRows: 4,
    missingMatterReference: 1,
    missingHours: 1,
    nonPositiveHours: 1,
    missingGrade: 1,
    missingNarrative: 1,
    rowsWithReferenceAndPositiveHours: 2,
  },
};

const isApiEndpoint = (suffix: string) => (url: URL) =>
  /\/(?:api\/)?v1\//.test(url.pathname) && url.pathname.endsWith(suffix);

async function authenticateAsFinance(page: Page) {
  await page.addInitScript(() => {
    const payload = btoa(JSON.stringify({ sub: "finance@example.com" }));
    localStorage.setItem("token", `test.${payload}.signature`);
  });

  await page.route(isApiEndpoint("/auth/me"), (route) =>
    route.fulfill({
      json: {
        uid: "finance-user",
        email: "finance@example.com",
        firstName: "Finance",
        lastName: "Administrator",
        roles: [{ name: "FINANCE_ADMIN", permissions: [{ name: "DATAROOM_MANAGE" }] }],
      },
    })
  );
  await page.route(isApiEndpoint("/me/notifications/stream"), (route) =>
    route.fulfill({ status: 200, contentType: "text/event-stream", body: "" })
  );
  await page.route(isApiEndpoint("/me/notifications/unread-count"), (route) =>
    route.fulfill({ json: { count: 0 } })
  );
  await page.route(isApiEndpoint("/me/notifications"), (route) =>
    route.fulfill({ json: [] })
  );
}

async function mockDocumentApi(
  page: Page,
  options: {
    document?: Record<string, unknown>;
    onDocumentRequest?: (route: Route) => Promise<void> | void;
    assessment?: Record<string, unknown>;
    assessmentStatusCode?: number;
    onAssessmentRequest?: (route: Route) => Promise<void> | void;
    onMapping?: (route: Route) => Promise<void> | void;
    onReprocess?: (route: Route) => Promise<void> | void;
  } = {}
) {
  const doc = options.document ?? documentFixture;
  const assessment = options.assessment ?? fourRowAssessment;

  await authenticateAsFinance(page);
  await page.route(isApiEndpoint("/data-room/documents/doc-a"), (route) => {
    if (options.onDocumentRequest) return options.onDocumentRequest(route);
    return route.fulfill({ json: doc });
  });
  await page.route(isApiEndpoint("/data-room/documents/doc-a/processing-logs"), (route) =>
    route.fulfill({ json: [] })
  );
  await page.route(isApiEndpoint("/data-room/documents/doc-a/time-entry-quality"), async (route) => {
    if (options.onAssessmentRequest) return options.onAssessmentRequest(route);
    return route.fulfill({ status: options.assessmentStatusCode ?? 200, json: assessment });
  });
  await page.route(isApiEndpoint("/data-room/documents/doc-a/column-mapping"), async (route) => {
    if (options.onMapping) return options.onMapping(route);
    return route.fulfill({ status: 204, body: "" });
  });
  await page.route(isApiEndpoint("/data-room/documents/doc-a/reprocess"), async (route) => {
    if (options.onReprocess) return options.onReprocess(route);
    return route.fulfill({ status: 204, body: "" });
  });
}

test.describe("time-entry quality in the Data Warehouse", () => {
  test("shows the four-row assessment and opens mapping from the keyboard", async ({ page }) => {
    await mockDocumentApi(page);
    await page.goto("/settings/data-room/documents/doc-a");

    const panel = page.getByRole("region", { name: "Time export quality" });
    await expect(panel.getByText("1 of 4 time entries is missing a matter reference.")).toBeVisible();
    await expect(panel.getByText("2 of 4", { exact: true })).toBeVisible();
    await expect(panel.getByText("Review the matter-reference mapping and confirm each entry contains the source matter reference.")).toBeVisible();

    const mappingButton = panel.getByRole("button", { name: "Review column mapping" });
    await mappingButton.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: /Fix Column Mapping - time-export\.csv/ })).toBeVisible();
  });

  test("renders loading, recovers from an assessment error, and renders an empty file", async ({ page }) => {
    let requests = 0;
    await mockDocumentApi(page, {
      onAssessmentRequest: async (route) => {
        requests += 1;
        if (requests === 1) {
          await new Promise((resolve) => setTimeout(resolve, 600));
          return route.fulfill({ status: 500, json: { message: "Temporary quality error" } });
        }
        return route.fulfill({ json: fourRowAssessment });
      },
    });
    await page.goto("/settings/data-room/documents/doc-a");
    const panel = page.getByRole("region", { name: "Time export quality" });
    await expect(panel.getByRole("status", { name: "Loading time-entry quality" })).toBeVisible();
    await expect(panel.getByText("Quality assessment could not be loaded")).toBeVisible();
    await panel.getByRole("button", { name: "Try again" }).click();
    await expect(panel.getByText("1 of 4 time entries is missing a matter reference.")).toBeVisible();

    const emptyAssessment = {
      ...fourRowAssessment,
      counts: {
        storedRows: 0,
        missingMatterReference: 0,
        missingHours: 0,
        nonPositiveHours: 0,
        missingGrade: 0,
        missingNarrative: 0,
        rowsWithReferenceAndPositiveHours: 0,
      },
    };
    await page.route(isApiEndpoint("/data-room/documents/doc-a/time-entry-quality"), (route) =>
      route.fulfill({ json: emptyAssessment })
    );
    await page.reload();
    await expect(page.getByText("No time-entry rows were stored from this file.")).toBeVisible();
  });

  test("shows pending and unavailable states for processing, failed, and skipped files", async ({ page }) => {
    await mockDocumentApi(page, {
      document: { ...documentFixture, status: "QUEUED" },
      assessment: {
        ...fourRowAssessment,
        documentStatus: "QUEUED",
        assessmentStatus: "PENDING",
        counts: null,
      },
    });
    await page.goto("/settings/data-room/documents/doc-a");
    await expect(page.getByText("Time file is still processing")).toBeVisible();

    for (const status of ["PROCESSING_FAILED", "SKIPPED"]) {
      const unavailable = {
        ...documentFixture,
        status,
      };
      const quality = {
        ...fourRowAssessment,
        documentStatus: status,
        assessmentStatus: "UNAVAILABLE",
        counts: null,
      };
      await mockDocumentApi(page, { document: unavailable, assessment: quality });
      await page.reload();
      await expect(page.getByText(status === "PROCESSING_FAILED" ? "Processing failed" : "This file was skipped")).toBeVisible();
    }
  });

  test("allows a finance user to correct a mapping, reprocess, and see refreshed counts", async ({ page }) => {
    let currentDocument: Record<string, unknown> = { ...documentFixture };
    let currentAssessment: Record<string, unknown> = { ...fourRowAssessment };
    let mappingPayload: unknown;
    let reprocessCalls = 0;

    await mockDocumentApi(page, {
      document: currentDocument,
      assessment: currentAssessment,
      onDocumentRequest: (route) => route.fulfill({ json: currentDocument }),
      onAssessmentRequest: (route) => route.fulfill({ json: currentAssessment }),
      onMapping: async (route) => {
        mappingPayload = route.request().postDataJSON();
        await route.fulfill({ status: 204, body: "" });
      },
      onReprocess: async (route) => {
        reprocessCalls += 1;
        currentDocument = { ...currentDocument, status: "QUEUED" };
        currentAssessment = {
          ...fourRowAssessment,
          documentStatus: "QUEUED",
          assessmentStatus: "PENDING",
          counts: null,
        };
        await route.fulfill({ status: 204, body: "" });
      },
    });
    await page.goto("/settings/data-room/documents/doc-a");
    await page.getByRole("button", { name: "Review column mapping" }).click();

    const matterRow = page.getByRole("row").filter({ hasText: "Matter reference" });
    await matterRow.getByRole("button").click();
    await page.getByRole("button", { name: "Matter ID", exact: true }).click();
    await page.getByRole("button", { name: "Save & Re-process" }).click();

    await expect(page.getByText("Time file is still processing")).toBeVisible();
    expect(mappingPayload).toEqual({
      "Client Matter": "clientName",
      Hours: "hoursLogged",
      Role: "feeEarnerLevelCode",
      Narrative: "taskDescription",
      "Matter ID": "matterReference",
    });
    expect(reprocessCalls).toBe(1);

    currentDocument = { ...documentFixture, status: "PROCESSED" };
    currentAssessment = {
      ...fourRowAssessment,
      counts: { ...fourRowAssessment.counts, missingMatterReference: 0, rowsWithReferenceAndPositiveHours: 3 },
    };
    await page.reload();
    const refreshedPanel = page.getByRole("region", { name: "Time export quality" });
    await expect(refreshedPanel.getByRole("listitem").filter({ hasText: "Missing matter reference" })).toContainText("0 of 4");
    await expect(refreshedPanel.getByRole("listitem").filter({ hasText: "Reference + positive hours" })).toContainText("3 of 4");
  });

  test("shows the finance permission message when the quality endpoint denies access", async ({ page }) => {
    await mockDocumentApi(page, { assessmentStatusCode: 403 });
    await page.goto("/settings/data-room/documents/doc-a");
    await expect(page.getByText("Finance access required")).toBeVisible();
    await expect(page.getByText(/Data Warehouse manage access/)).toBeVisible();
  });

  test("links a successful upload to the new document detail page", async ({ page }) => {
    await authenticateAsFinance(page);
    const dataset = {
      uid: "dataset-a",
      name: "Time exports",
      category: "TIME_ENTRIES",
      sourceSystem: "Manual Upload",
      status: "COMPLETE",
      totalDocuments: 0,
      processedDocuments: 0,
      failedDocuments: 0,
      skippedDocuments: 0,
      totalRecords: 0,
      createdAt: "2026-11-20T10:00:00Z",
    };
    await page.route(isApiEndpoint("/data-room/datasets/dataset-a"), (route) =>
      route.fulfill({ json: dataset })
    );
    await page.route(isApiEndpoint("/data-room/datasets/dataset-a/documents"), async (route) => {
      if (route.request().method() === "POST") {
        return route.fulfill({ json: { ...documentFixture, status: "QUEUED" } });
      }
      return route.fulfill({ json: { content: [], totalPages: 0, totalElements: 0 } });
    });

    await page.goto("/settings/data-room/datasets/dataset-a");
    await page.locator('input[type="file"]').setInputFiles({
      name: "new-time-export.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("Matter ID,Hours\nM-1,1.5\n"),
    });
    await page.getByRole("button", { name: "Upload & Ingest" }).click();
    const detailsLink = page.getByRole("link", { name: "Open document details" });
    await expect(detailsLink).toHaveAttribute("href", "/settings/data-room/documents/doc-a");
  });
});
