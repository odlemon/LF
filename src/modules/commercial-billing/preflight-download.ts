import { downloadActionListCsv, downloadBatchResultsCsv, downloadExpenseEvidenceDocument, downloadGuidelineSourceDocument, downloadManualReviewEvidence, downloadPhaseBudgetSchedule } from "@/lib/api/modules/preflight.api";

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function saveGuidelinePdf(uid: string, clientProfileUid: string, fileName: string) {
  saveBlob(await downloadGuidelineSourceDocument(uid, clientProfileUid), fileName);
}

export async function saveExpenseEvidencePdf(uid: string, kind: "policy" | "approvals" | "phase-schedule") {
  saveBlob(kind === "phase-schedule" ? await downloadPhaseBudgetSchedule(uid) : await downloadExpenseEvidenceDocument(uid, kind), `expense-${kind}.pdf`);
}

/** Saves the action-list CSV under the server's file name; the fallback mirrors the server's naming rule. */
export async function saveActionListCsv(checkUid: string, invoiceReference: string, revision: number) {
  const { blob, fileName } = await downloadActionListCsv(checkUid);
  saveBlob(blob, fileName ?? `${invoiceReference.replace(/[^A-Za-z0-9._-]/g, "_")}-rev${revision}-actions.csv`);
}

/** Saves the batch results CSV under the server's file name; the fallback mirrors the server's naming rule. */
export async function saveBatchResultsCsv(batchUid: string) {
  const { blob, fileName } = await downloadBatchResultsCsv(batchUid);
  saveBlob(blob, fileName ?? `preflight-batch-${batchUid}-results.csv`);
}

/** Saves a firm-scoped manual review evidence PDF under the name recorded at upload. */
export async function saveManualReviewEvidence(checkUid: string, fileUid: string, fileName: string) {
  saveBlob(await downloadManualReviewEvidence(checkUid, fileUid), fileName);
}
