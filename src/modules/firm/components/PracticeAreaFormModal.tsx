"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/Button";
import { PracticeArea } from "../types";
import { HiX } from "react-icons/hi";
import { FormError } from "@/components/ui/FormError";
import { ApiError } from "@/lib/apiError";
import { Textarea } from "@/components/ui/Input";
import { useDialog } from "@/components/ui/useDialog";

interface PracticeAreaFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: { name: string; code: string; description?: string }) => Promise<unknown>;
  practiceArea?: PracticeArea | null;
}

export function PracticeAreaFormModal({
  isOpen,
  onClose,
  onSave,
  practiceArea,
}: PracticeAreaFormModalProps) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Reset the form during render when the modal opens or its record changes.
  const syncKey = [practiceArea, isOpen] as const;
  const [syncedKey, setSyncedKey] = useState<readonly unknown[] | null>(null);
  if (!syncedKey || syncKey.some((v, i) => v !== syncedKey[i])) {
    setSyncedKey(syncKey);
    if (practiceArea) {
      setName(practiceArea.name);
      setCode(practiceArea.code);
      setDescription(practiceArea.description || "");
    } else {
      setName("");
      setCode("");
      setDescription("");
    }
    setModalError(null);
  }

  const { titleId, dialogProps } = useDialog(isOpen, onClose);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) {
      setModalError("Name and Code are required.");
      return;
    }
    setIsSubmitting(true);
    setModalError(null);
    try {
      await onSave({ name, code, description });
      onClose();
    } catch (err) {
      setModalError((err as ApiError).message || "Failed to save practice area.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
      <div {...dialogProps} className="focus:outline-none bg-surface rounded-xl max-w-md w-full shadow-2xl p-6 relative animate-fade-in-up z-50 border border-border">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 text-ink/60 hover:text-ink/65 p-1 rounded-full hover:bg-field transition-colors"
        >
          <HiX className="w-5 h-5" />
        </button>

        <h3 id={titleId} className="text-lg font-bold text-ink mb-4 pr-8">
          {practiceArea ? "Edit Practice Area" : "Add Practice Area"}
        </h3>

        {modalError && (
          <FormError message={modalError} />
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-ink/80 uppercase tracking-wider">
              Name
            </label>
            <input aria-label="Name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Mergers and Acquisitions"
              className="px-5 py-2.5 bg-field border border-border rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface transition-all text-ink"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-ink/80 uppercase tracking-wider">
              Code
            </label>
            <input aria-label="Code"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. MA"
              disabled={!!practiceArea}
              className="px-5 py-2.5 bg-field border border-border rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:bg-surface transition-all text-ink disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-canvas"
              required
            />
            {!practiceArea && (
              <span className="text-xs text-ink/60 mt-0.5">
                Short code, e.g. MA for Mergers and Acquisitions. Cannot be changed after creation.
              </span>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-ink/80 uppercase tracking-wider">
              Description
            </label>
            <Textarea aria-label="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide a brief summary of the practice area legal domain..."
              rows={3}
            />
          </div>

          <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-border">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={isSubmitting}
            >
              Save
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
