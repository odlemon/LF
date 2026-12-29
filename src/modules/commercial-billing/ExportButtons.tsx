"use client";

import { useState } from "react";
import { downloadCheckExport, downloadClientCoverageExport, downloadRateCardExport, downloadRiskRegisterExport, type CheckExportKind, type RateCardExportKind, type RiskRegisterExportKind } from "@/lib/api/modules/exports.api";
import { ActionError, Button, helpClassName, useBillingAction } from "./billing-ui";
import Link from "next/link";

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const safe = (value: string) => value.replace(/[^A-Za-z0-9._-]/g, "_").replace(/^[._]+/, "").slice(0, 60) || "export";

const CHECK_EXPORTS: { kind: CheckExportKind; label: string; suffix: string }[] = [
  { kind: "report.pdf", label: "Report (PDF)", suffix: "preflight-report.pdf" },
  { kind: "report.xlsx", label: "Report (Excel)", suffix: "preflight-report.xlsx" },
  { kind: "fix-pack.docx", label: "Fix pack (Word)", suffix: "fix-pack-not-for-submission.docx" },
  { kind: "fix-pack.xlsx", label: "Corrected lines (Excel)", suffix: "corrected-lines-not-for-submission.xlsx" },
];

/** REQ-082/085: report and fix pack downloads for one stored check revision. */
export function CheckExportButtons({ checkUid, invoiceReference, revision }: { checkUid: string; invoiceReference: string; revision: number }) {
  const action = useBillingAction();
  return (
    <section aria-label="Exports" className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {CHECK_EXPORTS.map(({ kind, label, suffix }) => (
          <Button key={kind} variant="secondary" className="h-9 max-w-full" disabled={action.busy}
            onClick={() => void action.run(async () => {
              const { blob, fileName } = await downloadCheckExport(checkUid, kind);
              saveBlob(blob, fileName ?? `${safe(invoiceReference)}-rev${revision}-${suffix}`);
            })}>{label}</Button>
        ))}
      </div>
      <p className={helpClassName}>The fix pack is a briefing marked &ldquo;Not for submission&rdquo;. Make the changes in the billing system; the bill itself is never altered.</p>
      <ActionError message={action.error} />
    </section>
  );
}

const RATE_CARD_EXPORTS: { kind: RateCardExportKind; label: string }[] = [
  { kind: "rate-card.xlsx", label: "Rate card (Excel)" },
  { kind: "rate-card.pdf", label: "Rate card (PDF)" },
];

/** REQ-130: rate card downloads for one stored agreement version. */
export function RateCardExportButtons({ agreementUid, version, clientProfileUid }: { agreementUid: string; version: number; clientProfileUid: string }) {
  const action = useBillingAction(clientProfileUid);
  return (
    <>
      {RATE_CARD_EXPORTS.map(({ kind, label }) => (
        <Button key={kind} variant="secondary" className="h-9 max-w-full" disabled={action.busy}
          onClick={() => void action.run(async () => {
            const { blob, fileName } = await downloadRateCardExport(agreementUid, kind);
            saveBlob(blob, fileName ?? `rate-card-${safe(agreementUid)}-v${version}.${kind.split(".")[1]}`);
          })}>{label}</Button>
      ))}
      {action.error && <div className="basis-full space-y-2">
        <ActionError message={action.error} />
        {action.pricingRequestUrl && <Link href={action.pricingRequestUrl} className="inline-flex rounded-sm text-sm font-semibold text-ink underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">Open a prefilled pricing request</Link>}
      </div>}
    </>
  );
}

/** REQ-130: the client coverage register (every visible client at the selected date) as Excel. */
export function ClientCoverageExportButton({ asOf }: { asOf: string }) {
  const action = useBillingAction();
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Button variant="secondary" className="h-9 max-w-full" disabled={action.busy}
        onClick={() => void action.run(async () => {
          const { blob, fileName } = await downloadClientCoverageExport(asOf);
          saveBlob(blob, fileName ?? `client-coverage-${safe(asOf)}.xlsx`);
        })}>{action.busy ? "Preparing Excel" : "Export to Excel"}</Button>
      <ActionError message={action.error} />
    </div>
  );
}

const RISK_EXPORTS: { kind: RiskRegisterExportKind; label: string; extension: string }[] = [
  { kind: "export.docx", label: "Word", extension: "docx" },
  { kind: "export.xlsx", label: "Excel", extension: "xlsx" },
];

/** REQ-094 (D-69): the risk register of one guideline reading as Word or Excel; every download is audited. */
export function RiskRegisterExportButtons({ runUid }: { runUid: string }) {
  const action = useBillingAction();
  const [pending, setPending] = useState<RiskRegisterExportKind | null>(null);
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex flex-wrap gap-2">
        {RISK_EXPORTS.map(({ kind, label, extension }) => (
          <Button key={kind} variant="secondary" className="h-9 max-w-full" disabled={action.busy}
            onClick={() => { setPending(kind); void action.run(async () => {
              try {
                const { blob, fileName } = await downloadRiskRegisterExport(runUid, kind);
                saveBlob(blob, fileName ?? `guideline-risk-register-${safe(runUid).slice(0, 8)}.${extension}`);
              } finally {
                setPending(null);
              }
            }); }}>{pending === kind ? `Preparing ${label}` : `Export to ${label}`}</Button>
        ))}
      </div>
      <ActionError message={action.error} />
    </div>
  );
}
