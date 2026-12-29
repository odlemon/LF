function validatedClientRequestUrl(value: string | null | undefined, expectedClientUid: string | null | undefined): string | null {
  if (!expectedClientUid || typeof value !== "string" || !value.startsWith("/pricing-requests?")) return null;
  try {
    const url = new URL(value, "https://lysp.invalid");
    if (url.origin !== "https://lysp.invalid" || url.pathname !== "/pricing-requests" || url.hash) return null;
    if (url.searchParams.getAll("client").length !== 1 || url.searchParams.get("client") !== expectedClientUid
      || url.searchParams.getAll("new").length !== 1 || url.searchParams.get("new") !== "1") return null;
    return value;
  } catch {
    return null;
  }
}

export function agreementRateRequestLink(agreement: { clientProfileUid?: string | null; ratesRouted?: boolean; pricingRequestUrl?: string | null }): string | null {
  return agreement.ratesRouted === true
    ? validatedClientRequestUrl(agreement.pricingRequestUrl, agreement.clientProfileUid)
    : null;
}

export function routedPricingRequestLink(routed: boolean, value: string | null | undefined, clientProfileUid?: string | null): string | null {
  return routed ? validatedClientRequestUrl(value, clientProfileUid) : null;
}

export function pricingRequestLinkFromApiError(error: unknown, clientProfileUid?: string | null): string | null {
  if (typeof error !== "object" || error === null) return null;
  const response = (error as { response?: unknown }).response;
  if (typeof response !== "object" || response === null) return null;
  const data = (response as { data?: unknown }).data;
  if (typeof data !== "object" || data === null) return null;
  const url = (data as { pricingRequestUrl?: unknown }).pricingRequestUrl;
  return validatedClientRequestUrl(typeof url === "string" ? url : null, clientProfileUid);
}
