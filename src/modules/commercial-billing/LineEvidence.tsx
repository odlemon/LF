import Link from "next/link";
import { linkClassName } from "./billing-ui";
import type { CheckLine } from "./preflight.types";

const RATE_SOURCE_LABELS: Record<string, string> = {
  TIMEKEEPER: "named timekeeper rate",
  GRADE: "grade rate",
  MATTER_OVERRIDE: "matter override",
  DISCOUNTED_STANDARD: "agreed discount on standard rate",
};

export function LineEvidence({ line, currency, canReadRatebook }: { line: CheckLine; currency: string; canReadRatebook: boolean }) {
  const rate = line.agreedRate == null ? "Not recorded" : new Intl.NumberFormat(undefined, {
    style: "currency", currency, maximumFractionDigits: 4,
  }).format(line.agreedRate);
  const source = RATE_SOURCE_LABELS[line.rateSource ?? ""] ?? null;
  const approval = line.timekeeperApproved == null ? "Not recorded" : line.timekeeperApproved ? "Approved" : "Not approved";

  return (
    <div className="space-y-1">
      <p>Agreed rate: {rate}{line.agreedRate != null && source ? ` (${source})` : ""}</p>
      {line.rateBasis && <p className="wrap-anywhere text-ink/70">{line.rateBasis}</p>}
      <p>Timekeeper: {approval}</p>
      {line.agreement && (canReadRatebook ? (
        <Link className={linkClassName} href={{ pathname: "/commercial-billing", query: { view: "ratebook", agreement: line.agreement.uid } }}>Ratebook v{line.agreement.version}</Link>
      ) : <p>Ratebook v{line.agreement.version}</p>)}
      {line.guideline && <p>Guideline v{line.guideline.version}</p>}
    </div>
  );
}
