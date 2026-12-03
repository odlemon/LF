# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ratebook-preflight\guideline-source-ui.spec.ts >> invoice findings show citation provenance and download the cited PDF @guideline-source-ui
- Location: tests\e2e\ratebook-preflight\guideline-source-ui.spec.ts:219:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('listitem').filter({ hasText: 'The client requires a matter reference on every invoice.' }).getByText('Quote found in PDF text', { exact: true })
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByRole('listitem').filter({ hasText: 'The client requires a matter reference on every invoice.' }).getByText('Quote found in PDF text', { exact: true }) with timeout 5000ms
  - waiting for getByRole('listitem').filter({ hasText: 'The client requires a matter reference on every invoice.' }).getByText('Quote found in PDF text', { exact: true })

```

```yaml
- alert
- main:
  - paragraph: Something went wrong
  - heading "We hit a problem on our side." [level=1]
  - paragraph: Your work is safe. This was a fault in the application, not in anything you did — try again, and if it keeps happening tell us and we will look at it directly.
  - button "Try again"
  - link "Back to safety":
    - /url: /
```

# Test source

```ts
  295 |         await route.fulfill({ status: 200, contentType: "application/pdf", body: sourcePdf });
  296 |       } else if (url.pathname.endsWith("/preflight/guidelines")) {
  297 |         await route.fulfill({ status: 200, contentType: "application/json", json: [] });
  298 |       } else if (url.pathname.endsWith("/preflight/summary")) {
  299 |         await route.fulfill({ status: 200, contentType: "application/json", json: {
  300 |           invoicesChecked: 1, checksRun: 1, currentHolds: 1, currentReviews: 0,
  301 |           currentReady: 0, invoicesAccepted: 0, invoicesRejected: 0, invoicesWithPayments: 0,
  302 |         } });
  303 |       } else if (url.pathname.endsWith("/preflight/checks") && method === "GET") {
  304 |         const visibleCheck = revisionTwoVisible ? revisionTwo : check;
  305 |         await route.fulfill({ status: 200, contentType: "application/json", json: { items: [visibleCheck], limit: 25, offset: 0, total: 1 } });
  306 |       } else if (url.pathname.endsWith("/preflight/reviewers") && method === "GET") {
  307 |         await route.fulfill({ status: 200, contentType: "application/json", json: [{ uid: "qa-partner-001", displayName: "Jordan Partner" }] });
  308 |       } else if (/\/preflight\/checks\/[^/]+\/manual-review-requests$/.test(url.pathname) && method === "POST") {
  309 |         const submitted = route.request().postDataJSON() as Record<string, unknown>;
  310 |         submittedManualReviewRequests.push(submitted);
  311 |         manualReviewEvents.push({
  312 |           uid: "qa-manual-request-001", ruleUid: submitted.ruleUid, type: "REQUESTED",
  313 |           requestUid: "qa-manual-request-001", reviewerUid: submitted.reviewerUid, reviewerName: "Jordan Partner",
  314 |           reason: submitted.reason, nextAction: null, recordedBy: "qa-user-001", recordedByName: "QA Biller", recordedAt: "2026-11-26T02:00:00Z",
  315 |         });
  316 |         await route.fulfill({ status: 200, contentType: "application/json", json: {
  317 |           check, lines: [], findings: [finding, manualFinding], outcomes: recordedPayments,
  318 |           effectiveVerdict: "HOLD", manualReviewEvents,
  319 |         } });
  320 |       } else if (/\/preflight\/checks\/[^/]+\/manual-review-requests\/[^/]+\/decision$/.test(url.pathname) && method === "POST") {
  321 |         const submitted = route.request().postDataJSON() as Record<string, unknown>;
  322 |         submittedManualReviewDecisions.push(submitted);
  323 |         manualReviewEvents.push({
  324 |           uid: "qa-manual-decision-001", ruleUid: manualFinding.ruleUid, type: submitted.decision,
  325 |           requestUid: "qa-manual-request-001", reviewerUid: "qa-partner-001", reviewerName: "Jordan Partner",
  326 |           reason: submitted.reason, nextAction: submitted.nextAction, recordedBy: "qa-partner-001", recordedByName: "Jordan Partner", recordedAt: "2026-11-26T02:15:00Z",
  327 |         });
  328 |         await route.fulfill({ status: 200, contentType: "application/json", json: {
  329 |           check, lines: [], findings: [finding, manualFinding], outcomes: recordedPayments,
  330 |           effectiveVerdict: "HOLD", manualReviewEvents,
  331 |         } });
  332 |       } else if (method === "GET" && /\/preflight\/invoices\/[^/]+\/ledger$/.test(url.pathname)) {
  333 |         const paid = recordedPayments.reduce((total, payment) => total + Number(payment.amount ?? 0), 0);
  334 |         await route.fulfill({ status: 200, contentType: "application/json", json: {
  335 |           invoice: { uid: "qa-invoice-001", invoiceReference: "INV-QA-002", currency: "GBP", clientProfileUid: "qa-client-001", clientName: null },
  336 |           events: recordedPayments,
  337 |           revisions: [
  338 |             { checkUid: check.uid, revision: 1, latest: !revisionTwoVisible, receivedAt: "2026-11-25T10:00:00Z", invoiceAmount: 1000, matterReference: null, entityProfileUid: null, agreements: [] },
  339 |             ...(revisionTwoVisible ? [{ checkUid: revisionTwo.uid, revision: 2, latest: true, receivedAt: "2026-11-26T10:00:00Z", invoiceAmount: 1000, matterReference: null, entityProfileUid: null, agreements: [] }] : []),
  340 |           ],
  341 |           reconciliation: { currency: "GBP", billed: 1000, billedCheckUid: check.uid, reduced: 0, accepted: null, expected: 1000,
  342 |             received: paid, reversed: 0, refunded: 0, paidNet: paid, realizedPaid: null, balance: 1000 - paid,
  343 |             status: paid > 0 ? "PARTIALLY_PAID" : "UNSUBMITTED", realizationLabel: "UNVERIFIED", reasons: [] },
  344 |         } });
  345 |       } else if (/\/preflight\/invoices\/[^/]+\/ledger-events$/.test(url.pathname) && method === "POST") {
  346 |         const submittedPayment = route.request().postDataJSON() as Record<string, unknown>;
  347 |         const submittedCheckUid = String(submittedPayment.checkUid ?? "");
  348 |         submittedPaymentCheckUids.push(submittedCheckUid);
  349 |         submittedPayments.push(submittedPayment);
  350 |         const existingPayment = recordedPayments.find((payment) => payment.idempotencyKey === submittedPayment.idempotencyKey);
  351 |         if (existingPayment) {
  352 |           await route.fulfill({ status: 200, contentType: "application/json", json: existingPayment });
  353 |           return;
  354 |         }
  355 |         const recordedPayment = {
  356 |           uid: `qa-payment-event-${recordedPayments.length + 1}`, checkRevision: submittedCheckUid === revisionTwo.uid ? 2 : 1,
  357 |           settledAmountInvoiceCurrency: null, fxRate: null, fxRateSource: null, fxRateDate: null, reversesEventUid: null,
  358 |           reasonCode: null, reasonText: null, reductionKind: null, sourceSystem: null, sourceTransactionId: null,
  359 |           sourceReference: null, observedAt: null, importRunId: null, allocation: null,
  360 |           ...submittedPayment, checkUid: submittedCheckUid, amount: Number(submittedPayment.amount),
  361 |           currency: "GBP", source: "MANUAL", recordedBy: "qa-user-001", recordedAt: "2026-11-26T02:00:00Z",
  362 |         };
  363 |         recordedPayments.push(recordedPayment);
  364 |         if (loseFirstPaymentResponse) {
  365 |           loseFirstPaymentResponse = false;
  366 |           revisionTwoVisible = true;
  367 |           await route.fulfill({ status: 503, contentType: "application/json", json: { message: "Temporary response loss" } });
  368 |           return;
  369 |         }
  370 |         await route.fulfill({ status: 201, contentType: "application/json", json: recordedPayment });
  371 |       } else if (method === "GET" && /\/preflight\/checks\/[^/]+$/.test(url.pathname)) {
  372 |         const selectedCheckUid = url.pathname.match(/\/preflight\/checks\/([^/]+)$/)?.[1];
  373 |         const selectedCheck = selectedCheckUid === revisionTwo.uid ? revisionTwo : check;
  374 |         await route.fulfill({ status: 200, contentType: "application/json", json: {
  375 |           check: selectedCheck, lines: [], findings: [finding, manualFinding], outcomes: recordedPayments,
  376 |           effectiveVerdict: "HOLD", manualReviewEvents: selectedCheck.uid === check.uid ? manualReviewEvents : [],
  377 |         } });
  378 |       } else if (url.pathname.includes("/clients")) {
  379 |         await route.fulfill({ status: 200, contentType: "application/json", json: [] });
  380 |       } else {
  381 |         await route.fulfill({ status: 200, contentType: "application/json", json: [] });
  382 |       }
  383 |       return;
  384 |     }
  385 |     if (url.origin === appOrigin) {
  386 |       await route.continue();
  387 |       return;
  388 |     }
  389 |     await route.abort();
  390 |   });
  391 | 
  392 |   await page.goto(`${app}/commercial-billing?view=preflight`);
  393 |   await page.getByRole("button", { name: "INV-QA-002", exact: true }).click();
  394 |   const findingRow = page.getByRole("listitem").filter({ hasText: sourceExcerpt });
> 395 |   await expect(findingRow.getByText("Quote found in PDF text", { exact: true })).toBeVisible();
      |                                                                                  ^ Error: expect(locator).toBeVisible() failed
  396 |   await expect(findingRow.getByText(sourceExcerpt)).toBeVisible();
  397 |   await findingRow.getByRole("button", { name: "Review cited PDF page", exact: true }).click();
  398 |   const sourcePage = findingRow.getByRole("img", { name: "PDF viewer page 2 from outside-counsel-guidelines.pdf", exact: true });
  399 |   await expect(sourcePage).toBeVisible();
  400 |   await expect(sourcePage).toHaveJSProperty("naturalWidth", 720);
  401 |   await findingRow.screenshot({ path: testInfo.outputPath("guideline-finding-source.png"), animations: "disabled" });
  402 |   const manualFindingRow = page.getByRole("listitem").filter({ hasText: manualFinding.message });
  403 |   await manualFindingRow.getByLabel("Assign partner reviewer", { exact: true }).selectOption("qa-partner-001");
  404 |   await manualFindingRow.getByLabel("Context for the partner", { exact: true }).fill("Please check whether the invoice includes the client's required approval.");
  405 |   const requestResponse = page.waitForResponse((response) => response.url().includes("/preflight/checks/qa-check-001/manual-review-requests") && response.request().method() === "POST");
  406 |   await manualFindingRow.getByRole("button", { name: "Send for partner review", exact: true }).click();
  407 |   await requestResponse;
  408 |   expect(submittedManualReviewRequests).toEqual([{
  409 |     ruleUid: "qa-manual-rule-001", reviewerUid: "qa-partner-001",
  410 |     reason: "Please check whether the invoice includes the client's required approval.",
  411 |   }]);
  412 |   await expect(manualFindingRow.getByRole("status")).toContainText("Partner review requested · assigned to Jordan Partner");
  413 |   await expect(manualFindingRow.getByText("Awaiting the assigned partner. Only that reviewer can decide this request.")).toBeVisible();
  414 |   await expect(manualFindingRow.getByRole("button", { name: "Record partner decision", exact: true })).toHaveCount(0);
  415 | 
  416 |   partnerReviewMode = true;
  417 |   await page.reload();
  418 |   await page.getByRole("button", { name: "INV-QA-002", exact: true }).click();
  419 |   const partnerFindingRow = page.getByRole("listitem").filter({ hasText: manualFinding.message });
  420 |   await partnerFindingRow.getByLabel("Reason for this decision", { exact: true }).fill("The invoice record confirms that the required approval was obtained.");
  421 |   const decisionResponse = page.waitForResponse((response) => response.url().includes("/manual-review-requests/qa-manual-request-001/decision") && response.request().method() === "POST");
  422 |   await partnerFindingRow.getByRole("button", { name: "Record partner decision", exact: true }).click();
  423 |   await decisionResponse;
  424 |   expect(submittedManualReviewDecisions).toEqual([{
  425 |     decision: "VERIFIED_COMPLIANT", reason: "The invoice record confirms that the required approval was obtained.", nextAction: null,
  426 |   }]);
  427 |   await expect(partnerFindingRow.getByRole("status")).toContainText("Verified compliant by Jordan Partner");
  428 |   await expect(page.getByRole("region", { name: "Effective invoice status" })).toContainText("Hold");
  429 |   await expect(partnerFindingRow.getByRole("list", { name: "Manual review history" })).toContainText("Review requested from Jordan Partner");
  430 |   await expect(partnerFindingRow.getByRole("list", { name: "Manual review history" })).toContainText("Verified compliant · Jordan Partner");
  431 |   await partnerFindingRow.screenshot({ path: testInfo.outputPath("manual-guideline-partner-review-history.png"), animations: "disabled" });
  432 |   partnerReviewMode = false;
  433 |   await page.reload();
  434 |   await page.getByRole("button", { name: "INV-QA-002", exact: true }).click();
  435 |   const downloadReady = page.waitForEvent("download");
  436 |   await findingRow.getByRole("button", { name: "Download cited PDF", exact: true }).click();
  437 |   const download = await downloadReady;
  438 |   expect(download.suggestedFilename()).toBe(sourceDocument.originalFileName);
  439 | 
  440 |   await page.getByRole("button", { name: "Record outcome", exact: true }).click();
  441 |   const outcomeForm = page.getByRole("button", { name: "Save outcome", exact: true }).locator("xpath=ancestor::form");
  442 |   await outcomeForm.getByRole("combobox", { name: "Outcome", exact: true }).selectOption("PAYMENT_RECEIVED");
  443 |   await outcomeForm.locator('input[name="occurredOn"]').fill("2026-11-26");
  444 |   await outcomeForm.locator('input[name="amount"]').fill("100.25");
  445 |   const lostResponse = page.waitForResponse((response) => response.url().includes("/preflight/invoices/qa-invoice-001/ledger-events") && response.status() === 503);
  446 |   await outcomeForm.getByRole("button", { name: "Save outcome", exact: true }).click();
  447 |   await lostResponse;
  448 |   await expect.poll(() => submittedPayments[0]).toMatchObject({
  449 |     type: "PAYMENT_RECEIVED", occurredOn: "2026-11-26", amount: "100.25", currency: "GBP",
  450 |     idempotencyKey: expect.stringMatching(/^[0-9a-f-]{36}$/i),
  451 |   });
  452 |   const firstIdempotencyKey = String(submittedPayments[0].idempotencyKey);
  453 |   await page.reload();
  454 |   await page.getByRole("button", { name: "INV-QA-002", exact: true }).click();
  455 |   await page.getByRole("button", { name: "Record outcome", exact: true }).click();
  456 |   const retryForm = page.getByRole("button", { name: "Save outcome", exact: true }).locator("xpath=ancestor::form");
  457 |   await expect(retryForm.locator('input[name="occurredOn"]')).toHaveValue("2026-11-26");
  458 |   await expect(retryForm.locator('input[name="amount"]')).toHaveValue("100.25");
  459 |   await retryForm.getByRole("button", { name: "Save outcome", exact: true }).click();
  460 |   await expect.poll(() => submittedPayments).toHaveLength(2);
  461 |   expect(submittedPaymentCheckUids).toEqual(["qa-check-001", "qa-check-002"]);
  462 |   expect(submittedPayments[1].idempotencyKey).toBe(firstIdempotencyKey);
  463 | 
  464 |   await page.getByRole("button", { name: "Record outcome", exact: true }).click();
  465 |   const secondOutcomeForm = page.getByRole("button", { name: "Save outcome", exact: true }).locator("xpath=ancestor::form");
  466 |   await secondOutcomeForm.getByRole("combobox", { name: "Outcome", exact: true }).selectOption("PAYMENT_RECEIVED");
  467 |   await secondOutcomeForm.locator('input[name="occurredOn"]').fill("2026-11-26");
  468 |   await secondOutcomeForm.locator('input[name="amount"]').fill("100.25");
  469 |   await secondOutcomeForm.getByRole("button", { name: "Save outcome", exact: true }).click();
  470 |   await expect.poll(() => submittedPayments).toHaveLength(3);
  471 |   expect(submittedPayments[2].idempotencyKey).not.toBe(firstIdempotencyKey);
  472 |   await expect(page.getByRole("region", { name: "Invoice ledger" })).toContainText("200.50");
  473 |   await page.getByRole("region", { name: "Invoice check detail" })
  474 |     .screenshot({ path: testInfo.outputPath("payment-outcome-received.png"), animations: "disabled" });
  475 | });
  476 | 
```