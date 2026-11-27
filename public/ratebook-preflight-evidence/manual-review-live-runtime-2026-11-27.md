# Ratebook / Preflight delivery verification — 27 November 2026

## Verified

- Maven packaged all 22 backend reactor modules successfully before the final route-permission tightening.
- After the final controller change, the focused backend tests passed: 6 `ManualFindingDispositionServiceTest`, 3 `ManualReviewEffectiveVerdictTest`, and 1 `PreflightControllerTest`; 10 total, zero failures.
- Frontend `npx tsc --noEmit` passed.
- A focused Playwright UI journey passed 1/1 using mocked APIs. This is historical evidence only; future UI/UAT testing must use Claude's in-app browser.
- Local PostgreSQL 16.16 runs on loopback 127.0.0.1:5434. The isolated database has 162 total Liquibase changesets, including all four changesets from migration 017.
- The backend was started on port 8080. The SSH tunnel on 19000 reaches remote MinIO; health returned 200 and application startup confirmed the private `lysp-bucket` is ready.
- Live admin and partner sign-ins succeeded. The live reviewer list contained two authorized reviewers; the check list now contains ten checks. An unauthenticated reviewer API request returned 401.

## Manual-review live fixture attempt (not accepted)

A disposable client, a published `MANUAL_REVIEW_REQUIRED` guideline rule, and a CSV invoice check were added to the isolated local database. The resulting check contains `CLIENT_IDENTITY_MISSING`; it has no manual-review finding and no request/decision events. The identity gate prevented the manual rule from being evaluated. The fixture identifiers are in `C:\Users\lysp\AppData\Local\LyspDev\manual-review-qa-fixture.json`; no credentials are stored there. The next pass should use the supported identity-confirmation flow before rerunning the check.

This means there is still no authenticated database-backed browser acceptance for reviewer request, decision, persisted history, effective verdict, latest-revision behavior, or cross-firm authorization. Do not describe the mocked Playwright screenshot as live persistence evidence.

## Current decision policy

Only the assigned same-firm reviewer with `PREFLIGHT_REVIEW` can decide. An administrator may act only if explicitly assigned and authorized. The route annotation and controller test were tightened to match this policy; the currently running JAR was packaged before that final annotation change and should be rebuilt/restarted before live acceptance.