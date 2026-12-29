"use client";

import { useId, useState } from "react";
import { Badge, type BadgeVariant } from "./Badge";

/** Shows the server's rule and counts on pointer hover, keyboard focus and tap. */
export function ConfidenceTooltip({ level, explanation }: {
  level?: "HIGH" | "MEDIUM" | "LOW" | "NONE" | "UNAVAILABLE" | null;
  explanation?: string | null;
}) {
  const id = useId();
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const shown = level && explanation ? level : "UNAVAILABLE";
  const variants: Record<NonNullable<typeof level>, BadgeVariant> = { HIGH: "success", MEDIUM: "warning", LOW: "error", NONE: "neutral", UNAVAILABLE: "neutral" };
  const open = (hover || focus) && !dismissed && !!explanation;
  return (
    <span className="relative inline-flex" onMouseEnter={() => { setHover(true); setDismissed(false); }}
      onMouseLeave={() => setHover(false)}>
      <button type="button" aria-describedby={open ? id : undefined}
        aria-label={shown === "UNAVAILABLE" ? "Confidence unavailable" : shown.toLowerCase() + " confidence"}
        onFocus={() => { setFocus(true); setDismissed(false); }}
        onBlur={() => setFocus(false)}
        onClick={() => setDismissed(false)}
        onKeyDown={(event) => { if (event.key === "Escape") setDismissed(true); }}
        className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
        <Badge variant={variants[shown]}>{shown === "UNAVAILABLE" ? "Confidence unavailable" : shown.toLowerCase() + " confidence"}</Badge>
      </button>
      {open && <span id={id} role="tooltip"
        className="absolute right-0 top-full z-50 mt-2 w-72 max-w-[75vw] rounded-xl border border-border bg-surface p-3 text-left text-xs font-normal leading-5 text-ink shadow-lg">
        {explanation}
      </span>}
    </span>
  );
}
