export type AccessEventType =
  | "LOGIN_SUCCESS"
  | "LOGIN_FAILED"
  | "LOGOUT"
  | "SESSION_EXPIRED"
  | "TOKEN_REFRESH"
  | "SSO_LOGIN"
  | "PASSWORD_RESET"
  | "PAGE_VIEW";

export type AccessSurface = "FIRM_APP" | "PORTAL";

export interface AccessEvent {
  uid: string;
  occurredAt: string;
  eventType: AccessEventType;
  surface: AccessSurface;
  userUid: string | null;
  userEmail: string | null;
  sessionId: string | null;
  ipAddress: string | null;
  ipMasked: boolean;
  location: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  countryCode: string | null;
  latitude: number | null;
  longitude: number | null;
  browser: string | null;
  browserVersion: string | null;
  os: string | null;
  osVersion: string | null;
  deviceType: string | null;
  userAgent: string | null;
  path: string | null;
  pageTitle: string | null;
  detail: string | null;
}

export interface AccessSession {
  sessionId: string | null;
  startedAt: string;
  endedAt: string;
  surface: AccessSurface;
  endedBy: "LOGOUT" | "SESSION_EXPIRED" | null;
  events: AccessEvent[];
}

export interface AccessEventFilters {
  user?: string;
  eventType?: string;
  surface?: string;
  country?: string;
  ip?: string;
  /** Local calendar dates, YYYY-MM-DD. */
  dateFrom?: string;
  dateTo?: string;
}

export const ACCESS_EVENT_LABELS: Record<AccessEventType, string> = {
  LOGIN_SUCCESS: "Signed in",
  LOGIN_FAILED: "Sign-in failed",
  LOGOUT: "Signed out",
  SESSION_EXPIRED: "Session expired",
  TOKEN_REFRESH: "Session refreshed",
  SSO_LOGIN: "Signed in (SSO)",
  PASSWORD_RESET: "Password reset",
  PAGE_VIEW: "Page view",
};

export const SURFACE_LABELS: Record<AccessSurface, string> = {
  FIRM_APP: "Firm app",
  PORTAL: "Client portal",
};

const DEVICE_LABELS: Record<string, string> = {
  DESKTOP: "Desktop",
  MOBILE: "Mobile",
  TABLET: "Tablet",
  BOT: "Bot",
  UNKNOWN: "Unknown device",
};

export function deviceLabel(event: Pick<AccessEvent, "browser" | "browserVersion" | "os" | "deviceType">): string {
  const browser = event.browser ? `${event.browser}${event.browserVersion ? ` ${event.browserVersion.split(".")[0]}` : ""}` : null;
  const parts = [browser, event.os].filter(Boolean).join(" on ");
  const kind = DEVICE_LABELS[event.deviceType || "UNKNOWN"] || event.deviceType || "Unknown device";
  return parts ? `${parts} · ${kind}` : kind;
}
