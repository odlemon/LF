# Client and billing coverage: first implementation slice

**Purpose:** give Ratebook and Preflight a trustworthy client identity and coverage foundation for firms whose client terms are spread across PMS, time/billing and e-billing systems. This is a concrete first slice of I01 in the live tracker, not a claim that all rate intelligence or vendor integrations are complete.

## Product outcome

A firm user opens a **Clients & coverage** view inside Commercial Billing, selects an existing firm client profile, and can see its parent client group, external identifiers and electronic-billing coverage for the relevant date. Lysp makes unknown information explicit. A saved `UNKNOWN` or ambiguous mapping must send the bill to `REVIEW`; it must never be shown as ready or silently treated as not applicable.

## Domain model and invariants

Keep Lysp `client_profiles` as the firm-owned identity anchor. Add commercial mappings without copying client names/contact records or changing generic CRM behavior.

### Client hierarchy

- Store an effective-dated parent relationship between client profiles. Require the parent and child to belong to the same firm; prohibit self-parenting, cycles and overlapping parent periods.
- Resolve the relationship **as of the invoice/service date**. A later parent change must not rewrite the group/entity relationship used by an earlier check.
- Do **not** inherit IDs, guideline coverage, rates, platform rules or e-billing settings from parent to child in this slice. If future group-wide inheritance is desired, it must be explicit, versioned and conflict-tested.

### External identifiers

- Store opaque identifier mappings by firm, client profile, source namespace/system, identifier type and effective period. Preserve leading zeroes; trim whitespace; never parse as a number.
- Allow multiple e-billing platforms for one client when their effective periods/scopes differ. Use a separate client entity/profile for distinct billed subsidiaries; no implicit group-level mapping.
- Prevent overlapping duplicate active IDs within the same firm/system/identifier type. If duplicate, missing or conflicting mappings are encountered during a lookup, return an explicit ambiguous/unmapped result and make Preflight `REVIEW` before rate checks can bind to the wrong client.
- If an external client number disagrees with a historical or active Ratebook agreement, do not rewrite it. Show the conflict and require human resolution; the check remains `REVIEW` until the identity match is resolved.

### E-billing coverage status

Coverage is effective-dated and append-only. A changed status creates a new version/period; it does not mutate the coverage facts already snapshotted by a check. Periods for the same client and e-billing namespace cannot overlap.

| Status | Meaning and required input | Preflight behavior |
| --- | --- | --- |
| `UNKNOWN` | No verified coverage determination exists. May be the initial state; only a firm user with `RATEBOOK_WRITE` can set a reasoned determination. | `REVIEW` any e-billing-dependent check; do not infer a platform. |
| `COVERED` | The client is billed through the named platform for this period; active, unique platform/client ID mapping and source are required. | Still run rate and guideline checks. Also require a current approved platform pack and effective guideline where required; missing, conflicting or stale prerequisites produce `REVIEW`. |
| `NOT_COVERED` | A firm user has verified that Lysp has no usable mapping for this platform/client/period. Requires reason and supporting source. It is a known gap, not an unknown fact, and does not mean the firm has no e-billing obligation. Unverified data remains `UNKNOWN`. | `REVIEW` when the uploaded bill or firm policy indicates this e-billing route; do not skip other checks. |
| `NOT_REQUIRED` | A firm-authorized determination that e-billing is not required for this client/period. Requires reason and supporting evidence; a different firm user with the dedicated `CLIENT_COVERAGE_CONFIRM` permission confirms it. Do not reuse `RATEBOOK_ACTIVATE`, which is specifically for confirming loaded client rates. | Skip only the e-billing-specific adapter/format requirement for that period. Continue rate, guideline, matter, timekeeper and other applicable checks. |

Any platform mismatch, missing/duplicate external ID, uncovered date, unapproved platform pack or disagreement with the uploaded file becomes `REVIEW`. A `REVIEW` finding is additive: it must not hide or downgrade an existing `HOLD` finding.

### Guideline and platform status

- Guideline coverage is derived from the published effective guideline lookup for firm/client/date, not a manually maintained duplicate status. Return `PUBLISHED`, `MISSING`, `AMBIGUOUS` or `NOT_ASSESSED` as applicable.
- A client being `COVERED` by an e-billing platform does not prove its platform rule pack or guideline is active. Check and report those independently. Do not implement an implicit platform-pack pass.
- Guideline request status is a separate later workflow. A missing guideline remains visible as `REVIEW`, with the existing versioned rule evidence and any permitted, audited override intact.

## Permissions and audit

- Reads require existing `RATEBOOK_READ`; changes require `RATEBOOK_WRITE`. Client-portal users are denied even if they hold other authorities. `NOT_REQUIRED` needs a different authorized `CLIENT_COVERAGE_CONFIRM` user; add this dedicated permission to the commercial-billing permission registrar rather than broadening `RATEBOOK_ACTIVATE`.
- Resolve firm and actor from authenticated context only. Never accept `firm_uid` or actor IDs from the browser.
- Enforce firm ownership in repository queries and persistence constraints, not only controller/service checks. Test list/search, detail, parent selection, guideline lookup and update for cross-firm access; foreign records must not leak through result counts or error wording.
- Keep effective history immutable and record actor/time/source/reason. Audit logs must not include confidential client terms or invoice narratives.

## User experience

- Add a **Clients & coverage** view inside Commercial Billing beside Ratebook and Preflight. It is visible to users with Ratebook read access.
- Main table lists existing clients, effective parent/group, PMS mapping state, e-billing status and effective guideline status. Add search and status filtering only if the existing client volume warrants it; do not create a second client-profile flow.
- Selecting a row opens a details panel for parent relationship, PMS and e-billing mappings, status periods, reason/source and guideline coverage. Show multiple platform mappings without collapsing them into one unlabeled ID.
- Keep `UNKNOWN`, `NOT_COVERED`, `NOT_REQUIRED` and `COVERED` readable as text and with distinct icons/labels; status must not rely on color alone. Show when the status applies and who last confirmed it.
- For `NOT_REQUIRED`, collect reason/evidence and route to a second-user confirmation before the status takes effect. For `COVERED`, require platform and external client ID inline. For unresolved data, explain which check will need review.
- Guideline status is read-only and derived for the chosen effective date. Link to guideline authoring only when permission allows.
- Save is explicit. Prevent double-submit, retain unsaved values after API failure, show validation beside the field and announce success/errors to screen readers. Include thoughtful loading, empty, forbidden, conflict and error states.
- Use existing Lysp black-and-white tokens (`ink`, `surface`, `field`, `border`) and common controls. Meet WCAG AA text contrast (4.5:1 normal text, 3:1 large text) and 3:1 non-text contrast; verify keyboard, screen-reader labels, focus, 200% zoom and desktop/mobile layouts. Keep table/card edges aligned without clipping or horizontal page overflow.

## API and persistence shape

- Versioned hierarchy rows: firm, child profile UID, parent profile UID, effective-from/to, recorded-by/at, superseded-by. Enforce a single parent per child at a given date.
- Versioned external-ID rows: firm, profile UID, system namespace, platform, identifier type/value, effective-from/to, evidence/source, verified-by/at, recorded-by/at.
- Versioned e-billing coverage rows: firm, profile UID, platform scope, status, effective dates, reason/source, recorded-by/at, and independent confirmation fields when status is `NOT_REQUIRED`.
- Endpoint contract: `GET /v1/ratebook/client-coverage?asOf=DATE` lists firm clients with the hierarchy, mapping and coverage state resolved for that date; `GET /v1/ratebook/client-coverage/{clientProfileUid}?asOf=DATE` returns details and effective-dated history. Append a hierarchy version with `POST .../{clientProfileUid}/hierarchy`, add an external mapping with `POST .../{clientProfileUid}/external-identifiers`, and add a coverage version with `POST .../{clientProfileUid}/billing-coverage`. Confirm a pending `NOT_REQUIRED` version with `POST .../{clientProfileUid}/billing-coverage/{coverageUid}/confirm`. Never expose a general update/delete that rewrites a previously used fact.
- Collection/detail reads require `RATEBOOK_READ`; append operations require `RATEBOOK_WRITE`; `confirm` requires the separate `CLIENT_COVERAGE_CONFIRM` permission and a different actor from the requester. Keep response DTOs firm-scoped and include enough status/history for the UI without returning confidential guideline or invoice text.
- Preflight must record the billing route on each check (`UNKNOWN`, `MANUAL` or `EBILLING` plus selected platform where relevant), resolve client identity/coverage as of each service date, and snapshot its result. Unknown/contradictory mappings and a covered e-billing route without an approved current platform pack yield `REVIEW`; a confirmed `NOT_REQUIRED` only skips e-billing-specific checks. This does not replace rate or guideline evaluation.
- Use firm/profile composite keys and same-firm foreign keys. Reject overlapping applicable intervals and hierarchy cycles transactionally; snapshot the resolved client/group IDs and coverage facts into each Preflight check.
- Keep existing agreements and source documents unchanged. A conflicting external number is surfaced for human resolution rather than auto-corrected.

## Acceptance checks

### Backend and persistence

- Migrations apply on local PostgreSQL and preserve existing data. Check effective-date inclusivity, adjacent periods, overlap rejection and historical as-of lookup.
- Verify same-firm hierarchy, self/cycle rejection, historical parent after a change, and no implicit coverage/ID/guideline inheritance.
- Verify leading-zero IDs, multiple platforms, duplicate namespace IDs, conflicting IDs and agreement-number mismatch behavior.
- Verify each coverage status, required reasons/evidence, second-person `NOT_REQUIRED` confirmation via the dedicated permission, platform mismatch, missing/stale/unapproved platform pack and absent/ambiguous guideline.
- A missing-coverage `REVIEW` appears alongside any existing `HOLD`; it must not mask, downgrade or double-count other findings.
- Test role separation, client-portal denial, and cross-firm attempts through list/search, detail, parent selection, guideline lookup and update; no foreign data or counts leak.

### Frontend

- Playwright verifies list → select → edit → save → reload; effective-period history; second-user review; and that API validation/conflict errors remain visible.
- Verify all four statuses by text and icon, multiple platforms, parent selection, guideline-derived status and permission-hidden edits.
- Review screenshots at desktop and mobile widths. Verify black-and-white contrast targets, focus ring, keyboard-only operation, screen-reader names, 200% zoom, empty/loading/error/conflict/saved states and no clipped borders or page overflow.

## Explicitly outside this slice

- Full standard/negotiated/discount rate precedence and rate applicability changes (R02).
- Guideline request lifecycle and guideline extraction/RAG (R08–R12).
- PMS/e-billing connector calls, synchronization and write-back (R24–R25).
- Bulk hierarchy import, client merge tooling and matter-level external IDs (R05/R34).
- AI-generated mappings or automatic identity matching.

## Build order

1. PM review this revised model and behavior against the advisor PDF and both repos.
2. Implement tenant-safe, effective-dated hierarchy, external IDs and coverage persistence/API with focused tests.
3. Add the black-and-white Clients & coverage UI using existing Lysp primitives.
4. Wire coverage and ambiguity into Preflight so unknown/inconsistent prerequisites return `REVIEW` without masking an existing `HOLD`; configure existing synthetic clients explicitly.
5. Run migrations/backend tests on local PostgreSQL; run Playwright against the local API/database and render desktop/mobile screenshots.
6. Update the live TODO and PM review with evidence; leave standard/negotiated rate precedence as its separate next slice.
