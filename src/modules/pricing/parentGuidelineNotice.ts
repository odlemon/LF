/**
 * A client with no guideline of its own may sit under a parent client that has one. Pricing does not apply the
 * parent's terms to the child automatically, so the user is told, naming the nearest parent whose guideline is in
 * force. This only reads; it never changes how a request is priced.
 */
export interface ParentLink {
  parentClientProfileUid: string;
  parentClientName: string | null;
}

export interface ParentGuidelineNotice {
  parentClientProfileUid: string;
  parentClientName: string;
}

export interface ParentGuidelineLookups {
  /** The parent of a client at the date, or null for a top-level client. */
  parentOf: (clientProfileUid: string) => Promise<ParentLink | null>;
  /** How many guideline terms the client has in force at the date. */
  termCount: (clientProfileUid: string) => Promise<number>;
}

/** Longest chain followed; a loop or a runaway chain stops here without a notice rather than failing. */
export const MAX_PARENT_DEPTH = 10;

export async function findParentWithGuideline(
  clientProfileUid: string,
  lookups: ParentGuidelineLookups,
): Promise<ParentGuidelineNotice | null> {
  const seen = new Set<string>([clientProfileUid]);
  let current = clientProfileUid;
  for (let depth = 0; depth < MAX_PARENT_DEPTH; depth += 1) {
    const link = await lookups.parentOf(current);
    if (!link || seen.has(link.parentClientProfileUid)) return null;
    seen.add(link.parentClientProfileUid);
    if ((await lookups.termCount(link.parentClientProfileUid)) > 0) {
      return {
        parentClientProfileUid: link.parentClientProfileUid,
        parentClientName: link.parentClientName?.trim() || "the parent client",
      };
    }
    current = link.parentClientProfileUid;
  }
  return null;
}

export function parentGuidelineNoticeText(name: string): string {
  return `Parent client ${name} has a guideline in force; its terms are not applied to this client automatically.`;
}
