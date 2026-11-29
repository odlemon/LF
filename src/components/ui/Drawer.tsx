"use client";

import React, { useEffect, useId, useRef } from "react";
import { HiX } from "react-icons/hi";

interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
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

export function Drawer({ isOpen, onClose, title, children, size = "xl" }: DrawerProps) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  // Focus moves into the drawer when it opens and returns to whatever opened it when it closes, so keyboard and
  // screen-reader users land in the panel they just opened.
  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    return () => opener?.focus();
  }, [isOpen]);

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

  // Escape closes the drawer while it is open. Controls that handle Escape themselves (for example an open Select) stop
  // the event before it reaches the document, and a handled event is ignored here as well.
  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const widthClass = sizeClasses[size] || sizeClasses.xl;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
      {/* Overlay backdrop -- a plain div, never focusable or announced, so the accessible
          name for dismissing this drawer belongs on the button below instead. */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity duration-300 animate-fade-in"
        onClick={onClose}
      />

      {/* Slide panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative ${widthClass} w-full bg-surface shadow-2xl flex flex-col h-full z-50 transform transition-transform duration-300 ease-out border-l border-border/40 animate-slide-in-right`}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-border flex items-center justify-between shrink-0 bg-surface">
          <h2 id={titleId} className="text-base font-bold text-ink tracking-tight">
            {title}
          </h2>
          <button
            ref={closeRef}
            onClick={onClose}
            type="button"
            aria-label={`Close ${title}`}
            className="p-2 text-ink/60 hover:text-ink/70 rounded-lg hover:bg-field transition-colors cursor-pointer"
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
