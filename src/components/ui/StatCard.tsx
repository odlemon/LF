import React from "react";

/** The platform stat card: the same tile the main dashboard uses for its KPIs. */
export function StatCard({ label, value, caption, className = "" }: {
  label: React.ReactNode;
  value: React.ReactNode;
  caption?: React.ReactNode;
  className?: string;
}) {
  return (
    <article className={`min-w-0 rounded-[2rem] border border-border/70 bg-surface p-4 ${className}`}>
      <p className="truncate text-[10px] font-bold uppercase leading-tight tracking-[0.11em] text-ink/60">{label}</p>
      <p className="mt-2 text-xl font-semibold tracking-tight text-ink tabular-nums sm:text-2xl">{value}</p>
      {caption && <p className="mt-1 text-[10px] leading-snug text-ink/60">{caption}</p>}
    </article>
  );
}
