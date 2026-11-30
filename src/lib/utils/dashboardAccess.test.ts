import { test } from "node:test";
import assert from "node:assert/strict";
import { canViewFirmDashboard, workspaceLinks } from "./dashboardAccess.ts";

test("billing users without ANALYTICS_READ do not load firm metrics", () => {
  assert.equal(canViewFirmDashboard(["BILLING"], ["PREFLIGHT_READ", "RATEBOOK_READ"]), false);
});

test("the dashboard roles and ANALYTICS_READ holders do", () => {
  for (const role of ["ADMIN", "SUPER_ADMIN", "PARTNER", "FINANCE", "CRM"]) {
    assert.equal(canViewFirmDashboard([role], []), true, role);
  }
  assert.equal(canViewFirmDashboard(["PRICING_DIRECTOR"], ["ANALYTICS_READ"]), true);
  assert.equal(canViewFirmDashboard(undefined, undefined), false);
});

test("workspace shortcuts follow the user's permissions", () => {
  assert.deepEqual(workspaceLinks(["PREFLIGHT_READ"]).map((l) => l.eyebrow), ["Preflight", "Invoices", "Approvals needed"]);
  assert.deepEqual(workspaceLinks(["RATEBOOK_READ"]).map((l) => l.eyebrow), ["Ratebook"]);
  assert.deepEqual(workspaceLinks([]), []);
});
