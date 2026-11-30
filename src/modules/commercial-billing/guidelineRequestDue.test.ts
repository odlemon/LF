import { test } from "node:test";
import assert from "node:assert/strict";
import { dueBadge, newRequestBlockedReason } from "./guidelineRequestDue.ts";

test("due state follows the server's firm-timezone day count", () => {
  assert.deepEqual(dueBadge({ overdue: false, daysOverdue: 0 }), { label: "Due today", variant: "warning" });
  assert.deepEqual(dueBadge({ overdue: true, daysOverdue: 1 }), { label: "1 day overdue", variant: "error" });
  assert.deepEqual(dueBadge({ overdue: true, daysOverdue: 3 }), { label: "3 days overdue", variant: "error" });
  assert.deepEqual(dueBadge({ overdue: false, daysOverdue: -2 }), { label: "Due in 2 days", variant: "warning" });
  assert.equal(dueBadge(undefined), null);
});

test("New request explains why it is disabled", () => {
  assert.match(newRequestBlockedReason([])!, /current published guideline/);
  assert.match(newRequestBlockedReason([{ activeRequestUid: "r1" }])!, /already has an open request/);
  assert.equal(newRequestBlockedReason([{ activeRequestUid: "r1" }, { activeRequestUid: null }]), null);
  assert.equal(newRequestBlockedReason(undefined), null);
});
