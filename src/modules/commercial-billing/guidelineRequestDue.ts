/**
 * Due and overdue for guideline requests, from one source: the reminders the server computes in the firm's
 * timezone. The request card used to compare the due date with the browser's UTC date, so a request could read
 * "Overdue" on its card while the reminder list said "Due today".
 */
export type DueReminder = { requestUid: string; overdue: boolean; daysOverdue: number };
export type DueBadge = { label: string; variant: "error" | "warning" };

export function dueBadge(reminder: Pick<DueReminder, "overdue" | "daysOverdue"> | undefined): DueBadge | null {
  if (!reminder) return null;
  const { daysOverdue } = reminder;
  if (daysOverdue > 0) return { label: `${daysOverdue} ${daysOverdue === 1 ? "day" : "days"} overdue`, variant: "error" };
  if (daysOverdue === 0) return { label: "Due today", variant: "warning" };
  const days = -daysOverdue;
  return { label: `Due in ${days} ${days === 1 ? "day" : "days"}`, variant: "warning" };
}

/** Why "New request" is unavailable, or null when it can be used. */
export function newRequestBlockedReason(
  gaps: readonly { activeRequestUid?: string | null }[] | null | undefined
): string | null {
  if (!gaps) return null;
  if (gaps.length === 0) return "Every e-billed client has a current published guideline, so there is nothing to request.";
  if (gaps.every((gap) => gap.activeRequestUid)) {
    return "Every client missing a guideline already has an open request. Update or cancel that request instead.";
  }
  return null;
}
