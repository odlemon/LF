import { test } from "node:test";
import assert from "node:assert/strict";
import { agreementRateRequestLink, pricingRequestLinkFromApiError, routedPricingRequestLink } from "./clientRateRequestLink.ts";

test("routed Ratebook agreement links use only the policy URL", () => {
  assert.equal(agreementRateRequestLink({
    clientProfileUid: "client one", ratesRouted: true, pricingRequestUrl: "/pricing-requests?new=1&client=client%20one",
  }), "/pricing-requests?new=1&client=client%20one");
  assert.equal(agreementRateRequestLink({ clientProfileUid: "C1", ratesRouted: true, pricingRequestUrl: "/pricing-requests?new=1&client=C2" }), null);
  assert.equal(agreementRateRequestLink({ clientProfileUid: "C1", ratesRouted: false, pricingRequestUrl: "/pricing-requests?new=1&client=C1" }), null);
  assert.equal(agreementRateRequestLink({ clientProfileUid: "C1", ratesRouted: true, pricingRequestUrl: "https://outside.invalid/pricing-requests?new=1&client=C1" }), null);
  assert.equal(agreementRateRequestLink({ clientProfileUid: "C1", ratesRouted: true, pricingRequestUrl: "/pricing-requests?new=1&client=C1#other" }), null);
  assert.equal(agreementRateRequestLink({ clientProfileUid: "C1", ratesRouted: true, pricingRequestUrl: "/pricing-requests?new=1&client=C1&client=C2" }), null);
});

test("rate-card export errors expose only their structured client request link", () => {
  assert.equal(pricingRequestLinkFromApiError({
    message: "message text must not be parsed for a link",
    response: { status: 403, data: { message: "Rates routed", pricingRequestUrl: "/pricing-requests?new=1&client=C1" } },
  }, "C1"), "/pricing-requests?new=1&client=C1");
  assert.equal(pricingRequestLinkFromApiError({ response: { status: 403, data: { pricingRequestUrl: "/pricing-requests?new=1&client=C2" } } }, "C1"), null);
  assert.equal(pricingRequestLinkFromApiError({ response: { status: 403, data: { message: "/pricing-requests?bad" } } }, "C1"), null);
  assert.equal(pricingRequestLinkFromApiError({ response: { status: 403, data: { pricingRequestUrl: "https://outside.invalid" } } }, "C1"), null);
});

test("negotiation rate intelligence renders only a server-routed client request URL", () => {
  assert.equal(routedPricingRequestLink(true, "/pricing-requests?new=1&client=C1", "C1"), "/pricing-requests?new=1&client=C1");
  assert.equal(routedPricingRequestLink(true, "/pricing-requests?new=1&client=C2", "C1"), null);
  assert.equal(routedPricingRequestLink(false, "/pricing-requests?new=1&client=C1", "C1"), null);
  assert.equal(routedPricingRequestLink(true, "/pricing-requests?new=1", "C1"), null);
  assert.equal(routedPricingRequestLink(true, "https://outside.invalid", "C1"), null);
});
