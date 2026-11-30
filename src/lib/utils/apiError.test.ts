import { test } from "node:test";
import assert from "node:assert/strict";
import { apiErrorMessage, apiErrorStatus } from "../apiError.ts";

test("the server's own message is shown as is", () => {
  const err = { message: "Request failed with status code 500", response: { status: 500, data: { message: "Something went wrong on our side. Please try again." } } };
  assert.equal(apiErrorMessage(err, "Could not send the proposal."), "Something went wrong on our side. Please try again.");
});

test("a 500 without a body still explains that the action failed", () => {
  const err = { message: "Request failed with status code 500", response: { status: 500, data: "<html>Bad gateway</html>" } };
  const message = apiErrorMessage(err, "Could not send the proposal.");
  assert.match(message, /^Could not send the proposal\. The server could not complete the request/);
  assert.doesNotMatch(message, /status code/);
});

test("a 403 without a message reads as a permission problem", () => {
  assert.equal(apiErrorMessage({ response: { status: 403, data: {} } }, "Could not save."), "You do not have permission to do this.");
  assert.equal(apiErrorStatus({ response: { status: 403 } }), 403);
});

test("a network failure keeps the fallback and the transport reason", () => {
  assert.equal(apiErrorMessage({ message: "Network Error" }, "Could not save."), "Could not save. Network Error.");
  assert.equal(apiErrorStatus({ message: "Network Error" }), null);
  assert.equal(apiErrorMessage("boom", "Could not save."), "Could not save.");
});
