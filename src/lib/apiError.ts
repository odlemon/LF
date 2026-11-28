/** Shape of errors thrown by the API client (axios-style) as read by the settings pages. */
export type ApiError = {
  message?: string;
  response?: { data?: { message?: string } };
};

/** Narrows an unknown caught value to the API client's error shape and returns its best message. */
export function apiErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === "object" && err !== null) {
    const e = err as ApiError;
    return e.response?.data?.message ?? e.message ?? fallback;
  }
  return fallback;
}
