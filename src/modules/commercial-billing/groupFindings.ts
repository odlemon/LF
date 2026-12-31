import type { Finding } from "./preflight.types";

/** A finding shown on its own, or one note repeated on several lines and shown once. */
export type FindingGroup =
  | { kind: "single"; finding: Finding; index: number }
  | { kind: "repeated"; finding: Finding; findings: Finding[]; key: string };

/**
 * A coverage note such as "no published guideline covers this date" is recorded once per invoice line. Listed one by
 * one, seven identical notes buried the one finding that held the bill. A finding is folded only when nothing can be
 * done to it individually: no money at risk, no cited rule, no partner exception and no manual review. Anything a
 * person can act on line by line stays on its own row. Holds come first; the order within each severity is kept.
 */
export function groupFindings(findings: Finding[]): FindingGroup[] {
  const groups: FindingGroup[] = [];
  const repeated = new Map<string, Finding[]>();
  findings.forEach((finding, index) => {
    if (!foldable(finding)) {
      groups.push({ kind: "single", finding, index });
      return;
    }
    const key = [finding.code, finding.severity, finding.owner, finding.message, finding.suggestedAction,
      finding.agreement?.uid ?? "", finding.agreement?.version ?? "", finding.guideline?.uid ?? ""].join("\u0000");
    const members = repeated.get(key);
    if (members) {
      members.push(finding);
      return;
    }
    const created = [finding];
    repeated.set(key, created);
    groups.push({ kind: "repeated", finding, findings: created, key });
  });
  const ordered = groups.map((group) => group.kind === "repeated" && group.findings.length === 1
    ? { kind: "single" as const, finding: group.finding, index: findings.indexOf(group.finding) }
    : group);
  return [
    ...ordered.filter((group) => group.finding.severity === "HOLD"),
    ...ordered.filter((group) => group.finding.severity !== "HOLD"),
  ];
}

function foldable(finding: Finding) {
  return finding.lineNumber > 0
    && !(finding.exposureAmount != null && finding.exposureAmount > 0)
    && !finding.ruleUid
    && !finding.exceptionEligible
    && !finding.sourceDocumentReference
    && finding.actualRate == null
    && finding.code !== "GUIDELINE_MANUAL_REVIEW_REQUIRED";
}

/** "Lines A-1, A-2 and 3 more" style label for a repeated note, using the invoice's own line IDs where present. */
export function repeatedLinesLabel(findings: Finding[]) {
  const labels = findings.map((finding) => finding.lineReference?.trim() || `row ${finding.lineNumber}`);
  const shown = labels.slice(0, 6).join(", ");
  const rest = labels.length - 6;
  return `On ${findings.length} lines · ${shown}${rest > 0 ? ` and ${rest} more` : ""}`;
}
