"use client";

import { useEffect, useId, useRef } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusableWithin(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => !el.hasAttribute("inert") && el.getClientRects().length > 0
  );
}

/**
 * Shared behaviour for every modal surface (Modal, Drawer and the custom dialogs built on them):
 * - focus moves into the panel when it opens and returns to the element that opened it when it closes;
 * - Escape closes it, unless a control inside already handled the key;
 * - Tab and Shift+Tab cycle inside the panel instead of escaping to the page behind it.
 *
 * Spread `dialogProps` on the panel element and put `titleId` on its heading.
 */
export function useDialog(open: boolean, onClose: () => void) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    if (panel) {
      const autoFocus = panel.querySelector<HTMLElement>("[data-autofocus]");
      (autoFocus ?? focusableWithin(panel)[0] ?? panel).focus();
    }

    function onKeyDown(event: KeyboardEvent) {
      const current = panelRef.current;
      if (!current) return;
      // Only the top-most open dialog reacts, so a dialog opened from a drawer closes on its own.
      const stack = document.querySelectorAll('[aria-modal="true"]');
      if (stack.length > 0 && stack[stack.length - 1] !== current) return;
      if (event.key === "Escape") {
        if (event.defaultPrevented) return;
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusableWithin(current);
      if (items.length === 0) {
        event.preventDefault();
        current.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const outside = !(active instanceof Node) || !current.contains(active);
      if (event.shiftKey && (active === first || outside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || outside)) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      if (opener && opener.isConnected) opener.focus();
    };
  }, [open]);

  return {
    titleId,
    panelRef,
    dialogProps: {
      ref: panelRef,
      role: "dialog" as const,
      "aria-modal": true as const,
      "aria-labelledby": titleId,
      tabIndex: -1,
    },
  };
}
