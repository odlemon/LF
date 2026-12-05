import React from "react";

/** One pulsing placeholder bar. Size and shape come from `className` (e.g. "h-3.5 w-32"). */
export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`block animate-pulse motion-reduce:animate-none rounded-lg bg-ink/[0.07] ${className}`} />;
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

/** A card-shaped placeholder: title bar plus text lines, in the same rounded shell as the real cards. */
export function SkeletonCard({ label, lines = 3, className = "" }: { label?: string; lines?: number; className?: string }) {
  return (
    <div
      {...(label ? { role: "status", "aria-busy": true } : { "aria-hidden": true })}
      className={`rounded-[2rem] border border-border/70 bg-surface p-5 ${className}`}
    >
      {label && <span className="sr-only">{label}</span>}
      <Skeleton className="h-3 w-28" />
      <div className="mt-4 space-y-2.5">
        {Array.from({ length: lines }).map((_, i) => (
          <Skeleton key={i} className={`h-3.5 ${LINE_WIDTHS[i % LINE_WIDTHS.length]}`} />
        ))}
      </div>
    </div>
  );
}

/** One KPI tile: caption, figure, delta. Same height as the live tile (h-24) so nothing shifts. */
export function SkeletonKpiTile({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`flex h-24 flex-col justify-between rounded-[2rem] border border-border/70 bg-surface p-4 ${className}`}>
      <Skeleton className="h-2.5 w-20" />
      <Skeleton className="h-6 w-16" />
      <Skeleton className="h-2.5 w-24" />
    </div>
  );
}

const BAR_HEIGHTS = ["h-1/3", "h-1/2", "h-2/3", "h-2/5", "h-3/4", "h-3/5", "h-1/2", "h-4/5"];

/** A chart panel: heading bar over a row of bars of varied height. Pass the real panel's height in `className`. */
export function SkeletonChart({ label, className = "h-64" }: { label?: string; className?: string }) {
  return (
    <div
      {...(label ? { role: "status", "aria-busy": true } : { "aria-hidden": true })}
      className={`flex flex-col rounded-[2rem] border border-border/70 bg-surface p-5 ${className}`}
    >
      {label && <span className="sr-only">{label}</span>}
      <Skeleton className="h-3 w-32" />
      <div className="mt-5 flex min-h-0 flex-1 items-end gap-2.5">
        {BAR_HEIGHTS.map((h, i) => (
          <Skeleton key={i} className={`flex-1 rounded-md ${h}`} />
        ))}
      </div>
    </div>
  );
}

/** A table-shaped placeholder (header strip plus rows) for list views that are not already inside a <table>. */
export function SkeletonTable({ label, rows = 5, className = "" }: { label: string; rows?: number; className?: string }) {
  return (
    <div role="status" aria-busy="true" className={`overflow-hidden rounded-[2rem] border border-border/70 bg-surface ${className}`}>
      <span className="sr-only">{label}</span>
      <div className="border-b border-border/70 px-6 py-4"><Skeleton className="h-2.5 w-40" /></div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-6 border-b border-border/50 px-6 py-5 last:border-b-0">
          <Skeleton className="h-3.5 w-1/4" />
          <Skeleton className="h-3.5 w-1/5" />
          <Skeleton className="ml-auto h-3.5 w-16" />
        </div>
      ))}
    </div>
  );
}

/** A whole-page placeholder: heading block, a row of tiles, then two panels. The default route-level fallback. */
export function SkeletonPage({ label = "Loading", tiles = 4, className = "" }: { label?: string; tiles?: number; className?: string }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={`mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-5 pt-6 sm:gap-7 sm:px-8 sm:pt-8 ${className}`}>
      <span className="sr-only">{label}</span>
      <div className="flex flex-col gap-2.5">
        <Skeleton className="h-2.5 w-36" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-3.5 w-80 max-w-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: tiles }).map((_, i) => <SkeletonKpiTile key={i} />)}
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <SkeletonCard lines={4} className="h-56" />
        <SkeletonCard lines={4} className="h-56" />
      </div>
    </div>
  );
}

/** Failed first load: say so, and offer a retry. Use in place of an endless skeleton. */
export function LoadError({ title, message, onRetry, className = "" }: { title: string; message?: string | null; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={`mx-auto flex min-h-[40vh] w-full max-w-md flex-col items-center justify-center gap-2 px-5 text-center ${className}`}>
      <p className="text-sm font-semibold text-ink/70">{title}</p>
      {message && <p className="text-sm text-ink/60">{message}</p>}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 cursor-pointer rounded-full bg-ink px-5 py-2 text-sm font-semibold text-on-primary transition-opacity hover:opacity-90"
        >
          Try again
        </button>
      )}
    </div>
  );
}
