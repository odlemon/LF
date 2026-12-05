/** Pure wording helpers for the first-pass strip (D-103). The server words the too-few state; these only choose it. */

/** The server's message verbatim when it sent one; the local fallback only for an older response without it. */
export function serverMessageOr(message: string | null | undefined, fallback: string): string {
  return message && message.trim() ? message : fallback;
}

/** "Counts Acme Ltd, Acme UK and Acme DE together." when the figure covers a group; null otherwise. */
export function groupScopeLine(includesSubsidiaries: boolean | undefined, scope: { name: string }[] | null | undefined): string | null {
  if (!includesSubsidiaries || !scope || scope.length === 0) return null;
  const names = scope.map((e) => e.name);
  const list = names.length > 2 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names.join(" and ");
  return `Counts ${list} together.`;
}

/** The figure's label ("USD, n=4") as shown beside the number, or null when the server sent none. */
export function figureLabelText(label: string | null | undefined): string | null {
  return label && label.trim() ? label : null;
}
