import { test } from "node:test";
import assert from "node:assert/strict";
import { EXTERNAL_IDENTIFIER_TYPE_OPTIONS, IDENTIFIER_NAMESPACE_OPTIONS } from "./client-coverage.types.ts";

// The backend binds these straight to ClientCoverageModels.IdentifierNamespace / IdentifierType,
// so the selects must offer exactly those enum constants (pinned there by ClientCoverageEnumContractTest).
test("external identifier selects offer exactly the backend enum values", () => {
  assert.deepEqual(IDENTIFIER_NAMESPACE_OPTIONS.map((o) => o.value), ["CLIO_MANAGE", "PMS", "EBILLING"]);
  assert.deepEqual(EXTERNAL_IDENTIFIER_TYPE_OPTIONS.map((o) => o.value), ["CLIENT", "ENTITY"]);
  for (const option of [...IDENTIFIER_NAMESPACE_OPTIONS, ...EXTERNAL_IDENTIFIER_TYPE_OPTIONS]) {
    assert.ok(option.label.trim().length > 0);
  }
});
