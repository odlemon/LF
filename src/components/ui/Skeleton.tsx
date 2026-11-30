import React from "react";

/** One pulsing placeholder bar. Size and shape come from `className` (e.g. "h-3.5 w-32"). */
export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`block animate-pulse rounded-lg bg-ink/[0.07] ${className}`} />;
}

const LINE_WIDTHS = ["w-3/5", "w-11/12", "w-4/5", "w-2/3", "w-5/6"];

export interface SkeletonLinesProps {
  /** Read to screen readers in place of the bars, e.g. "Loading notices". */
  label: string;
  lines?: number;
  className?: string;
}

/**
 * Loading placeholder for a block of content: a few text-height bars of varied width, announced to
 * assistive technology as busy. Use instead of "Loading…" text.
 */
export function SkeletonLines({ label, lines = 3, className = "" }: SkeletonLinesProps) {
  return (
    <div role="status" aria-busy="true" className={`space-y-2.5 ${className}`}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className={`h-3.5 ${LINE_WIDTHS[i % LINE_WIDTHS.length]}`} />
      ))}
    </div>
  );
}

/** Loading placeholder for a grid of stat tiles: a small caption bar over a figure bar per tile. */
export function SkeletonTiles({ label, tiles = 4, className = "" }: { label: string; tiles?: number; className?: string }) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: tiles }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-border/60 bg-field p-4">
          <Skeleton className="h-2.5 w-20" />
          <Skeleton className="mt-3 h-6 w-12" />
        </div>
      ))}
    </div>
  );
}

/** Inline placeholder for a single word or value inside a sentence, button or badge. */
export function SkeletonInline({ label, className = "w-24" }: { label: string; className?: string }) {
  return (
    <span role="status" aria-busy="true" className="inline-flex align-middle">
      <span className="sr-only">{label}</span>
      <Skeleton className={`h-3 ${className}`} />
    </span>
  );
}
