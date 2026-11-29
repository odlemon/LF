import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mergeFileValue, sameIgnoringCase } from "./invoiceFileFields.ts";

describe("mergeFileValue", () => {
  it("fills a blank field from the file", () => {
    assert.deepEqual(mergeFileValue({ current: "", typed: false, fileValue: "INV-1", base: "" }), { value: "INV-1", fromFile: true });
  });

  it("refreshes a value an earlier file filled", () => {
    assert.deepEqual(mergeFileValue({ current: "INV-1", typed: false, fileValue: "INV-2", base: "" }), { value: "INV-2", fromFile: true });
  });

  it("clears a file-filled value back to its base when the new file has none", () => {
    assert.deepEqual(mergeFileValue({ current: "INV-1", typed: false, fileValue: null, base: "" }), { value: "", fromFile: false });
    assert.deepEqual(mergeFileValue({ current: "C-1", typed: false, fileValue: "  ", base: "C-PREV" }), { value: "C-PREV", fromFile: false });
  });

  it("never overwrites a typed value and notes a conflicting file value", () => {
    assert.deepEqual(mergeFileValue({ current: "MY-REF", typed: true, fileValue: "INV-9", base: "" }), { value: "MY-REF", fromFile: false, note: "File says INV-9" });
  });

  it("keeps a typed value quietly when the file agrees or has nothing", () => {
    assert.deepEqual(mergeFileValue({ current: "gbp", typed: true, fileValue: "GBP", base: "", sameValue: sameIgnoringCase }), { value: "gbp", fromFile: false });
    assert.deepEqual(mergeFileValue({ current: "MY-REF", typed: true, fileValue: null, base: "" }), { value: "MY-REF", fromFile: false });
  });

  it("fills a field the user typed into and then cleared", () => {
    assert.deepEqual(mergeFileValue({ current: " ", typed: true, fileValue: "USD", base: "" }), { value: "USD", fromFile: true });
  });

  it("describes the file value for the note", () => {
    assert.equal(mergeFileValue({ current: "c1", typed: true, fileValue: "c2", base: "", describe: () => "Acme Ltd" }).note, "File says Acme Ltd");
  });
});
