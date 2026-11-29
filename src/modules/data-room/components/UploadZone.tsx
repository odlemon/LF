"use client";

import React, { useState, useRef } from "react";
import Link from "next/link";
import { HiCloudUpload, HiDocumentText, HiTrash, HiCheckCircle } from "react-icons/hi";
import { Button } from "@/components/ui/Button";
import type { DataRoomDocument, SourceImportMode } from "../types";

const IMPORT_MODE_OPTIONS: { value: SourceImportMode; label: string; help: string }[] = [
  {
    value: "INCREMENTAL",
    label: "Add rows",
    help: "Adds new rows beside what is already published; nothing is removed.",
  },
  {
    value: "FULL_SNAPSHOT",
    label: "Replace snapshot",
    help: "This file is the complete set; published rows missing from it are retired.",
  },
];

interface UploadZoneProps {
  onUpload: (file: File, importMode?: SourceImportMode) => Promise<DataRoomDocument | void>;
  isUploading: boolean;
  progress: number;
  /** True once the dataset has published rows: the backend then holds an upload without a mode for review. */
  requireImportMode?: boolean;
}

export function UploadZone({ onUpload, isUploading, progress, requireImportMode = false }: UploadZoneProps) {
  const [importMode, setImportMode] = useState<SourceImportMode | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [uploadedDocumentUid, setUploadedDocumentUid] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const allowedExtensions = [".csv", ".xlsx", ".xls", ".pdf", ".doc", ".docx"];

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const validateAndSetFile = (file: File) => {
    setError(null);
    setSuccess(false);
    setUploadedDocumentUid(null);
    const extension = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
    
    if (!allowedExtensions.includes(extension)) {
      setError(`Unsupported file type. Please upload a CSV, Excel, Word, or PDF document.`);
      setSelectedFile(null);
      return;
    }
    
    // Max size: 50MB
    if (file.size > 50 * 1024 * 1024) {
      setError("File size exceeds 50MB limit.");
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const triggerFileSelect = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleStartUpload = async () => {
    if (!selectedFile) return;
    if (requireImportMode && !importMode) {
      setError("Choose an import mode: this dataset already has published rows.");
      return;
    }
    setError(null);
    try {
      const uploadedDocument = await onUpload(selectedFile, importMode ?? undefined);
      setUploadedDocumentUid(uploadedDocument?.uid || null);
      setSuccess(true);
      setSelectedFile(null);
      setImportMode(null);
      // Automatically clear success banner after 4 seconds
      setTimeout(() => setSuccess(false), 4000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to upload file.");
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  return (
    <div className="flex flex-col gap-4 w-full">
      {/* Drag-and-drop has no keyboard equivalent by nature, and there is no separate
          "Browse" button elsewhere in this component -- clicking here is the only way to
          open the file picker, so it must also open on Enter/Space from the keyboard. */}
      <div
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={selectedFile ? undefined : triggerFileSelect}
        role={selectedFile ? undefined : "button"}
        tabIndex={selectedFile ? undefined : 0}
        aria-label={selectedFile ? undefined : "Choose a file to upload"}
        onKeyDown={
          selectedFile
            ? undefined
            : (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  triggerFileSelect();
                }
              }
        }
        className={`border-2 border-dashed rounded-[2rem] p-8 flex flex-col items-center justify-center gap-4 transition-all duration-200 cursor-pointer select-none ${
          dragActive
            ? "border-primary bg-primary/5 shadow-md shadow-primary/10"
            : selectedFile
            ? "border-gray-300 bg-field/50 cursor-default"
            : "border-border bg-field/30 hover:bg-field hover:border-primary/50"
        }`}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept={allowedExtensions.join(",")}
          className="hidden"
        />

        {selectedFile ? (
          <div className="flex flex-col items-center gap-4 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 bg-primary/5 border border-primary/10 text-primary rounded-2xl">
              <HiDocumentText className="w-10 h-10 animate-pulse" />
            </div>
            
            <div className="flex flex-col items-center text-center gap-1 w-full">
              <span className="text-sm font-bold text-ink line-clamp-1 break-all px-4">
                {selectedFile.name}
              </span>
              <span className="text-xs font-semibold text-ink/60">
                {formatFileSize(selectedFile.size)}
              </span>
            </div>

            {!isUploading && (
              <fieldset className="w-full" aria-describedby="import-mode-hint">
                <legend className="mb-2 flex w-full items-center justify-between text-[10px] font-bold uppercase tracking-wide text-ink/60">
                  <span>Import mode</span>
                  <span id="import-mode-hint" className="normal-case tracking-normal font-semibold">
                    {requireImportMode ? "Required: rows are already published" : "Optional for a first import"}
                  </span>
                </legend>
                <div role="radiogroup" aria-label="Import mode" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {IMPORT_MODE_OPTIONS.map((option) => {
                    const checked = importMode === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={checked}
                        data-import-mode={option.value}
                        onClick={() => {
                          setImportMode(checked && !requireImportMode ? null : option.value);
                          setError(null);
                        }}
                        className={`flex cursor-pointer flex-col gap-1 rounded-2xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                          checked
                            ? "border-ink bg-ink text-canvas"
                            : "border-border bg-surface text-ink hover:border-ink/40 hover:bg-hover"
                        }`}
                      >
                        <span className="text-xs font-bold">{option.label}</span>
                        <span className={`text-[10px] font-medium leading-snug ${checked ? "text-canvas/75" : "text-ink/60"}`}>
                          {option.help}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            )}

            {isUploading ? (
              <div className="w-full flex flex-col gap-2 p-2">
                <div className="h-2 w-full bg-canvas rounded-full overflow-hidden border border-border/50">
                  <div
                    className="h-full bg-gradient-to-r from-primary to-primary/80 rounded-full transition-all duration-300 shadow-sm shadow-primary/20"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="flex justify-between items-center text-[10px] font-bold text-ink/60 uppercase">
                  <span>Uploading file...</span>
                  <span className="text-ink font-extrabold">{progress}%</span>
                </div>
              </div>
            ) : (
              <div className="flex gap-3 items-center pt-2">
                <Button variant="secondary" onClick={() => { setSelectedFile(null); setImportMode(null); }} className="!px-3.5 !py-1.5 shrink-0">
                  <HiTrash className="w-4 h-4 text-red-500" />
                  Clear File
                </Button>
                <Button
                  variant="primary"
                  onClick={handleStartUpload}
                  disabled={requireImportMode && !importMode}
                  className="shadow-md shadow-primary/25 !px-5 !py-2 shrink-0"
                >
                  Upload & Ingest
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center text-center gap-3">
            <div className="p-4 bg-canvas border border-border/50 text-ink/60 rounded-2xl group-hover:text-primary transition-colors">
              <HiCloudUpload className="w-10 h-10" />
            </div>
            
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-bold text-ink/90">
                Drag and drop your file here, or <span className="text-primary hover:underline font-extrabold">browse files</span>
              </span>
              <span className="text-xs font-semibold text-ink/60">
                Supports CSV, Excel (XLSX, XLS), PDF, and Word (DOCX, DOC) up to 50MB
              </span>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200/50 text-red-700 text-xs font-bold rounded-[2rem] animate-fade-in">
          {error}
        </div>
      )}

      {success && (
        <div className="p-3.5 bg-hover border border-border/50 text-ink text-xs font-bold rounded-[2rem] flex flex-wrap items-center gap-2 animate-fade-in" role="status" aria-live="polite">
          <HiCheckCircle className="w-5 h-5 text-ink/60 shrink-0" />
          <span>File uploaded successfully. Processing will begin in the background.</span>
          {uploadedDocumentUid && (
            <Link
              href={`/settings/data-room/documents/${uploadedDocumentUid}`}
              className="ml-auto rounded-full px-2 py-1 text-primary underline underline-offset-2 hover:text-primary/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Open document details
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
