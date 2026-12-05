"use client";

import React, { useId, useState, useRef, useEffect, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { HiChevronDown as ChevronDownIcon, HiCheck as CheckIcon } from "react-icons/hi";

type ListPosition = { top?: number; bottom?: number; left: number; width: number; maxHeight: number };

const GAP = 8;
const EDGE = 8;
const PREFERRED_HEIGHT = 224; // the former max-h-56
const MIN_WIDTH = 192; // the former min-w-[12rem]

/** Below the trigger when it fits (or there is more room below), otherwise above; kept inside the viewport. */
export function listPosition(trigger: { top: number; bottom: number; left: number; width: number }, viewportWidth: number, viewportHeight: number): ListPosition {
  const width = Math.min(Math.max(trigger.width, MIN_WIDTH), viewportWidth - EDGE * 2);
  const left = Math.min(Math.max(trigger.left, EDGE), viewportWidth - EDGE - width);
  const below = viewportHeight - trigger.bottom - GAP - EDGE;
  const above = trigger.top - GAP - EDGE;
  if (below >= PREFERRED_HEIGHT || below >= above) {
    return { top: trigger.bottom + GAP, left, width, maxHeight: Math.max(Math.min(PREFERRED_HEIGHT, below), 96) };
  }
  return { bottom: viewportHeight - trigger.top + GAP, left, width, maxHeight: Math.min(PREFERRED_HEIGHT, above) };
}

interface SelectOption {
  value: string;
  label: string;
  description?: string;
}

interface SelectProps {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  error?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  /**
   * Which of the two form languages already in the codebase this instance speaks.
   *
   * "platform" is the workspace: pill triggers, small bold uppercase-ish text. "marketing" is
   * the landing site's forms: larger type, softer radius, sentence case. Both already existed;
   * naming them here is what lets one component serve both instead of the landing site keeping
   * a native <select> because the shared one looked wrong next to its siblings.
   */
  variant?: "platform" | "marketing";
  /** Render without the built-in label when the caller supplies its own. */
  id?: string;
  /** Accessible name for the trigger when there is no visible `label` (or to override it). */
  ariaLabel?: string;
  /** When set, a hidden input carries the value so the field takes part in native form submission. */
  name?: string;
}

export function Select({
  options,
  value,
  onChange,
  placeholder = "Choose option...",
  label,
  error,
  disabled = false,
  required = false,
  className = "",
  variant = "platform",
  id,
  ariaLabel,
  name,
}: SelectProps) {
  const marketing = variant === "marketing";
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<ListPosition>();
  const labelId = useId();
  const valueId = useId();

  // Close when clicked outside (the list lives in a portal, so it counts as inside too)
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (dropdownRef.current?.contains(target) || listRef.current?.contains(target)) return;
      setIsOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // The list renders in a portal on <body> so a modal's or card's overflow never clips it.
  // It follows the trigger while anything scrolls, and opens upward when there is no room below.
  useLayoutEffect(() => {
    if (!isOpen) return;
    const place = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      setPosition(listPosition(trigger.getBoundingClientRect(), window.innerWidth, window.innerHeight));
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [isOpen]);

  const selectedOption = options.find((opt) => opt.value === value);

  const handleSelect = (val: string) => {
    onChange(val);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  // Keyboard: when the list opens, focus moves into it (it lives in a portal, outside the tab order);
  // arrow keys move between options, Home/End jump, Escape returns to the trigger.
  useEffect(() => {
    if (!isOpen || !position) return;
    const items = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []);
    (items.find((item) => item.getAttribute("aria-selected") === "true") ?? items[0])?.focus();
  }, [isOpen, position]);

  const moveFocus = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      setIsOpen(false);
      triggerRef.current?.focus();
      return;
    }
    const items = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []);
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    let next = -1;
    if (event.key === "ArrowDown") next = Math.min(items.length - 1, at + 1);
    else if (event.key === "ArrowUp") next = Math.max(0, at - 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    else if (event.key === "Tab") {
      setIsOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (next >= 0) {
      event.preventDefault();
      items[next]?.focus();
    }
  };

  return (
    <div className={`flex min-w-0 flex-col gap-1.5 w-full relative ${className}`} ref={dropdownRef}>
      {label && (
        <label id={labelId} className="truncate whitespace-nowrap text-[10px] font-bold text-ink/60 uppercase tracking-wider pl-1 select-none">
          {label} {required && <span className="text-red-600 dark:text-red-400">*</span>}
        </label>
      )}

      {name && <input type="hidden" name={name} value={value} />}

      {/* Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        id={id}
        aria-label={ariaLabel}
        aria-labelledby={!ariaLabel && label ? `${labelId} ${valueId}` : undefined}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onKeyDown={(event) => {
          if (event.key === "Escape" && isOpen) {
            event.stopPropagation();
            setIsOpen(false);
          }
          if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !isOpen) {
            event.preventDefault();
            setIsOpen(true);
          }
        }}
        title={selectedOption?.label}
        className={`w-full min-w-0 flex items-center justify-between gap-2 whitespace-nowrap bg-surface border ${
          marketing ? "px-4 py-2.5 rounded-xl text-[15px]" : "h-9 pl-4 pr-3 rounded-full text-xs font-bold"
        } ${
          error
            ? "border-red-300 focus:ring-red-100 dark:border-red-800 dark:focus:ring-red-950/40"
            : isOpen
            ? "border-primary focus:ring-primary/20"
            : "border-border hover:border-ink/20"
        } text-ink/90 transition-all focus:outline-none focus-visible:ring-2 disabled:opacity-50 disabled:bg-field cursor-pointer`}
      >
        <span id={valueId} className={`min-w-0 truncate ${selectedOption ? "text-ink/90" : `text-ink/60 ${marketing ? "" : "font-semibold"}`}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDownIcon
          className={`w-4 h-4 text-ink/60 transition-transform duration-200 shrink-0 ${
            isOpen ? "transform rotate-180" : ""
          }`}
        />
      </button>

      {/* Options Dropdown list */}
      {isOpen && position && createPortal(
        <div
          ref={listRef}
          role="listbox"
          aria-label={ariaLabel ?? label}
          style={{ position: "fixed", top: position.top, bottom: position.bottom, left: position.left, width: position.width, maxHeight: position.maxHeight }}
          onKeyDown={moveFocus}
          className="z-[100] bg-surface border border-border rounded-2xl shadow-xl overflow-hidden overflow-y-auto rates-scrollable animate-fade-in-up"
        >
          <div className="py-1">
            {options.length === 0 ? (
              <div className="px-5 py-3 text-xs font-semibold text-ink/60 text-center">
                No options available
              </div>
            ) : (
              options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(opt.value)}
                    className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                      marketing ? "text-[15px]" : "text-xs font-bold"
                    } ${
                      isSelected
                        ? "bg-primary/5 text-primary"
                        : "text-ink/80 hover:bg-field hover:text-ink"
                    }`}
                  >
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="break-words">{opt.label}</span>
                      {opt.description && (
                        <span className="break-all text-[10px] text-ink/60 font-medium">
                          {opt.description}
                        </span>
                      )}
                    </div>
                    {isSelected && <CheckIcon className="w-4 h-4 text-primary shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>,
        document.body,
      )}

      {error && (
        <span className="text-[10px] font-bold text-red-600 dark:text-red-400 pl-1">
          {error}
        </span>
      )}
    </div>
  );
}
