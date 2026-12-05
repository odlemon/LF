"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";

/** Card shell shared by every dashboard module: one radius, one border, one elevation. */
export const CARD =
  "rounded-[2rem] border border-border/70 bg-surface shadow-[0_1px_2px_rgba(10,10,10,0.04),0_12px_32px_-20px_rgba(10,10,10,0.18)]";

export const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-surface";

export function SectionHeader({ eyebrow, title, aside, id }: { eyebrow: string; title: string; aside?: ReactNode; id?: string }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink/60">{eyebrow}</p>
        <h2 id={id} className="mt-1 text-base font-semibold tracking-tight text-ink sm:text-lg">{title}</h2>
      </div>
      {aside}
    </div>
  );
}

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(q.matches);
    sync();
    q.addEventListener("change", sync);
    return () => q.removeEventListener("change", sync);
  }, []);
  return reduced;
}

/** True once the dashboard has animated its figures in this session; later mounts show them at once. */
let counted = false;

const NUMBER = /^([^\d-]*)(-?\d[\d,]*(?:\.\d+)?)(.*)$/;

/**
 * A figure that counts up from zero on the first load only. The text that ends up on screen is
 * always the exact string from the server: the animation only interpolates the digits and then
 * hands the original back, so a figure can never be rounded differently from the other surfaces.
 */
export function CountUp({ text, className = "" }: { text: string; className?: string }) {
  const reduced = usePrefersReducedMotion();
  const [shown, setShown] = useState(text);
  const playing = useRef(false);

  useEffect(() => {
    const m = NUMBER.exec(text);
    if (counted || reduced || !m || playing.current) {
      counted = true;
      return;
    }
    playing.current = true;
    const [, pre, num, post] = m;
    const target = Number(num.replace(/,/g, ""));
    const decimals = num.includes(".") ? num.split(".")[1].length : 0;
    const start = performance.now();
    const dur = 700;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      if (t < 1) {
        setShown(`${pre}${(target * eased).toFixed(decimals)}${post}`);
        raf = requestAnimationFrame(tick);
      } else {
        counted = true;
        setShown(text);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      playing.current = false;
    };
  }, [text, reduced]);

  return (
    <span className={`tabular-nums ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{shown === text ? text : shown}</span>
    </span>
  );
}

/** A line with a soft fill. The last point can be marked as still running (dashed). */
export function Sparkline({ values, partialLast = false, className = "" }: { values: number[]; partialLast?: boolean; className?: string }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const x = (i: number) => (i / (values.length - 1)) * 100;
  const y = (v: number) => (max === min ? 16 : 28 - ((v - min) / span) * 24);
  const pts = values.map((v, i) => [x(i), y(v)] as const);
  const solid = partialLast ? pts.slice(0, -1) : pts;
  const line = solid.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(2)} ${py.toFixed(2)}`).join(" ");
  const tail = partialLast ? `M${pts[pts.length - 2][0].toFixed(2)} ${pts[pts.length - 2][1].toFixed(2)} L${pts[pts.length - 1][0].toFixed(2)} ${pts[pts.length - 1][1].toFixed(2)}` : "";
  const area = `${line} L${solid[solid.length - 1][0].toFixed(2)} 32 L0 32 Z`;
  const last = pts[pts.length - 1];
  return (
    <span aria-hidden="true" className={`relative block h-8 w-full text-ink ${className}`}>
      <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="h-full w-full overflow-visible">
        <path d={area} fill="currentColor" fillOpacity={0.07} />
        <path d={line} fill="none" stroke="currentColor" strokeOpacity={0.7} strokeWidth={1.75} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
        {tail && <path d={tail} fill="none" stroke="currentColor" strokeOpacity={0.5} strokeWidth={1.75} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />}
      </svg>
      <span className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink" style={{ left: `${last[0]}%`, top: `${(last[1] / 32) * 100}%` }} />
    </span>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={`group inline-flex min-h-11 items-center gap-1 rounded-full text-xs font-semibold text-ink md:min-h-0 ${FOCUS}`}>
      {children}
    </Link>
  );
}
