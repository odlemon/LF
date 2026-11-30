"use client";

import React, { useEffect, useState } from "react";
import { useDialog } from "./useDialog";
import { HiX } from "react-icons/hi";

interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  /** One line under the title, for what the drawer is about. */
  description?: React.ReactNode;
  children: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl" | "2xl" | "3xl" | "full";
}

const sizeClasses = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
  "2xl": "max-w-5xl",
  "3xl": "max-w-7xl",
  full: "max-w-full",
};

/**
 * A panel that slides in from the right over the page, and slides back out when closed. It stays mounted for the
 * length of the exit animation; with reduced motion the animations last a millisecond, so it still unmounts.
 */
export function Drawer({ isOpen, onClose, title, description, children, size = "xl" }: DrawerProps) {
  const { titleId, dialogProps } = useDialog(isOpen, onClose);
  const [rendered, setRendered] = useState(isOpen);
  if (isOpen && !rendered) setRendered(true);
  const closing = rendered && !isOpen;

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!rendered) return null;

  const widthClass = sizeClasses[size] || sizeClasses.xl;
  const motionReduce = "motion-reduce:[animation-duration:1ms]";

  return (
    <div className={`fixed inset-0 z-50 overflow-hidden flex justify-end ${closing ? "pointer-events-none" : ""}`}>
      {/* Overlay backdrop -- a plain div, never focusable or announced, so the accessible
          name for dismissing this drawer belongs on the button below instead. */}
      <div
        className={`fixed inset-0 bg-black/40 backdrop-blur-sm ${closing ? "animate-fade-out" : "animate-fade-in"} ${motionReduce}`}
        onClick={onClose}
      />

      {/* Slide panel */}
      <div
        {...dialogProps}
        aria-hidden={closing || undefined}
        onAnimationEnd={(event) => {
          if (closing && event.target === event.currentTarget) setRendered(false);
        }}
        className={`relative ${widthClass} w-full bg-surface shadow-2xl flex flex-col h-full z-50 focus:outline-none border-l border-border/40 ${closing ? "animate-slide-out-right" : "animate-slide-in-right"} ${motionReduce}`}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-border flex items-start justify-between gap-4 shrink-0 bg-surface">
          <div className="min-w-0">
            <h2 id={titleId} className="text-base font-bold text-ink tracking-tight">
              {title}
            </h2>
            {description && <p className="mt-1 text-sm text-ink/60">{description}</p>}
          </div>
          <button
            onClick={onClose}
            type="button"
            aria-label={`Close ${title}`}
            className="-mr-2 shrink-0 p-2 text-ink/60 hover:text-ink/70 rounded-lg hover:bg-field transition-colors cursor-pointer"
          >
            <HiX className="w-5 h-5" />
          </button>
        </div>

        {/* Content body */}
        <div className="flex-1 overflow-y-auto rates-scrollable p-6 bg-field/10">
          {children}
        </div>
      </div>
    </div>
  );
}
