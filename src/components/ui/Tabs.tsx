"use client";

import React, { useEffect, useRef, useState } from "react";

export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  count?: number;
  icon?: React.ComponentType<{ className?: string }>;
}

interface TabsProps<T extends string> {
  tabs: TabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  className?: string;
  /** For a long/dynamic tab set that should scroll horizontally instead of wrapping. */
  scrollable?: boolean;
}

interface IndicatorRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Canonical filter/segment tab bar. A single indicator pill slides between tabs
 * (measured off the active button's offsetLeft/Top so it tracks wrapped rows too)
 * rather than each tab independently flipping its own background — that read as a
 * row of buttons, not a connected tab control.
 */
export function Tabs<T extends string>({
  tabs,
  activeId,
  onChange,
  className = "",
  scrollable = false,
}: TabsProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [indicator, setIndicator] = useState<IndicatorRect | null>(null);

  const measure = () => {
    const el = tabRefs.current.get(activeId);
    if (!el) return;
    setIndicator({
      left: el.offsetLeft,
      top: el.offsetTop,
      width: el.offsetWidth,
      height: el.offsetHeight,
    });
  };

  // The ResizeObserver below is set up once on mount and lives for the component's whole
  // lifetime, so a callback that closes over `measure` directly would keep calling the
  // mount-time version forever — permanently targeting whichever tab was active on mount.
  // It fired on nearly every click (switching tabs changes the content below, which resizes
  // this container) and kept resetting the indicator back to the first tab a beat after the
  // real click handler had already moved it — a visible flicker between the two positions.
  // Routing every re-measure through a ref that's updated on each render keeps every caller,
  // including long-lived observers, reading the current tab's position.
  const measureRef = useRef(measure);
  // Declared before the measuring effects so it runs first on every commit.
  useEffect(() => {
    measureRef.current = measure;
  });

  useEffect(() => {
    measure();
    // A tab bar mounted inside a modal or drawer that is still animating in (opacity/scale
    // transition) can report a stale layout on this first measurement, leaving the indicator
    // parked wherever it was first — and wrongly — measured, never catching up to the actual
    // active tab. Re-measure a frame later and again once a typical entrance transition would
    // have finished; a correct measurement re-applied is a harmless no-op.
    const raf = requestAnimationFrame(() => measureRef.current());
    const timeout = setTimeout(() => measureRef.current(), 350);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, tabs]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measureRef.current());
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // 21px = half the single-row height (h-8 tab + p-1 + border): a perfect pill on one row, but
  // a rounded rectangle — never a stretched oval — when the tabs wrap onto a second row.
  return (
    <div
      ref={containerRef}
      role="tablist"
      className={`relative inline-flex max-w-full gap-1 border border-border bg-field p-1 ${
        scrollable ? "flex-nowrap overflow-x-auto rates-scrollable rounded-full" : "flex-wrap rounded-[21px]"
      } ${className}`}
    >
      {indicator && (
        <span
          aria-hidden="true"
          className="absolute rounded-full bg-ink shadow-sm transition-[left,top,width,height] duration-300 ease-out"
          style={{ left: indicator.left, top: indicator.top, width: indicator.width, height: indicator.height }}
        />
      )}
      {tabs.map((tab) => {
        const isActive = tab.id === activeId;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            ref={(node) => {
              if (node) tabRefs.current.set(tab.id, node);
              else tabRefs.current.delete(tab.id);
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`relative z-10 inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/30 ${
              isActive ? "text-on-primary" : "text-ink/60 hover:text-ink"
            }`}
          >
            {Icon && <Icon className="h-4 w-4 shrink-0" />}
            {tab.label}
            {typeof tab.count === "number" && (
              <span
                className={`ml-1.5 text-[11px] tabular-nums ${isActive ? "text-on-primary/70" : "text-ink/60"}`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
