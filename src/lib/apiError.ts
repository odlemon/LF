/** Shape of errors thrown by the API client (axios-style) as read by the settings pages. */
export type ApiError = {
  message?: string;
  response?: { status?: number; data?: { message?: string } };
};

/** HTTP status of a failed API call, or null when the request never got a response. */
export function apiErrorStatus(err: unknown): number | null {
  if (typeof err !== "object" || err === null) return null;
  const status = (err as ApiError).response?.status;
  return typeof status === "number" ? status : null;
}

function serverMessage(data: unknown): string | null {
  if (typeof data !== "object" || data === null) return null;
  const message = (data as { message?: unknown }).message;
  return typeof message === "string" && message.trim() ? message.trim() : null;
}

/**
 * Narrows an unknown caught value to the API client's error shape and returns its best message.
 *
 * The server's own message wins. Without one (a proxy error page, an empty body) a status-based
 * sentence is used rather than axios's "Request failed with status code 500", which tells the user
 * nothing they can act on.
 */
export function apiErrorMessage(err: unknown, fallback: string): string {
  if (typeof err !== "object" || err === null) return fallback;
  const e = err as ApiError;
  const fromServer = serverMessage(e.response?.data);
  if (fromServer) return fromServer;
  const status = apiErrorStatus(err);
  if (status === 403) return "You do not have permission to do this.";
  if (status !== null && status >= 500) {
    return `${fallback} The server could not complete the request; try again, and contact support if it keeps failing.`;
  }
  if (status === null && e.message) return `${fallback} ${e.message}.`;
  return fallback;
}
