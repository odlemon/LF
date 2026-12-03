import React from "react";

export interface CheckboxCardProps {
  label: string;
  /** One quiet line under the label saying what ticking it does. */
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * A tick box shown as a bordered card: a square that fills black (white in dark mode) with a tick when on, and a
 * card whose border darkens with it. The native input stays in the page for keyboard and screen-reader use.
 */
export function CheckboxCard({ label, description, checked, onChange, disabled = false, className = "" }: CheckboxCardProps) {
  return (
    <label
      className={`group relative flex min-w-[13rem] flex-1 cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3 text-left transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ink/30 has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-surface ${
        checked ? "border-ink bg-ink/[0.04]" : "border-border bg-surface hover:border-ink/40"
      } ${disabled ? "cursor-not-allowed opacity-55" : ""} ${className}`}
    >
      <input
        type="checkbox"
        className="peer sr-only"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span
        aria-hidden="true"
        className={`mt-0.5 flex size-[1.15rem] shrink-0 items-center justify-center rounded-md border transition-colors duration-150 ${
          checked ? "border-ink bg-ink text-surface" : "border-ink/30 bg-surface text-transparent group-hover:border-ink/60"
        }`}
      >
        <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 8.5l3 3 6-6.5" />
        </svg>
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold leading-5 text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-xs leading-5 text-ink/55">{description}</span>}
      </span>
    </label>
  );
}
