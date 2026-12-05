export function formatCurrency(value: number, currencyCode: string = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currencyCode,
  }).format(value);
}

/**
 * Turn whatever the API sent into a Date, or null.
 *
 * A bare `YYYY-MM-DD` is a calendar date, and `new Date()` reads it as UTC midnight — which
 * renders as the previous day for anyone west of Greenwich. Pinning it to local midnight keeps
 * the date the backend meant. Anything carrying a time is already unambiguous and is parsed
 * as-is; the two shapes are handled here precisely so callers do not have to know which one a
 * given field is, which is the mistake that produced "Invalid Date" in the transactions table.
 */
function toDate(value: string | Date | null | undefined): Date | null {
  if (value == null || value === "") return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  // A payload that breaks the declared type (an array or a number) reads as absent rather than
  // taking down the whole page in a render error.
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = new Date(/^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? `${trimmed}T00:00:00` : trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** An em dash, not "Invalid Date" — a missing timestamp should read as absent, not as broken. */
export const NO_DATE = "—";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * The one date style used across the firm app and the client portal: "30 Nov 2026".
 * Built by hand rather than through Intl so every browser and locale renders the same text.
 */
export function formatDate(dateString: string | Date | null | undefined): string {
  const date = toDate(dateString);
  if (!date) return NO_DATE;
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** A "2026-11" month key in the shared style: "Nov 2026". Anything else is returned unchanged. */
export function formatYearMonth(month: string | null | undefined): string {
  const match = /^(\d{4})-(\d{2})$/.exec(month ?? "");
  if (!match) return month || NO_DATE;
  const index = Number(match[2]) - 1;
  return index >= 0 && index < 12 ? `${MONTHS[index]} ${match[1]}` : month!;
}

/** "30 Nov 2026, 14:05" — the shared date style plus a 24-hour local time. */
export function formatDateTime(dateString: string | Date | null | undefined): string {
  const date = toDate(dateString);
  if (!date) return NO_DATE;
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${formatDate(date)}, ${hh}:${mm}`;
}

export function formatPercentage(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  }).format(value / 100);
}

export function formatRelativeTime(dateString: string | Date | null | undefined): string {
  const d = toDate(dateString);
  if (!d) return NO_DATE;
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHrs = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHrs / 24);

  if (diffMs < 0) return "Just now";
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHrs < 24) return `${diffHrs}h ago`;
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 30) return `${diffDays} days ago`;

  return formatDate(d);
}

/** "1 page", "3 pages": a count with its noun, singular for exactly one. */
export function formatCount(n: number, singular: string, plural = `${singular}s`): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

/** Today as a YYYY-MM-DD calendar date in the user's own timezone (not UTC, which is a day off for part of every day). */
export function localToday(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}
