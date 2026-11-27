# R08 · guideline request lifecycle review

**Review date:** 27 November 2026  
**Independent reviewer:** Kepler · Product Manager  
**Decision:** active implementation; not accepted end to end.

## Scope represented in this slice

- Firm-scoped request records linked to a client, with optional entity and matter reference, owner, due date and status.
- Entity selection is checked against the firm's active client hierarchy. An assigned owner must be an active user of the same firm.
- Staff record when the request is sent; the system does not send email or portal messages.
- Client response, uploaded guideline source PDF and effective coverage dates are captured. A response-received state requires response text. A document-received state requires a stored PDF and either both coverage dates or a documented reason they are unavailable.
- Each create/update stores an actor, timestamp, state and request snapshot in a separate history table. Terminal states cannot be reopened.
- Missing guideline coverage continues to return REVIEW through the existing Preflight rule path. A request does not publish a guideline or waive that review.
- A coverage-gap endpoint and panel list clients with missing or expired published guideline coverage and show any active request. Requests past due and not in a terminal state receive a visible overdue badge.

## PM comparison with source workflows

The advisor PDF describes recording whether guidelines are held, asking a client when they are missing, and giving a reason before an exception allows rates to go live. The Preflight repository focuses on incoming PDF/Word intake, client matching, review and publication; it does not define an outgoing guideline-request process. These are related but distinct workflows.

## Implementation update · 27 November 2026

- The request queue now scopes to clients with current confirmed e-billing coverage gaps. Active duplicates are blocked by a database constraint as well as the service check.
- A received source PDF can seed a guideline draft. Linking requires the same client, an exact citation to the received PDF and matching effective dates. Publication remains a separate authorized action.
- Once linked, the request's source PDF and coverage evidence are locked. The publication path rechecks that the linked guideline still cites that PDF and matches recorded dates before closing the request. A scheduled reconciliation closes future-effective linked requests only after their effective date and writes an audit event.
- Local verification: the service suite passes 19/19, request lifecycle and tracker Playwright pass, and TypeScript passes. The browser lifecycle is mocked; it does not prove authenticated API-to-PostgreSQL firm isolation or object-storage acceptance.
- The reviewer found and the implementation now guards three additional cases: expired guidelines do not close requests; linked evidence cannot be changed; and publication will not close a request if the published guideline cites a different PDF or has different recorded dates. Negative service tests cover those cases. **Independent PM re-review of this final update is pending.**
- User-initiated `CLOSED` transitions are rejected by the service; only the publication/effective-period path closes a request. UI state options keep cancellation separate from fulfillment. Service test coverage now verifies the rejection.
- A `DOCUMENT_RECEIVED` request can be cancelled with an audit reason, providing a recovery path for an unreadable or incorrect PDF without mutating evidence attached to a linked draft.

## Remaining acceptance work

- Add overdue reminders/notifications; the current overdue treatment is a visible UI badge only.
- Link entity/matter requests to canonical firm records, including a canonical matter ID; the current matter reference is optional free text.
- Connect guideline-request records with the existing rate exception reason and audit history.
- Complete an authenticated PostgreSQL-backed API-to-browser journey, including firm isolation, attachment identity and request history. The current lifecycle Playwright journey is mocked and is not database acceptance evidence.
- Decide whether to add delivery-channel, recipient and delivery-evidence fields if Lysp later sends requests itself.
- Define the effective-date day boundary per firm. The current scheduler uses the application server's local date; that may not match a firm's US or UK timezone.
- Verify the Spring scheduler itself in a running application. The unit tests exercise its reconciliation method directly and cover future, current and expired periods.

The current request UI is manual tracking only. The build must not present the client as contacted until a firm user records that action.
