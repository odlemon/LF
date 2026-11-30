import { test } from "node:test";
import assert from "node:assert/strict";
import { engagementSendPlan, offerActionLabel, offerTitle, packLoadFailure } from "./utils.ts";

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

test("Send works in one click whether or not the reviewed terms were saved first", () => {
  const saved = { termsReviewedAt: "2026-11-30T09:25:28", governingLaw: "New York", firmAddress: "1177 Avenue of the Americas" };
  assert.equal(engagementSendPlan(saved, "New York", "1177 Avenue of the Americas"), "send");
  assert.equal(engagementSendPlan(saved, "New York ", " 1177 Avenue of the Americas"), "send");
  assert.equal(engagementSendPlan(saved, "Delaware", "1177 Avenue of the Americas"), "save-then-send");
  assert.equal(engagementSendPlan({ ...saved, termsReviewedAt: null }, "New York", "1177 Avenue of the Americas"), "save-then-send");
  assert.equal(engagementSendPlan(saved, "  ", "1177 Avenue of the Americas"), "blocked");
});

test("only a 404 means there is no engagement pack yet", () => {
  assert.equal(packLoadFailure(404), "missing");
  assert.equal(packLoadFailure(403), "forbidden");
  assert.equal(packLoadFailure(500), "error");
  assert.equal(packLoadFailure(null), "error");
});
