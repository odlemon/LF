"use client";

import { RawImg } from "@/components/ui/RawImg";
import { useEffect, useState } from "react";
import { downloadExpenseEvidenceDocument, downloadPhaseBudgetSchedule, previewGuidelineSourcePage } from "@/lib/api/modules/preflight.api";
import { ActionError, Button, helpClassName, labelClassName, useBillingAction } from "./billing-ui";

export function CitedPdfReview({ sourceDocumentUid, clientProfileUid, fileName, pageNumber, excerpt, className = "", expenseDocumentKind }: {
  sourceDocumentUid: string;
  clientProfileUid: string;
  fileName: string;
  pageNumber?: number | null;
  excerpt?: string | null;
  className?: string;
  expenseDocumentKind?: "policy" | "approvals" | "phase-schedule";
}) {
  const [preview, setPreview] = useState<{ url: string; documentUid: string; clientUid: string; pageNumber: number }>();
  const action = useBillingAction();
  const validPage = Number.isInteger(pageNumber) && (pageNumber ?? 0) > 0;
  const previewUrl = preview?.documentUid === sourceDocumentUid
    && preview.clientUid === clientProfileUid && preview.pageNumber === pageNumber ? preview.url : undefined;

  useEffect(() => () => {
    if (preview?.url) URL.revokeObjectURL(preview.url);
  }, [preview]);

  return (
    <div className={"min-w-0 space-y-3 rounded-2xl border border-border bg-field/40 p-4 " + className}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className={labelClassName}>Source review</h4>
          <p className={`mt-1 ${helpClassName}`}>Quote matching is automated; confirm that it supports the rule and clause.</p>
        </div>
        <Button type="button" variant="secondary" disabled={!validPage || action.busy} onClick={() => void action.run(async () => {
          if (previewUrl && preview) {
            setPreview(undefined);
            return;
          }
          const page = expenseDocumentKind === "phase-schedule" ? await downloadPhaseBudgetSchedule(sourceDocumentUid) : expenseDocumentKind
            ? await downloadExpenseEvidenceDocument(sourceDocumentUid, expenseDocumentKind)
            : await previewGuidelineSourcePage(sourceDocumentUid, clientProfileUid, pageNumber!);
          setPreview({ url: URL.createObjectURL(page), documentUid: sourceDocumentUid, clientUid: clientProfileUid, pageNumber: pageNumber! });
        })}>{previewUrl ? "Hide PDF page" : "Review cited PDF page"}</Button>
      </div>
      <ActionError message={action.error} />
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="min-w-0 rounded-2xl border border-border bg-surface p-3">
          <p className="text-xs font-semibold text-ink/65">{fileName}{validPage ? " · PDF viewer page " + pageNumber : ""}</p>
          {excerpt ? <blockquote className="mt-2 border-l-2 border-border pl-3 text-sm">“{excerpt}”</blockquote>
            : <p className="mt-2 text-sm text-ink/55">Enter the exact excerpt to review its source.</p>}
        </div>
        {previewUrl && validPage ? (
          <div className="flex min-h-40 items-center justify-center overflow-auto rounded-2xl border border-border bg-surface p-2">
            {expenseDocumentKind ? <iframe title={`PDF viewer page ${pageNumber} from ${fileName}`} src={`${previewUrl}#page=${pageNumber}`} className="h-96 w-full" /> :
            <RawImg
              key={pageNumber}
              src={previewUrl}
              alt={"PDF viewer page " + pageNumber + " from " + fileName}
              className="max-h-[32rem] max-w-full object-contain"
            />}
          </div>
        ) : (
          <div className="flex min-h-40 items-center justify-center rounded-2xl border border-dashed border-border p-4 text-center text-sm text-ink/60">
            {validPage ? "Select Review cited PDF page to inspect this page beside its quote." : "Choose a valid PDF viewer page to enable source review."}
          </div>
        )}
      </div>
    </div>
  );
}
