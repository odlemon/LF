"use client";

import React, { useState, useRef, useEffect } from "react";
import { HiChevronDown as ChevronDownIcon, HiCheck as CheckIcon } from "react-icons/hi";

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

  // Close when clicked outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const selectedOption = options.find((opt) => opt.value === value);

  const handleSelect = (val: string) => {
    onChange(val);
    setIsOpen(false);
  };

  return (
    <div className={`flex min-w-0 flex-col gap-1.5 w-full relative ${className}`} ref={dropdownRef}>
      {label && (
        <label className="truncate whitespace-nowrap text-[10px] font-bold text-ink/60 uppercase tracking-wider pl-1 select-none">
          {label} {required && <span className="text-red-600 dark:text-red-400">*</span>}
        </label>
      )}

      {name && <input type="hidden" name={name} value={value} />}

      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        id={id}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onKeyDown={(event) => {
          if (event.key === "Escape" && isOpen) {
            event.stopPropagation();
            setIsOpen(false);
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
        <span className={`min-w-0 truncate ${selectedOption ? "text-ink/90" : `text-ink/60 ${marketing ? "" : "font-semibold"}`}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDownIcon
          className={`w-4 h-4 text-ink/60 transition-transform duration-200 shrink-0 ${
            isOpen ? "transform rotate-180" : ""
          }`}
        />
      </button>

      {/* Options Dropdown list */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-2 min-w-[12rem] bg-surface border border-border rounded-2xl shadow-xl z-50 overflow-hidden max-h-56 overflow-y-auto rates-scrollable animate-fade-in-up">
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
        </div>
      )}

      {error && (
        <span className="text-[10px] font-bold text-red-600 dark:text-red-400 pl-1">
          {error}
        </span>
      )}
    </div>
  );
}
