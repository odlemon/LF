/**
 * The status a data room document shows. The backend stores a held time import as SKIPPED (nothing was published),
 * but its latest processing attempt says REVIEW_REQUIRED: that file is waiting on a decision, not skipped, so it
 * reads "Held for review".
 */
export function documentDisplayStatus<S extends string>(
  status: S,
  attempts: readonly { attemptNumber: number; status: string }[] | null | undefined
): S | "REVIEW_REQUIRED" {
  if (status !== "SKIPPED" || !attempts?.length) return status;
  const latest = attempts.reduce((a, b) => (b.attemptNumber > a.attemptNumber ? b : a));
  return latest.status === "REVIEW_REQUIRED" ? "REVIEW_REQUIRED" : status;
}
