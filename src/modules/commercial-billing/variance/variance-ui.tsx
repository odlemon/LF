"use client";

import { Badge } from "@/components/ui/Badge";
import type { BadgeVariant } from "@/components/ui/Badge";
import { money } from "../billing-ui";
import type { DiscrepancyKind, ItemStatus, ResolutionKind, VarianceKind } from "./rate-variance.types";

export const KIND_LABELS: Record<VarianceKind, string> = {
  MATCH: "Match",
  OVER: "Over agreed",
  UNDER: "Under agreed",
  NO_AGREED_RATE: "No agreed rate",
  AMBIGUOUS: "Ambiguous rate",
  CURRENCY_MISMATCH: "Currency mismatch",
};

export const DISCREPANCY_KINDS: DiscrepancyKind[] = ["OVER", "UNDER", "NO_AGREED_RATE", "AMBIGUOUS", "CURRENCY_MISMATCH"];

export const STATUS_LABELS: Record<ItemStatus, string> = { OPEN: "Open", ASSIGNED: "Assigned", RESOLVED: "Resolved" };

export const RESOLUTION_LABELS: Record<ResolutionKind, string> = {
  CORRECTED_IN_PMS: "Corrected in PMS",
  AGREEMENT_AMENDED: "Agreement amended",
  ACCEPTED_AS_BILLED: "Accepted as billed",
  WRITE_OFF: "Write-off",
};

const KIND_VARIANTS: Record<VarianceKind, BadgeVariant> = {
  MATCH: "success", OVER: "error", UNDER: "info", NO_AGREED_RATE: "neutral", AMBIGUOUS: "warning", CURRENCY_MISMATCH: "warning",
};

const STATUS_VARIANTS: Record<ItemStatus, BadgeVariant> = { OPEN: "warning", ASSIGNED: "primary", RESOLVED: "success" };

export function KindBadge({ kind }: { kind: VarianceKind }) {
  return <Badge variant={KIND_VARIANTS[kind]} className="whitespace-nowrap">{KIND_LABELS[kind]}</Badge>;
}

export function ItemStatusBadge({ status }: { status: ItemStatus }) {
  return <Badge variant={STATUS_VARIANTS[status]} className="whitespace-nowrap">{STATUS_LABELS[status]}</Badge>;
}

export function RecurringBadge() {
  return <Badge variant="error" className="whitespace-nowrap !bg-transparent">Recurring</Badge>;
}

/** Money in its own currency; never converted. Falls back to a plain figure for an unknown code. */
export function amount(value: number | null | undefined, currency: string, signed = false) {
  if (value == null) return "—";
  let text: string;
  try {
    text = money(value, currency);
  } catch {
    text = `${value.toFixed(2)} ${currency}`;
  }
  return signed && value > 0 ? `+${text}` : text;
}

export function percent(ratio: number | null | undefined) {
  return ratio == null ? "—" : `${(ratio * 100).toFixed(1)}%`;
}

export function hours(value: number) {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);
}

export function dateTime(value: string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function subjectLabel(subjectType: "TIMEKEEPER" | "GRADE", subject: string) {
  return subjectType === "TIMEKEEPER" ? `Timekeeper ${subject}` : `Grade ${subject}`;
}
