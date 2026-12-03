# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ratebook-preflight\guideline-source-ui.spec.ts >> invoice findings show citation provenance and download the cited PDF @guideline-source-ui
- Location: tests\e2e\ratebook-preflight\guideline-source-ui.spec.ts:219:1

# Error details

```
Test timeout of 45000ms exceeded.
```

```
Error: locator.click: Test timeout of 45000ms exceeded.
Call log:
  - waiting for getByRole('option').filter({ hasText: 'Jordan Partner' }).first()

```

# Page snapshot

```yaml
- generic [ref=e1]:
  - button "Open Next.js Dev Tools" [ref=e7] [cursor=pointer]
  - alert [ref=e11]
  - generic [ref=e12]:
    - complementary [ref=e13]:
      - generic [ref=e14]:
        - link "Lysp home" [ref=e15] [cursor=pointer]:
          - /url: /dashboard
          - img "Lysp" [ref=e17]
        - button "Collapse sidebar" [ref=e18] [cursor=pointer]
      - navigation [ref=e21]:
        - generic [ref=e22]:
          - link "Dashboard" [ref=e23] [cursor=pointer]:
            - /url: /dashboard
          - link "Pricing Requests" [ref=e27] [cursor=pointer]:
            - /url: /pricing-requests
          - link "Approvals" [ref=e31] [cursor=pointer]:
            - /url: /approvals
          - link "Negotiations" [ref=e35] [cursor=pointer]:
            - /url: /negotiations
          - link "Analytics" [ref=e39] [cursor=pointer]:
            - /url: /analytics
          - link "Clients" [ref=e43] [cursor=pointer]:
            - /url: /clients
          - link "Commercial Billing" [ref=e47] [cursor=pointer]:
            - /url: /commercial-billing
          - link "Matter View" [ref=e51] [cursor=pointer]:
            - /url: /commercial-billing/matters
          - link "Billing Controls" [ref=e55] [cursor=pointer]:
            - /url: /commercial-billing/controls
        - generic [ref=e59]:
          - button "Settings" [ref=e60] [cursor=pointer]
          - generic [ref=e64]:
            - generic [ref=e65]:
              - generic [ref=e66]: Firm Setup
              - link "Firm Profile" [ref=e67] [cursor=pointer]:
                - /url: /settings/firm
              - link "Practice Areas" [ref=e71] [cursor=pointer]:
                - /url: /settings/practice-areas
              - link "Fee Earner Levels" [ref=e75] [cursor=pointer]:
                - /url: /settings/fee-earner-levels
              - link "Rate Cards" [ref=e79] [cursor=pointer]:
                - /url: /settings/rate-cards
              - link "FX Rates" [ref=e85] [cursor=pointer]:
                - /url: /settings/fx-rates
              - link "Approval Matrix" [ref=e89] [cursor=pointer]:
                - /url: /settings/approval-matrix
              - link "Guardrails" [ref=e93] [cursor=pointer]:
                - /url: /settings/guardrails
            - generic [ref=e97]:
              - generic [ref=e98]: Discounts
              - link "Volume Discounts" [ref=e99] [cursor=pointer]:
                - /url: /settings/volume-discounts
            - generic [ref=e103]:
              - generic [ref=e104]: Data & AI
              - link "Data Warehouse" [ref=e105] [cursor=pointer]:
                - /url: /settings/data-room
              - link "PMS Connectors" [ref=e111] [cursor=pointer]:
                - /url: /settings/data-room/pms-connectors
              - link "AI Configuration" [ref=e115] [cursor=pointer]:
                - /url: /settings/ai-config
              - link "Usage & Retention" [ref=e120] [cursor=pointer]:
                - /url: /settings/billing-governance
            - generic [ref=e124]:
              - generic [ref=e125]: Access & Security
              - link "Users" [ref=e126] [cursor=pointer]:
                - /url: /settings/users
              - link "Roles" [ref=e130] [cursor=pointer]:
                - /url: /settings/roles
              - link "SSO Admin" [ref=e134] [cursor=pointer]:
                - /url: /settings/sso
              - link "Client Access Lists" [ref=e138] [cursor=pointer]:
                - /url: /settings/client-access
        - generic [ref=e142]:
          - generic [ref=e143]: Audit
          - link "Audit Trail" [ref=e144] [cursor=pointer]:
            - /url: /audit-trail
    - generic [ref=e149]:
      - banner [ref=e150]:
        - heading "Commercial Billing" [level=2] [ref=e152]
        - generic [ref=e153]:
          - button "Switch to dark mode" [ref=e154] [cursor=pointer]
          - button "Notifications" [ref=e158] [cursor=pointer]
          - button "QB QA Biller Firm Admin" [ref=e162] [cursor=pointer]:
            - generic [ref=e163]: QB
            - generic [ref=e164]:
              - generic [ref=e165]: QA Biller
              - generic [ref=e166]: Firm Admin
      - main [ref=e169]:
        - generic [ref=e170]:
          - generic [ref=e171]:
            - heading "Commercial Billing" [level=1] [ref=e172]
            - paragraph [ref=e173]: Manage agreed rates and review draft invoices before submission.
          - navigation "Commercial Billing views" [ref=e174]:
            - link "Preflight" [ref=e175] [cursor=pointer]:
              - /url: /commercial-billing?view=preflight
            - link "Invoices" [ref=e176] [cursor=pointer]:
              - /url: /commercial-billing?view=invoices
            - link "Approvals needed" [ref=e177] [cursor=pointer]:
              - /url: /commercial-billing?view=approvals
            - link "Reports" [ref=e178] [cursor=pointer]:
              - /url: /commercial-billing?view=reports
          - generic [ref=e179]:
            - region "Preflight overview" [ref=e180]:
              - generic [ref=e182]:
                - heading "Preflight overview" [level=2] [ref=e183]
                - paragraph [ref=e184]: All-time firm totals. Current verdicts use the latest check per invoice.
              - generic [ref=e185]:
                - generic [ref=e186]:
                  - heading "Activity" [level=3] [ref=e187]
                  - generic [ref=e188]:
                    - generic [ref=e189]:
                      - term [ref=e190]: Invoices checked
                      - definition [ref=e191]: "1"
                    - generic [ref=e192]:
                      - term [ref=e193]: Checks run, including revisions
                      - definition [ref=e194]: "1"
                - generic [ref=e195]:
                  - heading "Current check verdicts" [level=3] [ref=e196]
                  - generic [ref=e197]:
                    - generic [ref=e198]:
                      - term [ref=e199]: Hold
                      - definition [ref=e200]: "1"
                    - generic [ref=e201]:
                      - term [ref=e202]: Review
                      - definition [ref=e203]: "0"
                    - generic [ref=e204]:
                      - term [ref=e205]: Ready
                      - definition [ref=e206]: "0"
                - generic [ref=e207]:
                  - heading "Recorded invoice outcomes" [level=3] [ref=e208]
                  - generic [ref=e209]:
                    - generic [ref=e210]:
                      - term [ref=e211]: Invoices accepted
                      - definition [ref=e212]: "0"
                    - generic [ref=e213]:
                      - term [ref=e214]: Invoices rejected
                      - definition [ref=e215]: "0"
                    - generic [ref=e216]:
                      - term [ref=e217]: Invoices with payments recorded
                      - definition [ref=e218]: "0"
              - paragraph [ref=e219]: Outcome counts reflect recorded events on any revision. A payment record may be partial and does not by itself mean the invoice is fully paid.
            - region "Data health" [ref=e220]:
              - generic [ref=e221]:
                - generic [ref=e222]:
                  - heading "Data health" [level=2] [ref=e223]
                  - paragraph [ref=e224]: How many invoices were fully checked, and what is stopping the rest.
                - button "Show data health" [ref=e226] [cursor=pointer]
            - generic [ref=e227]:
              - generic [ref=e228]:
                - heading "Invoice checks" [level=2] [ref=e230]
                - generic [ref=e231]:
                  - generic [ref=e232] [cursor=pointer]:
                    - checkbox "Include earlier revisions" [ref=e233]
                    - text: Include earlier revisions
                  - button "Check a batch" [ref=e234] [cursor=pointer]
                  - button "Check draft invoice" [ref=e235] [cursor=pointer]
              - table [ref=e238]:
                - rowgroup [ref=e239]:
                  - row [ref=e240]:
                    - columnheader "Invoice" [ref=e241]
                    - columnheader "Client" [ref=e242]
                    - columnheader "Billing route" [ref=e243]
                    - columnheader "Verdict" [ref=e244]
                    - columnheader "Potential exposure" [ref=e245]
                    - columnheader "Recorded outcomes" [ref=e246]
                - rowgroup [ref=e247]:
                  - row [ref=e248]:
                    - cell "INV-QA-002 Revision 1" [ref=e249]:
                      - button "INV-QA-002" [pressed] [ref=e250] [cursor=pointer]
                      - generic [ref=e251]: Revision 1
                    - cell "client-qa-001" [ref=e252]
                    - cell "Not recorded" [ref=e253]
                    - cell "Hold" [ref=e254]
                    - cell "£120.00" [ref=e257]
                    - cell "—" [ref=e258]
              - region "Recent batches" [ref=e259]:
                - heading [level=3] [ref=e260]:
                  - button "Recent batches" [ref=e261] [cursor=pointer]
            - dialog "Invoice check" [ref=e266]:
              - generic [ref=e267]:
                - heading "Invoice check" [level=2] [ref=e269]
                - button "Close Invoice check" [ref=e270] [cursor=pointer]
              - region "Invoice check detail" [ref=e274]:
                - generic [ref=e275]:
                  - generic [ref=e276]:
                    - generic [ref=e277]:
                      - paragraph [ref=e278]: Invoice check
                      - heading "INV-QA-002 · revision 1" [level=2] [ref=e279]
                      - paragraph [ref=e280]: 1 line · £120.00
                    - button "Upload corrected revision" [ref=e282] [cursor=pointer]
                  - region "Effective invoice status" [ref=e283]:
                    - generic [ref=e284]:
                      - generic [ref=e285]: Effective invoice status
                      - generic [ref=e286]: Hold
                    - paragraph [ref=e287]: "Automated result: Hold · Verified partner decisions resolve only their matching manual finding."
                  - generic [ref=e288]:
                    - generic [ref=e289]:
                      - term [ref=e290]: Client
                      - definition [ref=e291]:
                        - generic [ref=e292]: client-qa-001
                    - generic [ref=e293]:
                      - term [ref=e294]: Submitted matter reference
                      - definition [ref=e295]: Not provided
                - generic [ref=e296]:
                  - heading [level=3] [ref=e299]:
                    - button "Findings (1)" [expanded] [ref=e300] [cursor=pointer]
                  - generic [ref=e304]:
                    - generic [ref=e305]:
                      - heading "Potential exposure · £120.00" [level=4] [ref=e306]
                      - list [ref=e307]:
                        - listitem [ref=e308]: Matter reference required · £120.00
                    - paragraph [ref=e309]: Checked before pack versions were recorded.
                    - paragraph [ref=e310]: Narrative excerpts of up to 80 characters are kept only in narrative findings (block billing, vague narrative, internal activity and several attendees). No other finding stores narrative text.
                    - list [ref=e311]:
                      - listitem [ref=e312]:
                        - generic [ref=e313]:
                          - generic [ref=e314]: Hold
                          - generic [ref=e315]:
                            - paragraph [ref=e316]:
                              - strong [ref=e317]: A matter reference is required.
                            - paragraph [ref=e318]: Line L1 · file row 1 · Owner Client relations
                            - paragraph [ref=e319]: "Next action: Add the matter reference."
                        - generic [ref=e320]:
                          - generic [ref=e321]: Risk £120.00
                          - generic [ref=e322]: Guideline v1
                        - generic [ref=e323]:
                          - generic [ref=e324]:
                            - paragraph [ref=e325]: Source outside-counsel-guidelines.pdf · PDF viewer page 2 · § 4.2
                            - generic [ref=e326]: Quote found in PDF text
                          - generic [ref=e327]:
                            - generic [ref=e328]:
                              - generic [ref=e329]:
                                - heading "Source review" [level=4] [ref=e330]
                                - paragraph [ref=e331]: Quote matching is automated; confirm that it supports the rule and clause.
                              - button "Hide PDF page" [ref=e332] [cursor=pointer]
                            - generic [ref=e333]:
                              - generic [ref=e334]:
                                - paragraph [ref=e335]: outside-counsel-guidelines.pdf · PDF viewer page 2
                                - blockquote [ref=e336]: “The client requires a matter reference on every invoice.”
                              - img "PDF viewer page 2 from outside-counsel-guidelines.pdf" [ref=e338]
                          - button "Download cited PDF" [ref=e339] [cursor=pointer]
                      - listitem [ref=e340]:
                        - generic [ref=e341]:
                          - generic [ref=e342]: Review
                          - generic [ref=e343]:
                            - paragraph [ref=e344]:
                              - strong [ref=e345]: A manual guideline rule requires a human reviewer.
                            - paragraph [ref=e346]: Invoice level · Owner Client relations
                            - paragraph [ref=e347]: "Next action: Review the cited source and record a decision."
                        - generic [ref=e348]: Guideline v1
                        - generic [ref=e350]:
                          - generic [ref=e351]:
                            - heading "Partner review" [level=4] [ref=e352]
                            - generic [ref=e353]: Not requested
                          - generic [ref=e355]:
                            - generic [ref=e358]:
                              - generic [ref=e359]: Assign partner reviewer
                              - button "Assign partner reviewer" [expanded] [active] [ref=e360] [cursor=pointer]:
                                - generic [ref=e361]: Choose an authorized reviewer
                            - generic [ref=e365]:
                              - generic [ref=e366]: Context for the partner
                              - textbox "Context for the partner" [ref=e367]:
                                - /placeholder: Tell the partner what to verify against the guideline and invoice.
                            - button "Send for partner review" [disabled] [ref=e368]
                        - generic [ref=e369]:
                          - generic [ref=e370]:
                            - paragraph [ref=e371]: Source outside-counsel-guidelines.pdf · PDF viewer page 3 · § 5.1
                            - generic [ref=e372]: Quote found in PDF text
                          - generic [ref=e373]:
                            - generic [ref=e374]:
                              - generic [ref=e375]:
                                - heading "Source review" [level=4] [ref=e376]
                                - paragraph [ref=e377]: Quote matching is automated; confirm that it supports the rule and clause.
                              - button "Review cited PDF page" [ref=e378] [cursor=pointer]
                            - generic [ref=e379]:
                              - generic [ref=e380]:
                                - paragraph [ref=e381]: outside-counsel-guidelines.pdf · PDF viewer page 3
                                - blockquote [ref=e382]: “The client requires prior approval for unusual expenses.”
                              - generic [ref=e383]: Select Review cited PDF page to inspect this page beside its quote.
                          - button "Download cited PDF" [ref=e384] [cursor=pointer]
                - region "Pre-bill approvals" [ref=e385]:
                  - generic [ref=e386]:
                    - generic [ref=e387]:
                      - heading [level=3] [ref=e388]:
                        - button "Approvals" [ref=e389] [cursor=pointer]
                      - generic [ref=e392]: "0"
                    - button "Request approval" [ref=e395] [cursor=pointer]
                - region "Bill PDF comparison" [ref=e396]:
                  - generic [ref=e398]:
                    - heading [level=3] [ref=e399]:
                      - button "Bill PDF comparison" [ref=e400] [cursor=pointer]
                    - generic [ref=e403]: Not compared
                - region "Exports" [ref=e404]:
                  - generic [ref=e405]:
                    - button "Report (PDF)" [ref=e406] [cursor=pointer]
                    - button "Report (Excel)" [ref=e407] [cursor=pointer]
                    - button "Fix pack (Word)" [ref=e408] [cursor=pointer]
                    - button "Corrected lines (Excel)" [ref=e409] [cursor=pointer]
                  - paragraph [ref=e410]: The fix pack is a briefing marked “Not for submission”. Make the changes in the billing system; the bill itself is never altered.
                - heading [level=3] [ref=e414]:
                  - button "Action list" [ref=e415] [cursor=pointer]
                - region "Invoice identity evidence" [ref=e418]:
                  - generic [ref=e420]:
                    - heading [level=3] [ref=e421]:
                      - button "Invoice identity verification" [ref=e422] [cursor=pointer]
                    - generic [ref=e425]: REVIEW · confirmation required
                - region "Billing route and coverage evidence" [ref=e426]:
                  - generic [ref=e428]:
                    - heading [level=3] [ref=e429]:
                      - button "Billing route & coverage evidence" [ref=e430] [cursor=pointer]
                    - generic [ref=e433]: Route not recorded
                - region "Imported file and reconciliation evidence" [ref=e434]:
                  - generic [ref=e436]:
                    - heading [level=3] [ref=e437]:
                      - button "Imported file & reconciliation" [ref=e438] [cursor=pointer]
                    - generic [ref=e441]: CSV
                - heading [level=3] [ref=e445]:
                  - button "Invoice lines (0)" [ref=e446] [cursor=pointer]
                - heading [level=3] [ref=e452]:
                  - button "Recorded invoice outcomes (0)" [ref=e453] [cursor=pointer]
                - region "Invoice ledger" [ref=e456]:
                  - generic [ref=e457]:
                    - generic [ref=e458]:
                      - paragraph [ref=e459]: Ledger
                      - heading "Billing and payment ledger" [level=3] [ref=e460]
                      - paragraph [ref=e461]: Every submission, response, reduction and payment on this invoice, linked to the revision it concerns.
                    - generic [ref=e462]:
                      - generic [ref=e463]: Unsubmitted
                      - button "Record outcome" [ref=e464] [cursor=pointer]
                  - generic [ref=e465]:
                    - generic [ref=e466]:
                      - generic [ref=e467]:
                        - term [ref=e468]: Billed
                        - definition [ref=e469]:
                          - generic [ref=e470]: £1,000.00
                          - generic [ref=e471]: Revision 1
                      - generic [ref=e472]:
                        - term [ref=e473]: Reduced
                        - definition [ref=e474]:
                          - generic [ref=e475]: £0.00
                          - generic [ref=e476]: Not accepted yet
                      - generic [ref=e477]:
                        - term [ref=e478]: Recorded payments
                        - definition [ref=e479]:
                          - generic [ref=e480]: £0.00
                          - generic [ref=e481]: Not reconciled
                      - generic [ref=e482]:
                        - term [ref=e483]: Balance
                        - definition [ref=e484]:
                          - generic [ref=e485]: £1,000.00
                    - generic [ref=e486]: Unverified
                  - paragraph [ref=e488]: Nothing recorded yet. Record the submission first, then responses and payments as they arrive.
                  - generic [ref=e489]:
                    - paragraph [ref=e490]: Linked revisions
                    - list [ref=e491]:
                      - listitem [ref=e492]:
                        - generic [ref=e493]:
                          - paragraph [ref=e494]: Revision 1latest
                          - paragraph [ref=e495]: No rate agreement applied
                        - generic [ref=e496]: £1,000.00
            - generic [ref=e497]:
              - generic [ref=e498]:
                - generic [ref=e499]:
                  - heading "Client guidelines" [level=2] [ref=e500]
                  - paragraph [ref=e501]: Drafted and published billing guidelines, with the source citation for every rule.
                - button "Draft guideline" [ref=e503] [cursor=pointer]
              - paragraph [ref=e508]: No client guidelines have been drafted.
              - region "Guideline rule extraction" [ref=e509]:
                - generic [ref=e510]:
                  - generic [ref=e511]:
                    - heading "Extract rules from a guideline PDF" [level=3] [ref=e512]
                    - paragraph [ref=e513]: Read a client's guideline PDF into suggested rules, each cited to its page and clause.
                  - button "Extract rules" [ref=e514] [cursor=pointer]
              - region "Suggested rules" [ref=e515]:
                - generic [ref=e517]:
                  - paragraph [ref=e518]: Learned from outcomes
                  - heading "Suggested rules" [level=3] [ref=e519]
                  - paragraph [ref=e520]: "Patterns from rejections, reductions and rate discrepancies over the last 12 months. Suggestions only: accepting creates a draft, never a published rule."
                - button "Client" [ref=e523] [cursor=pointer]:
                  - generic [ref=e524]: Choose a client
              - generic "Guideline request tracker" [ref=e527]:
                - generic [ref=e528]:
                  - generic [ref=e529]:
                    - heading "Guideline requests" [level=3] [ref=e530]
                    - paragraph [ref=e531]: Track requests and client replies. Sending requests and publishing rules remain human actions.
                  - button "New request" [disabled] [ref=e533]
                - paragraph [ref=e534]: Every e-billed client has a current published guideline, so there is nothing to request.
                - generic [ref=e535]:
                  - generic [ref=e536]:
                    - heading "Missing or expired coverage" [level=4] [ref=e537]
                    - generic [ref=e538]: Based on published guideline dates for today
                  - paragraph [ref=e539]: No e-billed client profiles need a current published guideline.
                - paragraph [ref=e540]: No guideline requests are being tracked.
            - region "Check catalogue" [ref=e541]:
              - generic [ref=e542]:
                - generic [ref=e543]:
                  - heading "Check catalogue" [level=2] [ref=e544]
                  - paragraph [ref=e545]: Every check Preflight runs, with the verdict it gives, who acts on it, which files it reads and where its rule comes from.
                - button "Show catalogue" [ref=e547] [cursor=pointer]
            - region "Client packs" [ref=e549]:
              - heading "Client packs" [level=3] [ref=e550]
              - paragraph [ref=e551]: One user drafts a client pack; a different user reviews the term-by-term changes and publishes it as the next version.
              - generic [ref=e554]:
                - generic [ref=e555]: Client profile
                - textbox "Client profile" [ref=e556]:
                  - /placeholder: Enter the client profile ID
  - listbox [ref=e557]:
    - button "Jordan Partner" [ref=e559]
```

# Test source

```ts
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
  378 |       } else if (method === "GET" && url.pathname.endsWith("/paired-pdf")) {
  379 |         await route.fulfill({ status: 200, contentType: "application/json", body: "" });
  380 |       } else if (url.pathname.includes("/clients")) {
  381 |         await route.fulfill({ status: 200, contentType: "application/json", json: [] });
  382 |       } else {
  383 |         await route.fulfill({ status: 200, contentType: "application/json", json: [] });
  384 |       }
  385 |       return;
  386 |     }
  387 |     if (url.origin === appOrigin) {
  388 |       await route.continue();
  389 |       return;
  390 |     }
  391 |     await route.abort();
  392 |   });
  393 | 
  394 |   await page.goto(`${app}/commercial-billing?view=preflight`);
  395 |   await page.getByRole("button", { name: "INV-QA-002", exact: true }).click();
  396 |   const findingRow = page.getByRole("listitem").filter({ hasText: sourceExcerpt });
  397 |   await expect(findingRow.getByText("Quote found in PDF text", { exact: true })).toBeVisible();
  398 |   await expect(findingRow.getByText(sourceExcerpt)).toBeVisible();
  399 |   await findingRow.getByRole("button", { name: "Review cited PDF page", exact: true }).click();
  400 |   const sourcePage = findingRow.getByRole("img", { name: "PDF viewer page 2 from outside-counsel-guidelines.pdf", exact: true });
  401 |   await expect(sourcePage).toBeVisible();
  402 |   await expect(sourcePage).toHaveJSProperty("naturalWidth", 720);
  403 |   await findingRow.screenshot({ path: testInfo.outputPath("guideline-finding-source.png"), animations: "disabled" });
  404 |   const manualFindingRow = page.getByRole("listitem").filter({ hasText: manualFinding.message });
  405 |   await manualFindingRow.getByLabel("Assign partner reviewer", { exact: true }).click();
> 406 |   await page.getByRole("option").filter({ hasText: "Jordan Partner" }).first().click();
      |                                                                                ^ Error: locator.click: Test timeout of 45000ms exceeded.
  407 |   await manualFindingRow.getByLabel("Context for the partner", { exact: true }).fill("Please check whether the invoice includes the client's required approval.");
  408 |   const requestResponse = page.waitForResponse((response) => response.url().includes("/preflight/checks/qa-check-001/manual-review-requests") && response.request().method() === "POST");
  409 |   await manualFindingRow.getByRole("button", { name: "Send for partner review", exact: true }).click();
  410 |   await requestResponse;
  411 |   expect(submittedManualReviewRequests).toEqual([{
  412 |     ruleUid: "qa-manual-rule-001", reviewerUid: "qa-partner-001",
  413 |     reason: "Please check whether the invoice includes the client's required approval.",
  414 |   }]);
  415 |   await expect(manualFindingRow.getByRole("status")).toContainText("Partner review requested · assigned to Jordan Partner");
  416 |   await expect(manualFindingRow.getByText("Awaiting the assigned partner. Only that reviewer can decide this request.")).toBeVisible();
  417 |   await expect(manualFindingRow.getByRole("button", { name: "Record partner decision", exact: true })).toHaveCount(0);
  418 | 
  419 |   partnerReviewMode = true;
  420 |   await page.reload();
  421 |   await page.getByRole("button", { name: "INV-QA-002", exact: true }).click();
  422 |   const partnerFindingRow = page.getByRole("listitem").filter({ hasText: manualFinding.message });
  423 |   await partnerFindingRow.getByLabel("Reason for this decision", { exact: true }).fill("The invoice record confirms that the required approval was obtained.");
  424 |   const decisionResponse = page.waitForResponse((response) => response.url().includes("/manual-review-requests/qa-manual-request-001/decision") && response.request().method() === "POST");
  425 |   await partnerFindingRow.getByRole("button", { name: "Record partner decision", exact: true }).click();
  426 |   await decisionResponse;
  427 |   expect(submittedManualReviewDecisions).toEqual([{
  428 |     decision: "VERIFIED_COMPLIANT", reason: "The invoice record confirms that the required approval was obtained.", nextAction: null,
  429 |   }]);
  430 |   await expect(partnerFindingRow.getByRole("status")).toContainText("Verified compliant by Jordan Partner");
  431 |   await expect(page.getByRole("region", { name: "Effective invoice status" })).toContainText("Hold");
  432 |   await expect(partnerFindingRow.getByRole("list", { name: "Manual review history" })).toContainText("Review requested from Jordan Partner");
  433 |   await expect(partnerFindingRow.getByRole("list", { name: "Manual review history" })).toContainText("Verified compliant · Jordan Partner");
  434 |   await partnerFindingRow.screenshot({ path: testInfo.outputPath("manual-guideline-partner-review-history.png"), animations: "disabled" });
  435 |   partnerReviewMode = false;
  436 |   await page.reload();
  437 |   await page.getByRole("button", { name: "INV-QA-002", exact: true }).click();
  438 |   const downloadReady = page.waitForEvent("download");
  439 |   await findingRow.getByRole("button", { name: "Download cited PDF", exact: true }).click();
  440 |   const download = await downloadReady;
  441 |   expect(download.suggestedFilename()).toBe(sourceDocument.originalFileName);
  442 | 
  443 |   await page.getByRole("button", { name: "Record outcome", exact: true }).click();
  444 |   const outcomeForm = page.getByRole("button", { name: "Save outcome", exact: true }).locator("xpath=ancestor::form");
  445 |   await outcomeForm.getByRole("combobox", { name: "Outcome", exact: true }).selectOption("PAYMENT_RECEIVED");
  446 |   await outcomeForm.locator('input[name="occurredOn"]').fill("2026-11-26");
  447 |   await outcomeForm.locator('input[name="amount"]').fill("100.25");
  448 |   const lostResponse = page.waitForResponse((response) => response.url().includes("/preflight/invoices/qa-invoice-001/ledger-events") && response.status() === 503);
  449 |   await outcomeForm.getByRole("button", { name: "Save outcome", exact: true }).click();
  450 |   await lostResponse;
  451 |   await expect.poll(() => submittedPayments[0]).toMatchObject({
  452 |     type: "PAYMENT_RECEIVED", occurredOn: "2026-11-26", amount: "100.25", currency: "GBP",
  453 |     idempotencyKey: expect.stringMatching(/^[0-9a-f-]{36}$/i),
  454 |   });
  455 |   const firstIdempotencyKey = String(submittedPayments[0].idempotencyKey);
  456 |   await page.reload();
  457 |   await page.getByRole("button", { name: "INV-QA-002", exact: true }).click();
  458 |   await page.getByRole("button", { name: "Record outcome", exact: true }).click();
  459 |   const retryForm = page.getByRole("button", { name: "Save outcome", exact: true }).locator("xpath=ancestor::form");
  460 |   await expect(retryForm.locator('input[name="occurredOn"]')).toHaveValue("2026-11-26");
  461 |   await expect(retryForm.locator('input[name="amount"]')).toHaveValue("100.25");
  462 |   await retryForm.getByRole("button", { name: "Save outcome", exact: true }).click();
  463 |   await expect.poll(() => submittedPayments).toHaveLength(2);
  464 |   expect(submittedPaymentCheckUids).toEqual(["qa-check-001", "qa-check-002"]);
  465 |   expect(submittedPayments[1].idempotencyKey).toBe(firstIdempotencyKey);
  466 | 
  467 |   await page.getByRole("button", { name: "Record outcome", exact: true }).click();
  468 |   const secondOutcomeForm = page.getByRole("button", { name: "Save outcome", exact: true }).locator("xpath=ancestor::form");
  469 |   await secondOutcomeForm.getByRole("combobox", { name: "Outcome", exact: true }).selectOption("PAYMENT_RECEIVED");
  470 |   await secondOutcomeForm.locator('input[name="occurredOn"]').fill("2026-11-26");
  471 |   await secondOutcomeForm.locator('input[name="amount"]').fill("100.25");
  472 |   await secondOutcomeForm.getByRole("button", { name: "Save outcome", exact: true }).click();
  473 |   await expect.poll(() => submittedPayments).toHaveLength(3);
  474 |   expect(submittedPayments[2].idempotencyKey).not.toBe(firstIdempotencyKey);
  475 |   await expect(page.getByRole("region", { name: "Invoice ledger" })).toContainText("200.50");
  476 |   await page.getByRole("region", { name: "Invoice check detail" })
  477 |     .screenshot({ path: testInfo.outputPath("payment-outcome-received.png"), animations: "disabled" });
  478 | });
  479 | 
```