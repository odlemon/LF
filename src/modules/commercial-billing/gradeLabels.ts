/** One firm grade as the Ratebook labels it: the stored code and the firm's name for it. */
export interface GradeLabel {
  code: string;
  name: string;
}

export type GradeLabels = ReadonlyMap<string, string>;

export function gradeLabelMap(grades: readonly GradeLabel[] | undefined): GradeLabels {
  const map = new Map<string, string>();
  for (const grade of grades ?? []) map.set(grade.code.trim().toUpperCase(), grade.name);
  return map;
}

/**
 * The firm's name for a grade code ("ASSOC" → "Associate"). A code the firm has not named reads as words
 * ("SR_COUNSEL" → "Sr counsel") rather than as a raw identifier.
 */
export function gradeLabel(code: string, labels: GradeLabels): string {
  const named = labels.get(code.trim().toUpperCase());
  if (named) return named;
  const words = code.trim().toLowerCase().replaceAll("_", " ");
  return words.replace(/^./, (initial) => initial.toUpperCase());
}
