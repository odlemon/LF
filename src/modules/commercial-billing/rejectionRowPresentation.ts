type RejectionRowDisplay = {
  group: "CAUGHT" | "CATCHABLE" | "NOT_PREVENTABLE" | "NOT_CLASSIFIED";
  reasonText: string | null;
  findingCode: string | null;
  groupNote: string | null;
};

const groups: Record<RejectionRowDisplay["group"], string> = {
  CAUGHT: "Caught",
  CATCHABLE: "Catchable",
  NOT_PREVENTABLE: "Not preventable",
  NOT_CLASSIFIED: "Not classified",
};

export function rejectionRowPresentation(row: RejectionRowDisplay) {
  return {
    group: groups[row.group] ?? "Unknown classification",
    reason: row.reasonText?.trim() || "No reason text supplied",
    finding: row.findingCode,
    note: row.groupNote || (row.group === "NOT_CLASSIFIED" ? "No matching rule was recorded." : null),
  };
}
