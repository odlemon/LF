import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { csvPath, synthetic } from "./fixture";
import { openLocalApi, signInLocally, type Credentials } from "./local-api";
import { requireLocalUrl, requireLoopbackOrigin, restrictBrowserTo } from "./local-only";

const ratebook = "/api/v1/ratebook/agreements";
const preflight = "/api/v1/preflight";

type Pack = { id: string; clientProfileUid: string; status: string; currency: string; clientName: string; matterTitle: string };
type Agreement = {
  agreementUid: string;
  version: number;
  status: string;
  source: string;
  negotiationUid: string;
  engagementPackUid: string;
  clientProfileUid: string;
  currency: string;
  gradeRates: Record<string, number>;
  approvedTimekeeperIds: string[];
  agreedBy: string;
  activatedBy: string;
  activatedAt: string;
  publishedGuidelineAtActivation: boolean;
};
type Guideline = {
  uid: string;
  version: number;
  status: string;
  createdBy: string;
  publishedBy: string;
  publishedAt: string;
};
type Reference = { uid: string; version: number };
type Finding = {
  code: string;
  lineReference: string;
  lineNumber: number;
  owner: string;
  suggestedAction: string;
  agreement: Reference | null;
  guideline: Reference | null;
  sourceDocumentReference: string | null;
  sourceClause: string | null;
  expectedRate: number | null;
  actualRate: number | null;
  exposureAmount: number;
};
type Outcome = { uid: string; checkUid: string; type: string; occurredOn: string; currency: string; source: string; recordedBy: string; recordedAt: string };
type CheckDetail = {
  check: {
    uid: string;
    invoiceUid: string;
    previousCheckUid: string | null;
    revision: number;
    latest: boolean;
    verdict: string;
    invoiceAmount: number;
    lineCount: number;
    exposure: { currency: string; total: number; byIssue: Record<string, number> };
    agreements: Reference[];
    guidelines: Reference[];
  };
  lines: { lineReference: string; amount: number }[];
  findings: Finding[];
  outcomes: Outcome[];
};

function required(name: string): string {
  const value = process.env[name];
  if (!value?.trim()) throw new Error(`Set ${name} for the local Ratebook and Preflight run.`);
  return value;
}

function pence(amount: number): number {
  expect(Number.isFinite(amount), "the API returned a numeric monetary value").toBe(true);
  return Math.round(amount * 100);
}

function verifyAmounts(result: CheckDetail, revision: "draft" | "revised") {
  const expected = synthetic[revision];
  expect(result.check.lineCount).toBe(Object.keys(expected.amountsInPence).length);
  expect(Object.fromEntries(result.lines.map((line) => [line.lineReference, pence(line.amount)])))
    .toEqual(expected.amountsInPence);
  expect(pence(result.check.invoiceAmount)).toBe(expected.totalInPence);
  expect(pence(result.check.exposure.total)).toBe(expected.exposureInPence);
  expect(result.check.exposure.currency).toBe(synthetic.currency);
}

const localContextOptions = {
  locale: "en-GB",
  serviceWorkers: "block" as const,
  proxy: { server: "http://127.0.0.1:1", bypass: "localhost,127.0.0.1,[::1]" },
};

async function browserRequest<T>(page: Page, url: string, method: string, click: () => Promise<void>, status = 200): Promise<T> {
  const [response] = await Promise.all([
    page.waitForResponse((item) => item.url() === url && item.request().method() === method),
    click(),
  ]);
  expect(response.status(), `browser ${method} ${new URL(url).pathname}`).toBe(status);
  return response.json() as Promise<T>;
}

function browserPost<T>(page: Page, url: string, click: () => Promise<void>, status = 200): Promise<T> {
  return browserRequest(page, url, "POST", click, status);
}

async function signInBrowser(page: Page, app: string, publicBackend: string, credentials: Credentials) {
  await page.goto(requireLocalUrl(app, "/login"));
  await page.getByLabel(/email/i).fill(credentials.email);
  await page.locator('input[type="password"]').fill(credentials.password);
  await browserPost(page, `${publicBackend}/api/v1/auth/login`, () => page.getByRole("button", { name: "Sign in", exact: true }).click());
  await expect(page).toHaveURL(`${app}/dashboard`);
}

test.use({
  ...localContextOptions,
  browserName: "chromium",
  channel: "msedge",
  headless: true,
  launchOptions: {
    slowMo: 400,
    args: ["--host-resolver-rules=MAP localhost 127.0.0.1, MAP * ~NOTFOUND", "--disable-background-networking"],
  },
  trace: "off",
  video: "off",
  screenshot: "off",
});

test.skip(process.env.LYSP_QA_LOCAL_ONLY !== "1", "Requires an opted-in disposable local stack and synthetic engagement.");

test("local Ratebook and Preflight workflow @ratebook-preflight", async ({ page, context, browser }, testInfo) => {
  test.setTimeout(120_000);
  page.setDefaultTimeout(15_000);
  page.setDefaultNavigationTimeout(25_000);
  const app = requireLoopbackOrigin("PLAYWRIGHT_BASE_URL", process.env.PLAYWRIGHT_BASE_URL, true);
  const backend = requireLoopbackOrigin("LYSP_QA_BACKEND_ORIGIN", process.env.LYSP_QA_BACKEND_ORIGIN);
  const backendUrl = new URL(backend);
  expect(backendUrl.hostname, "the local Chromium API alias is pinned to IPv4 loopback").toBe("127.0.0.1");
  const publicBackend = `http://localhost:${backendUrl.port || "80"}`;
  expect(required("NEXT_PUBLIC_API_URL")).toBe(publicBackend);
  expect(required("BACKEND_API_URL")).toBe(`${backend}/api`);

  const editorCredentials = { email: required("LYSP_QA_EDITOR_EMAIL"), password: required("LYSP_QA_EDITOR_PASSWORD") };
  const reviewerCredentials = { email: required("LYSP_QA_REVIEWER_EMAIL"), password: required("LYSP_QA_REVIEWER_PASSWORD") };
  expect(editorCredentials.email.toLowerCase()).not.toBe(reviewerCredentials.email.toLowerCase());
  const negotiationUid = required("LYSP_QA_NEGOTIATION_UID");
  const clientProfileUid = required("LYSP_QA_CLIENT_PROFILE_UID");
  const clientLabel = synthetic.clientName;
  const invoiceReference = `QA-RB-INV-${randomUUID().slice(0, 8)}`;
  const evidence: Record<string, unknown> = { invoiceReference, currency: synthetic.currency };
  const transport = await openLocalApi(backend);
  let reviewerContext: BrowserContext | undefined;
  let reviewerPage: Page | undefined;

  try {
    await restrictBrowserTo(context, [app, publicBackend]);
    const editor = await signInLocally(transport, backend, editorCredentials);
    const reviewer = await signInLocally(transport, backend, reviewerCredentials);
    expect(editor.user.uid).not.toBe(reviewer.user.uid);
    const { api } = editor;
    const packPath = `/api/v1/negotiations/${encodeURIComponent(negotiationUid)}/engagement-pack`;
    const billingViews = page.getByRole("navigation", { name: "Commercial Billing views" });
    const invoiceDetail = page.getByRole("region", { name: "Invoice check detail" });

    await test.step("Sign in through the local firm workspace", async () => {
      await signInBrowser(page, app, publicBackend, editorCredentials);
      await page.getByRole("link", { name: "Commercial Billing", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Commercial Billing", exact: true, level: 1 })).toBeVisible();
      await expect(billingViews.getByRole("link", { name: "Ratebook", exact: true })).toBeVisible();
      await expect(billingViews.getByRole("link", { name: "Preflight", exact: true })).toBeVisible();
      evidence.browser = { localSignIn: true };
    });

    const draft = await test.step("Import the acknowledged synthetic engagement exactly once", async () => {
      const pack = await api<Pack>("GET", packPath);
      expect(pack).toMatchObject({
        status: "ACKNOWLEDGED", clientProfileUid, currency: synthetic.currency,
        clientName: synthetic.clientName, matterTitle: synthetic.matterTitle,
      });
      const fromEngagement = `${ratebook}/from-engagement/${encodeURIComponent(negotiationUid)}`;
      await page.goto(requireLocalUrl(app, `/negotiations/${encodeURIComponent(negotiationUid)}/engagement-pack`));
      await page.getByRole("link", { name: "Open in Ratebook", exact: true }).click();
      const agreement = await browserPost<Agreement>(page, `${publicBackend}${fromEngagement}`,
        () => page.getByRole("button", { name: "Import engagement into Ratebook" }).click());
      expect(agreement).toMatchObject({
        status: "PROPOSED", source: "ENGAGEMENT_PACK", engagementPackUid: pack.id, negotiationUid,
        clientProfileUid, currency: synthetic.currency, gradeRates: synthetic.gradeRates,
      });
      expect(agreement.approvedTimekeeperIds).toEqual([]);
      const retry = await api<Agreement>("POST", fromEngagement);
      expect(retry.agreementUid).toBe(agreement.agreementUid);
      expect(await api<Pack>("GET", packPath)).toEqual(pack);
      evidence.agreement = { uid: agreement.agreementUid, imported: agreement.status, sameAgreementOnRetry: true };
      return agreement;
    });

const guideline = await test.step("Draft source-linked client rules and publish with a separate user", async () => {
  await page.goto(requireLocalUrl(app, "/commercial-billing?view=preflight"));
  let mockedSource: Record<string, unknown> | undefined;
  await page.route("**/api/v1/preflight/guideline-documents**", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(mockedSource ? [mockedSource] : []) });
      return;
    }
    if (route.request().method() === "POST") {
      mockedSource = {
        uid: "qa-guideline-source-document", clientProfileUid, originalFileName: "outside-counsel-guidelines.pdf",
        contentType: "application/pdf", sizeBytes: 64, sha256: "a".repeat(64), pageCount: 4,
        uploadedBy: editor.user.uid, uploadedAt: new Date().toISOString(),
      };
      await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify(mockedSource) });
      return;
    }
    await route.fallback();
  });
  await page.getByRole("button", { name: "Draft guideline", exact: true }).click();
  await page.getByRole("combobox", { name: "Client profile", exact: true }).fill(clientProfileUid);
  await page.getByLabel("Upload a guideline PDF", { exact: true }).setInputFiles({
    name: "outside-counsel-guidelines.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7\nQA fixture"),
  });
  await expect(page.getByText("outside-counsel-guidelines.pdf PDF validated · 4 pages", { exact: true })).toBeVisible();
  const firstSourcePicker = page.getByRole("combobox", { name: "Source document", exact: true }).first();
  await firstSourcePicker.selectOption("qa-guideline-source-document");
  await page.getByLabel("Source page (1-based PDF viewer page)", { exact: true }).fill("2");
  await page.getByLabel("Source clause", { exact: true }).first().fill("2.1");
  await page.locator("form").filter({ has: page.getByRole("heading", { name: "New client guideline" }) })
    .screenshot({ path: testInfo.outputPath("guideline-source-citation.png") });
  await firstSourcePicker.selectOption("");
  await page.getByLabel("Effective from", { exact: true }).fill(synthetic.effectiveFrom);
  await page.getByLabel("Effective to", { exact: true }).fill(synthetic.effectiveTo);
  await page.getByLabel("Source document reference", { exact: true }).nth(0).fill(synthetic.ruleSource);
  await page.getByLabel("Source clause", { exact: true }).nth(0).fill("2.1");
  await page.getByRole("button", { name: "Add rule", exact: true }).click();
  const secondRule = page.getByRole("group", { name: "Rule 2" });
  await expect(secondRule).toBeVisible();
  await secondRule.locator("select").selectOption("BLOCKED_TASK_CODE");
  await page.getByLabel("Source document reference", { exact: true }).nth(1).fill(synthetic.ruleSource);
  await page.getByLabel("Source clause", { exact: true }).nth(1).fill(synthetic.blockedTaskClause);
  await page.getByLabel("Blocked task code", { exact: true }).fill(synthetic.blockedTask);
  const createPath = `${publicBackend}${preflight}/guidelines`;
  const rules = await browserPost<Guideline>(page, createPath,
    () => page.getByRole("button", { name: "Save guideline draft", exact: true }).click(), 201);
  expect(rules).toMatchObject({ status: "DRAFT", createdBy: editor.user.uid });

  const editorRow = page.getByRole("listitem").filter({ hasText: `${clientLabel} · v${rules.version}` });
  await expect(editorRow).toHaveCount(1);
  await expect(editorRow.getByText("Another authorised user must publish this draft.")).toBeVisible();
  await expect(editorRow.getByRole("button", { name: "Publish guideline", exact: true })).toHaveCount(0);
  const publishPath = `${preflight}/guidelines/${encodeURIComponent(rules.uid)}/publish`;
  await api("POST", publishPath, {}, [403]);

  const published = await test.step("Reviewer signs in and publishes the guideline", async () => {
    reviewerContext = await browser.newContext(localContextOptions);
    await restrictBrowserTo(reviewerContext, [app, publicBackend]);
    reviewerPage = await reviewerContext.newPage();
    reviewerPage.setDefaultTimeout(15_000);
    reviewerPage.setDefaultNavigationTimeout(25_000);
    await signInBrowser(reviewerPage, app, publicBackend, reviewerCredentials);
    await reviewerPage.goto(requireLocalUrl(app, "/commercial-billing?view=preflight"));
    await expect(reviewerPage.getByRole("heading", { name: "Client guidelines", exact: true })).toBeVisible();
    const reviewerRow = reviewerPage.getByRole("listitem").filter({ hasText: `${clientLabel} · v${rules.version}` });
    await expect(reviewerRow).toHaveCount(1);
    const publishButton = reviewerRow.getByRole("button", { name: "Publish guideline", exact: true });
    await expect(publishButton).toBeVisible();
    await expect(publishButton).toBeEnabled();
    const result = await browserPost<Guideline>(reviewerPage, `${publicBackend}${publishPath}`,
      () => publishButton.click());
    await expect(reviewerRow).toContainText("Published");
    await reviewerRow.screenshot({ path: testInfo.outputPath("guideline-published.png") });
    return result;
  });
  expect(published).toMatchObject({ uid: rules.uid, status: "PUBLISHED", createdBy: editor.user.uid,
    publishedBy: reviewer.user.uid });
  expect(Number.isFinite(Date.parse(published.publishedAt))).toBe(true);
  evidence.guideline = { uid: published.uid, status: published.status, version: published.version,
    createdBy: published.createdBy, publishedBy: published.publishedBy };
  return published;
});

const activated = await test.step("Complete Ratebook terms, agree, and independently activate the rates", async () => {
  const agreementPath = `${ratebook}/${encodeURIComponent(draft.agreementUid)}`;
  const detailUrl = requireLocalUrl(app, `/commercial-billing?view=ratebook&agreement=${encodeURIComponent(draft.agreementUid)}`);
  await page.goto(detailUrl);
  await page.getByRole("button", { name: "Edit proposed agreement", exact: true }).click();
  await page.getByLabel("External client number", { exact: true }).fill(synthetic.externalClientNumber);
  await page.getByLabel("Matter reference", { exact: true }).fill(synthetic.matterReference);
  await page.getByLabel("Effective from", { exact: true }).fill(synthetic.effectiveFrom);
  await page.getByLabel("Effective to", { exact: true }).fill(synthetic.effectiveTo);
  await page.getByRole("textbox", { name: "Grade rates", exact: true }).fill(
    Object.entries(synthetic.gradeRates).map(([grade, rate]) => `${grade}=${rate}`).join("\n"));
  await page.getByRole("textbox", { name: "Named rates", exact: true }).fill(
    Object.entries(synthetic.namedRates).map(([id, rate]) => `${id}=${rate}`).join("\n"));
  await page.getByRole("textbox", { name: "Approved timekeeper IDs", exact: true }).fill(synthetic.approvedTimekeepers.join("\n"));
  const updated = await browserRequest<Agreement>(page, `${publicBackend}${agreementPath}`, "PUT",
    () => page.getByRole("button", { name: "Save proposed agreement", exact: true }).click());
  expect(updated.status).toBe("PROPOSED");
  expect([...updated.approvedTimekeeperIds].sort()).toEqual([...synthetic.approvedTimekeepers].sort());
  const agreed = await browserPost<Agreement>(page, `${publicBackend}${agreementPath}/agree`,
    () => page.getByRole("button", { name: "Mark agreed", exact: true }).click());
  expect(agreed.status).toBe("AGREED");
  await expect(page.getByText("Another authorised user must confirm the rates are loaded.")).toBeVisible();
  await api("POST", `${agreementPath}/activate`, {}, [409]);

  if (!reviewerPage) throw new Error("The independent reviewer did not complete guideline publication.");
  await reviewerPage.goto(detailUrl);
  await reviewerPage.getByRole("checkbox", { name: /I confirm that these rates are loaded/i }).check();
  const active = await browserPost<Agreement>(reviewerPage, `${publicBackend}${agreementPath}/activate`,
    () => reviewerPage!.getByRole("button", { name: "Activate agreement" }).click());
  expect(active).toMatchObject({ status: "ACTIVE", publishedGuidelineAtActivation: true });
  expect(active.agreedBy).toBe(editor.user.uid);
  expect(active.activatedBy).toBe(reviewer.user.uid);
  expect(Number.isFinite(Date.parse(active.activatedAt))).toBe(true);
  const history = reviewerPage.getByRole("region", { name: "Ratebook agreement history" });
  await expect(history).toContainText("Imported from engagement");
  await expect(history).toContainText("Terms updated");
  await expect(history).toContainText("Agreed");
  await expect(history).toContainText("Activated");
  await expect(reviewerPage.getByRole("region", { name: "Ratebook agreement detail" }).getByText("Active", { exact: true })).toBeVisible();
  await reviewerPage.getByRole("region", { name: "Ratebook agreement detail" })
    .screenshot({ path: testInfo.outputPath("ratebook-active.png") });
  evidence.activation = { uid: active.agreementUid, status: active.status, distinctActors: true };
  return active;
});

    const upload = (revision: "draft" | "revised", previousCheckUid?: string, reference = invoiceReference, status = 201) =>
      api<CheckDetail>("POST", `${preflight}/checks`, { multipart: {
        invoiceReference: reference, clientProfileUid, matterReference: synthetic.matterReference, currency: synthetic.currency,
        ...(previousCheckUid ? { previousCheckUid } : {}),
        file: { name: `${revision}.csv`, mimeType: "text/csv", buffer: readFileSync(csvPath(revision)) },
      } }, [status]);

    const initial = await test.step("Check deterministic findings and deduplicated GBP exposure", async () => {
      await billingViews.getByRole("link", { name: "Preflight", exact: true }).click();
      await page.getByRole("button", { name: "Check draft invoice" }).click();
      await page.getByRole("combobox", { name: "Client profile", exact: true }).fill(clientProfileUid);
      await page.getByLabel("Invoice reference", { exact: true }).fill(invoiceReference);
      await page.getByLabel("Matter reference", { exact: true }).fill(synthetic.matterReference);
      await page.getByLabel("Invoice currency", { exact: true }).fill(synthetic.currency);
      await page.getByLabel("Invoice CSV", { exact: true }).setInputFiles(csvPath("draft"));
      const checked = await browserPost<CheckDetail>(page, `${publicBackend}${preflight}/checks`,
        () => page.getByRole("button", { name: "Run invoice check" }).click(), 201);
      const agreementRef = { uid: activated.agreementUid, version: activated.version };
      const guidelineRef = { uid: guideline.uid, version: guideline.version };
      expect(checked.check).toMatchObject({ verdict: "HOLD", revision: 1, latest: true,
        agreements: [agreementRef], guidelines: [guidelineRef] });
      verifyAmounts(checked, "draft");
      expect(checked.findings).toHaveLength(3);
      expect(checked.findings).toEqual(expect.arrayContaining([
        expect.objectContaining({ code: "AGREED_RATE_EXCEEDED", lineReference: "QA-011", owner: "BILLING",
          agreement: agreementRef, expectedRate: 360, actualRate: 420, exposureAmount: 210 }),
        expect.objectContaining({ code: "TIMEKEEPER_NOT_APPROVED", lineReference: "QA-012" }),
        expect.objectContaining({ code: "TASK_CODE_BLOCKED", lineReference: "QA-012", guideline: guidelineRef,
          sourceDocumentReference: synthetic.ruleSource, sourceClause: synthetic.blockedTaskClause }),
      ]));
      expect(checked.findings.every((finding) => finding.lineNumber > 0 && finding.suggestedAction.trim())).toBe(true);
      expect(checked.findings.filter((finding) => finding.lineReference === "QA-012")
        .reduce((sum, finding) => sum + pence(finding.exposureAmount), 0)).toBe(synthetic.draft.unsupportedLineInPence);
      expect(Object.values(checked.check.exposure.byIssue).reduce((sum, amount) => sum + pence(amount), 0))
        .toBe(synthetic.draft.exposureInPence);
      await expect(invoiceDetail.getByRole("heading", { name: `${invoiceReference} · revision 1` })).toBeVisible();
      await expect(invoiceDetail.getByText("Hold", { exact: true }).first()).toBeVisible();
      await expect(invoiceDetail).toContainText(`Source ${synthetic.ruleSource} · ${synthetic.blockedTaskClause}`);
      await expect(invoiceDetail).toContainText("£1,010.00");
      const fresh = await upload("draft", undefined, `${invoiceReference}-REPEAT`);
      expect(fresh.check.uid).not.toBe(checked.check.uid);
      expect(fresh.check.verdict).toBe(checked.check.verdict);
      expect(fresh.check.exposure).toEqual(checked.check.exposure);
      expect(fresh.findings).toEqual(checked.findings);
      await invoiceDetail.screenshot({ path: testInfo.outputPath("preflight-hold.png") });
      evidence.initial = { uid: checked.check.uid, verdict: checked.check.verdict, invoiceAmount: checked.check.invoiceAmount,
        exposure: checked.check.exposure,
        findingCodes: checked.findings.map(({ code }) => code), independentReplayMatched: true };
      return checked;
    });

    const revised = await test.step("Check the correction and keep the first run in history", async () => {
      await invoiceDetail.getByRole("button", { name: "Upload corrected revision" }).click();
      await expect(invoiceDetail.getByLabel("Matter reference", { exact: true })).toHaveValue(synthetic.matterReference);
      await invoiceDetail.getByLabel("Invoice CSV", { exact: true }).setInputFiles(csvPath("revised"));
      const corrected = await browserPost<CheckDetail>(page, `${publicBackend}${preflight}/checks`,
        () => invoiceDetail.getByRole("button", { name: "Run revision check" }).click(), 201);
      expect(corrected.check).toMatchObject({ verdict: "READY", revision: 2, latest: true,
        invoiceUid: initial.check.invoiceUid, previousCheckUid: initial.check.uid });
      verifyAmounts(corrected, "revised");
      expect(corrected.findings).toEqual([]);
      expect(corrected.outcomes).toEqual([]);
      await expect(invoiceDetail.getByText("Ready", { exact: true })).toBeVisible();
      const retry = await upload("revised", initial.check.uid, invoiceReference, 200);
      expect(retry.check.uid).toBe(corrected.check.uid);
      await upload("draft", initial.check.uid, invoiceReference, 409);
      const prior = await api<CheckDetail>("GET", `${preflight}/checks/${encodeURIComponent(initial.check.uid)}`);
      expect(prior.check).toMatchObject({ latest: false, verdict: "HOLD", revision: 1, exposure: initial.check.exposure });
      expect(prior.findings).toEqual(initial.findings);
      const feedback = await api<{ items: CheckDetail["check"][] }>("GET",
        `${preflight}/checks?agreementUid=${encodeURIComponent(activated.agreementUid)}`);
      expect(feedback.items.map(({ uid }) => uid)).toEqual(expect.arrayContaining([initial.check.uid, corrected.check.uid]));
      evidence.revised = { uid: corrected.check.uid, verdict: corrected.check.verdict,
        invoiceAmount: corrected.check.invoiceAmount, initialRetained: true, staleRevisionRejected: true };
      return corrected;
    });

    await test.step("Record and replay manual invoice outcomes", async () => {
      const detailPath = `${preflight}/checks/${encodeURIComponent(revised.check.uid)}`;
      const submitted = { type: "SUBMITTED", occurredOn: "2026-11-18" };
      const accepted = { type: "ACCEPTED", occurredOn: "2026-11-19" };
      const submission = await api<Outcome>("POST", `${detailPath}/outcomes`, { data: submitted }, [201]);
      await invoiceDetail.getByRole("button", { name: "Record outcome" }).click();
      await invoiceDetail.getByRole("combobox", { name: "Outcome", exact: true }).selectOption(accepted.type);
      await invoiceDetail.locator('input[type="date"]').fill(accepted.occurredOn);
      // One "Record outcome" control: the invoice ledger's form, which posts ledger events.
      const ledgerEventsPath = `${preflight}/invoices/${encodeURIComponent(revised.check.invoiceUid)}/ledger-events`;
      const acceptance = await browserPost<Outcome>(page, `${publicBackend}${ledgerEventsPath}`,
        () => invoiceDetail.getByRole("button", { name: "Save outcome" }).click(), 201);
      expect(acceptance).toMatchObject({ ...accepted, checkUid: revised.check.uid, source: "MANUAL", currency: synthetic.currency });
      expect(acceptance.recordedBy).toBe(editor.user.uid);
      expect(Number.isFinite(Date.parse(acceptance.recordedAt))).toBe(true);
      const replay = await api<Outcome>("POST", ledgerEventsPath, { data: { ...accepted, checkUid: revised.check.uid, sourceNamespace: "MANUAL" } });
      expect(replay.uid).toBe(acceptance.uid);
      const persisted = await api<CheckDetail>("GET", detailPath);
      expect(persisted.check).toMatchObject({ verdict: "READY", exposure: revised.check.exposure });
      expect(persisted.outcomes.map(({ uid }) => uid).sort()).toEqual([submission.uid, acceptance.uid].sort());
      await expect(invoiceDetail.getByText("Accepted", { exact: true })).toBeVisible();
      await invoiceDetail.screenshot({ path: testInfo.outputPath("preflight-accepted.png") });
      evidence.outcomes = persisted.outcomes.map(({ type, occurredOn, source, checkUid }) => ({ type, occurredOn, source, checkUid }));
    });

    await test.step("Verify persisted records in the local firm workspace", async () => {
      await invoiceDetail.getByRole("button", { name: "Open previous revision" }).click();
      await expect(invoiceDetail.getByRole("heading", { name: `${invoiceReference} · revision 1` })).toBeVisible();
      await expect(invoiceDetail.getByText("Hold", { exact: true }).first()).toBeVisible();
      await expect(invoiceDetail).toContainText("£1,010.00");
      await billingViews.getByRole("link", { name: "Ratebook", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Ratebook agreements", exact: true })).toBeVisible();
      const agreementRow = page.getByRole("row").filter({ hasText: synthetic.matterReference });
      await expect(agreementRow).toContainText("Active");
      await agreementRow.getByRole("link").click();
      await page.getByRole("link", { name: "View related invoice checks" }).click();
      await expect(page.getByText("Showing checks that selected this agreement.")).toBeVisible();
      await expect(page.getByRole("button", { name: `${invoiceReference} · rev 2` })).toBeVisible();
      await page.getByLabel("Include earlier revisions").check();
      await expect(page.getByRole("button", { name: `${invoiceReference} · rev 1` })).toBeVisible();
      await page.getByRole("link", { name: "Show all checks" }).click();
      await expect(page.getByText("Showing checks that selected this agreement.")).toHaveCount(0);
      evidence.browser = { localSignIn: true, ratebookVisible: true, revisedInvoiceVisible: true, agreementFeedbackVisible: true };
    });
  } finally {
    await reviewerContext?.close().catch(() => undefined);
    await transport.dispose();
    const path = testInfo.outputPath("ratebook-preflight-outcomes.json");
    writeFileSync(path, JSON.stringify(evidence, null, 2));
    await testInfo.attach("ratebook-preflight-outcomes", { path, contentType: "application/json" });
    console.log(`Ratebook and Preflight QA evidence written to ${path}`);
  }
});
