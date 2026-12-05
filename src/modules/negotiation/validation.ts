import { apiErrorMessage } from "../../lib/apiError.ts";
import type { NegotiationLineCommand } from "./types.ts";

/** Mirrors the server's counter and reject rules (D-98) so the user sees the problem before submitting. */
export const MAX_COUNTER_LINES = 100;
export const MAX_LINE_HOURS = 10_000;
export const MAX_LINE_RATE = 100_000;
export const MAX_COMMENT_LENGTH = 2_000;
export const MAX_COVER_MESSAGE_LENGTH = 2_000;
export const MIN_REJECT_REASON_LENGTH = 3;

export interface CounterValidationInput {
  lines: NegotiationLineCommand[];
  discountPct?: number | null;
  comment?: string | null;
  /** The firm may price a line at 0 on purpose; the client may not. */
  party: "FIRM" | "CLIENT";
}

function lineLabel(line: NegotiationLineCommand, index: number): string {
  return (
    line.feeEarnerLevelName?.trim() ||
    line.feeEarnerLevelCode?.trim() ||
    `Line ${index + 1}`
  );
}

/** Returns every problem found, in reading order; an empty list means the counter may be sent. */
export function validateCounter(input: CounterValidationInput): string[] {
  const errors: string[] = [];
  const { lines, party } = input;
  if (lines.length === 0) {
    errors.push("A counter needs at least one rate line.");
  }
  if (lines.length > MAX_COUNTER_LINES) {
    errors.push(`A counter can have at most ${MAX_COUNTER_LINES} lines.`);
  }
  const seen = new Set<string>();
  lines.forEach((line, i) => {
    const label = lineLabel(line, i);
    const hours = Number(line.hours);
    const rate = Number(line.hourlyRate);
    if (!Number.isFinite(hours) || hours <= 0 || hours > MAX_LINE_HOURS) {
      errors.push(
        `${label}: hours must be above 0 and at most ${MAX_LINE_HOURS.toLocaleString("en-US")}.`
      );
    }
    const rateTooLow = party === "CLIENT" ? rate <= 0 : rate < 0;
    if (!Number.isFinite(rate) || rateTooLow || rate > MAX_LINE_RATE) {
      errors.push(
        `${label}: hourly rate must be ${party === "CLIENT" ? "above 0" : "0 or more"} and at most ${MAX_LINE_RATE.toLocaleString("en-US")}.`
      );
    }
    const grade = (line.feeEarnerLevelCode || line.feeEarnerLevelUid || "").trim().toLowerCase();
    if (grade) {
      if (seen.has(grade)) errors.push(`${label}: only one rate per grade is allowed.`);
      seen.add(grade);
    }
  });
  if (input.discountPct != null) {
    const d = Number(input.discountPct);
    if (!Number.isFinite(d) || d < 0 || d > 100) {
      errors.push("Discount must be between 0 and 100.");
    }
  }
  if ((input.comment ?? "").length > MAX_COMMENT_LENGTH) {
    errors.push(`The note can be at most ${MAX_COMMENT_LENGTH.toLocaleString("en-US")} characters.`);
  }
  return errors;
}

/** A rejection by either party needs a reason of 3 or more characters. */
export function validateRejectReason(comment: string | null | undefined): string | null {
  return (comment ?? "").trim().length >= MIN_REJECT_REASON_LENGTH
    ? null
    : `Give a reason of at least ${MIN_REJECT_REASON_LENGTH} characters.`;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export function isValidEmail(value: string | null | undefined): boolean {
  return EMAIL_RE.test((value ?? "").trim());
}

/** Local calendar date as yyyy-mm-dd, for <input type="date" min=...>. */
export function todayIsoDate(now: Date = new Date()): string {
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${m}-${d}`;
}

/** True when the yyyy-mm-dd date is today or later. */
export function isTodayOrLater(date: string, now: Date = new Date()): boolean {
  return date >= todayIsoDate(now);
}

const GUIDELINE_REFUSAL = "This counter-offer breaks the client's terms";

/**
 * Turns a failed API call into lines for an inline error. The server's guideline refusal carries its
 * reasons in one sentence-separated message; those become a list. Anything else stays one line.
 */
export function serverErrorLines(err: unknown, fallback: string): string[] {
  const message = apiErrorMessage(err, fallback);
  if (message.startsWith(GUIDELINE_REFUSAL)) {
    const parts = message.split(/(?<=[.)])\s+/).map((p) => p.trim()).filter(Boolean);
    if (parts.length > 1) return parts;
  }
  return [message];
}
