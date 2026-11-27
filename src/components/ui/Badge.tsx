import React from "react";

export type BadgeVariant =
  | "neutral"
  | "primary"
  | "success"
  | "warning"
  | "error"
  | "info";

export interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
  /** "md" is the prominent pill for a headline status; defaults to the compact "sm". */
  size?: "sm" | "md";
  /** Tooltip — pass the full text when the label may be truncated in a narrow column. */
  title?: string;
}

const VARIANT_STYLES: Record<BadgeVariant, string> = {
  neutral: "bg-hover text-ink/80 border-border",
  primary: "bg-primary/10 text-primary border-primary/10",
  success:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50",
  warning:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800/40",
  error:
    "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/50",
  info: "bg-blue-50 text-blue-700 border-blue-100 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900/50",
};

/**
 * Canonical status/label pill, extracted from the dominant ad-hoc pattern already
 * repeated across pricing requests, negotiations, approvals, analytics and data-room:
 * rounded-full — matching Button's pill radius, so a badge and a control read as the
 * same design language rather than two competing radius scales — text-[10px]
 * font-bold uppercase tracking-wider, bordered.
 */
export function Badge({ variant = "neutral", children, className = "", size = "sm", title }: BadgeProps) {
  // A pill must stay a pill: whitespace-nowrap + a fixed height mean a long label can never wrap
  // into a two-line lozenge. Callers that need a multi-line explanation put it beside the badge
  // (muted helper text), not inside it. max-w-full + overflow-hidden keep a very long label inside
  // its column; pass `title` so the clipped text is still reachable.
  return (
    <span
      title={title}
      className={`inline-flex max-w-full shrink-0 items-center gap-1 overflow-hidden whitespace-nowrap rounded-full font-bold uppercase leading-none tracking-wider border ${size === "md" ? "h-7 px-3.5 text-xs" : "h-6 px-2.5 text-[10px]"} ${VARIANT_STYLES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
