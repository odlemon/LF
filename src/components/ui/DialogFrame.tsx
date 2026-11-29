"use client";

import React from "react";
import { useDialog } from "./useDialog";

interface DialogFrameProps {
  onClose: () => void;
  /** Id of the heading that names this dialog. */
  labelledBy: string;
  /** Classes for the dimmed full-screen layer. */
  overlayClassName: string;
  /** Classes for the dialog panel itself. */
  className: string;
  children: React.ReactNode;
}

/**
 * A dialog that is rendered only while it is open, for screens that lay out their own header and body. It shares the
 * focus, Escape and focus-trap behaviour of Modal and Drawer through useDialog.
 */
export function DialogFrame({ onClose, labelledBy, overlayClassName, className, children }: DialogFrameProps) {
  const { dialogProps } = useDialog(true, onClose);
  return (
    <div className={overlayClassName}>
      <div {...dialogProps} aria-labelledby={labelledBy} className={`focus:outline-none ${className}`}>
        {children}
      </div>
    </div>
  );
}
