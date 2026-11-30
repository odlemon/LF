import { test } from "node:test";
import assert from "node:assert/strict";
import { offerActionLabel, offerTitle } from "./utils.ts";

test("a client acceptance reads as an acceptance, not a counter", () => {
  assert.equal(offerTitle("ACCEPT", "CLIENT", false, "FIRM"), "Client accepted");
  assert.equal(offerTitle("ACCEPT", "CLIENT", false, "CLIENT"), "You accepted");
  assert.equal(offerActionLabel("ACCEPT"), "Accepted");
});

test("counters and the opening offer keep their titles", () => {
  assert.equal(offerTitle("COUNTER", "CLIENT", false, "FIRM"), "Client counter");
  assert.equal(offerTitle("COUNTER", "CLIENT", false, "CLIENT"), "Your counter");
  assert.equal(offerTitle("COUNTER", "FIRM", false, "FIRM"), "Firm counter");
  assert.equal(offerTitle("OPENING_OFFER", "FIRM", true, "CLIENT"), "Original offer");
});

test("a firm acceptance is titled from the viewer's side", () => {
  assert.equal(offerTitle("ACCEPT", "FIRM", false, "FIRM"), "You accepted");
  assert.equal(offerTitle("accept", "FIRM", false, "CLIENT"), "Firm accepted");
});
