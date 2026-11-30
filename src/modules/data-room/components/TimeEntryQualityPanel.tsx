"use client";

import { Button } from "@/components/ui/Button";
import { DocumentStatus, TimeEntryQualityAssessment } from "../types";
import { HiExclamationCircle, HiRefresh, HiCheckCircle } from "react-icons/hi";

interface TimeEntryQualityPanelProps {
  assessment: TimeEntryQualityAssessment | null;
  documentStatus?: DocumentStatus;
  /** For a held import: the backend's note saying why and what to do. */
  heldNote?: string | null;
  isLoading: boolean;
  error: string | null;
  errorStatus?: number;
  onRetry: () => void;
  onFixMapping: () => void;
}

const issueDefinitions = [
  { key: "missingMatterReference", label: "a matter reference", metric: "Missing matter reference" },
  { key: "missingHours", label: "hours", metric: "Missing hours" },
  { key: "nonPositiveHours", label: "zero or negative hours", metric: "Zero or negative hours" },
  { key: "missingGrade", label: "grade", metric: "Missing grade" },
  { key: "missingNarrative", label: "narrative", metric: "Missing narrative" },
] as const;

export function TimeEntryQualityPanel({
  assessment,
  documentStatus,
  heldNote,
  isLoading,
  error,
  errorStatus,
  onRetry,
  onFixMapping,
}: TimeEntryQualityPanelProps) {
  if (isLoading && !assessment) {
    return (
      <section className="bg-surface border border-border/60 rounded-[2rem] p-6 shadow-sm" aria-labelledby="time-entry-quality-heading">
        <h2 id="time-entry-quality-heading" className="text-sm font-extrabold text-ink">Time export quality</h2>
        <div className="mt-4 h-20 rounded-2xl bg-field animate-pulse" role="status" aria-label="Loading time-entry quality" />
      </section>
    );
  }

  if (errorStatus === 401 || errorStatus === 403) {
    return (
      <section className="bg-surface border border-border/60 rounded-[2rem] p-6 shadow-sm" aria-labelledby="time-entry-quality-heading">
        <h2 id="time-entry-quality-heading" className="text-sm font-extrabold text-ink">Time export quality</h2>
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900" role="status">
          <div className="flex items-start gap-2.5">
            <HiExclamationCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="text-sm font-bold">
                {errorStatus === 403 ? "Finance access required" : "Sign in to view this assessment"}
              </p>
              <p className="mt-1 text-xs leading-relaxed">
                {errorStatus === 403
                  ? "Whole-file quality checks are available to finance administrators with Data Warehouse manage access."
                  : "Your session needs to be restored before this file's quality can be assessed."}
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="bg-surface border border-border/60 rounded-[2rem] p-6 shadow-sm" aria-labelledby="time-entry-quality-heading">
        <h2 id="time-entry-quality-heading" className="text-sm font-extrabold text-ink">Time export quality</h2>
        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800 sm:flex-row sm:items-center sm:justify-between" role="alert">
          <div>
            <p className="text-sm font-bold">Quality assessment could not be loaded</p>
            <p className="mt-1 text-xs">{error}</p>
          </div>
          <Button variant="secondary" onClick={onRetry}>
            <HiRefresh className="h-4 w-4" /> Try again
          </Button>
        </div>
      </section>
    );
  }

  if (assessment?.assessmentStatus === "PENDING") {
    return (
      <section className="bg-surface border border-border/60 rounded-[2rem] p-6 shadow-sm" aria-labelledby="time-entry-quality-heading">
        <h2 id="time-entry-quality-heading" className="text-sm font-extrabold text-ink">Time export quality</h2>
        <div className="mt-4 flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-primary" role="status" aria-live="polite">
          <HiRefresh className="mt-0.5 h-5 w-5 shrink-0 animate-spin" />
          <div>
            <p className="text-sm font-bold">Time file is still processing</p>
            <p className="mt-1 text-xs leading-relaxed">The quality counts will appear as soon as processing finishes.</p>
          </div>
        </div>
      </section>
    );
  }

  if (assessment?.assessmentStatus === "UNAVAILABLE") {
    const processingFailed = assessment.documentStatus === "PROCESSING_FAILED";
    const held = documentStatus === "REVIEW_REQUIRED";
    return (
      <section className="bg-surface border border-border/60 rounded-[2rem] p-6 shadow-sm" aria-labelledby="time-entry-quality-heading">
        <h2 id="time-entry-quality-heading" className="text-sm font-extrabold text-ink">Time export quality</h2>
        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950 sm:flex-row sm:items-center sm:justify-between" role="status">
          <div className="flex items-start gap-2.5">
            <HiExclamationCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="text-sm font-bold">{processingFailed ? "Processing failed" : held ? "Held for review" : "This file was skipped"}</p>
              {!held && <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide opacity-70">Document status: {documentStatus || assessment.documentStatus}</p>}
              <p className="mt-1 text-xs leading-relaxed">
                {processingFailed
                  ? "No quality counts are available. Check the processing log, correct the column mapping if needed, and reprocess the file."
                  : held
                    ? heldNote || "No rows were published. Check the processing log for why the rows were held."
                    : "No quality counts are available because processing did not store any time-entry rows."}
              </p>
            </div>
          </div>
          {processingFailed && (
            <Button variant="secondary" onClick={onFixMapping}>Fix column mapping</Button>
          )}
        </div>
      </section>
    );
  }

  const counts = assessment?.counts;
  if (!assessment || assessment.assessmentStatus !== "AVAILABLE" || !counts) return null;

  const issues = issueDefinitions.map((issue) => ({
    ...issue,
    count: counts[issue.key],
  }));
  const firstIssue = issues.find((issue) => issue.count > 0);

  if (counts.storedRows === 0) {
    return (
      <section className="bg-surface border border-border/60 rounded-[2rem] p-6 shadow-sm" aria-labelledby="time-entry-quality-heading">
        <div className="flex items-center gap-2">
          <HiExclamationCircle className="h-5 w-5 text-amber-600" />
          <h2 id="time-entry-quality-heading" className="text-sm font-extrabold text-ink">Time export quality</h2>
          <span className="ml-auto rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-800">No rows stored</span>
        </div>
        <p className="mt-3 text-sm font-bold text-ink">No time-entry rows were stored from this file.</p>
        <p className="mt-1 text-xs leading-relaxed text-ink/60">Check that the export contains time rows beneath its header. If the columns were not recognized, correct the mapping and process the file again.</p>
        <div className="mt-4">
          <Button variant="secondary" onClick={onFixMapping}>Review column mapping</Button>
        </div>
      </section>
    );
  }

  const summary = firstIssue
    ? `${firstIssue.count} of ${counts.storedRows} time entries ${firstIssue.count === 1 ? "is" : "are"} missing ${firstIssue.label}.`
    : `${counts.rowsWithReferenceAndPositiveHours} of ${counts.storedRows} time entries have a matter reference and positive hours.`;

  const nextAction = firstIssue?.key === "missingMatterReference"
    ? "Review the matter-reference mapping and confirm each entry contains the source matter reference."
    : firstIssue?.key === "missingHours" || firstIssue?.key === "nonPositiveHours"
      ? "Check that the hours column is mapped correctly and review blank, zero, or negative effort values."
      : firstIssue?.key === "missingGrade"
        ? "Map the grade or timekeeper-level column so effort can be grouped by role."
        : firstIssue?.key === "missingNarrative"
          ? "Map the narrative or task-description column to retain context for the work performed."
          : "The required fields are present. Confirm matter references are linked before using these rows for pricing.";

  return (
    <section className="bg-surface border border-border/60 rounded-[2rem] p-6 shadow-sm" aria-labelledby="time-entry-quality-heading">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <HiCheckCircle className="h-5 w-5 text-ink/70" />
          <h2 id="time-entry-quality-heading" className="text-sm font-extrabold text-ink">Time export quality</h2>
        </div>
        <span className="w-fit rounded-full border border-border bg-hover px-2.5 py-1 text-[10px] font-bold text-ink/80">Assessment available</span>
      </div>

      <p className="mt-3 text-sm font-extrabold text-ink" aria-live="polite">{summary}</p>
      <p className="mt-1 text-xs text-ink/60">A reference does not confirm that an entry is linked to a matter.</p>

      <ul className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {issues.map((issue) => (
          <li key={issue.key} className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-field/50 px-3.5 py-3">
            <span className="text-xs font-semibold text-ink/70">{issue.metric}</span>
            <span className="shrink-0 text-xs font-extrabold text-ink">{issue.count} of {counts.storedRows}</span>
          </li>
        ))}
        <li className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-field/50 px-3.5 py-3">
          <span className="text-xs font-semibold text-ink/70">Reference + positive hours</span>
          <span className="shrink-0 text-xs font-extrabold text-ink">{counts.rowsWithReferenceAndPositiveHours} of {counts.storedRows}</span>
        </li>
      </ul>

      <div className="mt-5 flex flex-col gap-3 rounded-2xl bg-canvas p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink/60">Next action</p>
          <p className="mt-1 text-xs font-semibold leading-relaxed text-ink/80">{nextAction}</p>
        </div>
        <Button variant="secondary" onClick={onFixMapping} className="shrink-0">Review column mapping</Button>
      </div>
    </section>
  );
}
