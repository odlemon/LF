/** Plain-English labels for guideline clauses and versions (UAT 1 pass 5). Pure, so they are unit tested. */

/**
 * "Clause 2.2 - Hourly rate cap (partner): USD 1150" reads "Clause 2.2"; an unnumbered document's "cl. p1¶3 - ..." or
 * "p1¶3" reads "Page 1, paragraph 3"; "cl. 2.2" and "2.2" read "Clause 2.2". Anything else is returned unchanged.
 */
export function clauseLabel(clause: string | null | undefined): string {
  const text = (clause ?? "").trim();
  if (!text) return "";
  const located = text.match(/^(Page\s+\d+,\s*paragraph\s+\d+)/i);
  if (located) return located[1];
  const page = text.match(/^(?:cl\.?\s*|clause\s+)?p(\d+)\s*\u00B6\s*(\d+)/i);
  if (page) return `Page ${page[1]}, paragraph ${page[2]}`;
  const numbered = text.match(/^(?:clause|cl\.?)?\s*(\d+(?:\.[0-9A-Za-z]+)*)(?!\w)/i);
  return numbered ? `Clause ${numbered[1]}` : text;
}

export interface GuidelineVersionDates {
  status: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
}

/** What a version is doing today, not just its stored status: a published version that has ended reads "Ended". */
export function guidelineStatusLabel(g: GuidelineVersionDates, today: string): string {
  if (g.status === "DRAFT") return "Draft";
  if (g.status === "SUPERSEDED") return "Replaced";
  if (g.status !== "PUBLISHED") return g.status.charAt(0) + g.status.slice(1).toLowerCase().replace(/_/g, " ");
  if (g.effectiveTo && g.effectiveTo < today) return "Ended";
  if (g.effectiveFrom > today) return "Starts later";
  return "In force";
}

/**
 * A guideline diff key such as "HOURLY_RATE_CAP USD (cl. p1\u00B61 - Hourly rate cap (partner): USD 900)" in words:
 * "Hourly rate cap USD (Page 1, paragraph 1)". Keys that do not look like that are returned unchanged.
 */
export function guidelineDiffKey(key: string): string {
  const match = key.match(/^([A-Z][A-Z0-9_]+)\b\s*(.*)$/);
  if (!match || !match[1].includes("_")) return key;
  const words = match[1].toLowerCase().replace(/_/g, " ");
  const kind = words.charAt(0).toUpperCase() + words.slice(1);
  const rest = match[2].replace(/\((.*)\)\s*$/, (_all, clause: string) => `(${clauseLabel(clause)})`);
  return rest ? `${kind} ${rest}` : kind;
}
