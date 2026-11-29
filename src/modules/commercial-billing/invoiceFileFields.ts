/** Form fields an invoice file can fill. */
export type FileFillableField =
  | "clientProfileUid"
  | "invoiceReference"
  | "currency"
  | "matterReference"
  | "clientIdentifier"
  | "entityIdentifier";

export interface FileFieldMerge {
  /** The value the field should hold after this file is read. */
  value: string;
  /** True when the value now comes from the file, so the next file may replace it. */
  fromFile: boolean;
  /** Shown under a hand-typed value that differs from the file, for example "File says GBP". */
  note?: string;
}

/**
 * Decides one field's value when an invoice file is read. A value the user typed is never overwritten: the file fills
 * a field only when it is blank or was filled by an earlier file, and a typed value that differs from the file gets a
 * note instead. `base` is what a file-filled field falls back to when this file has no value for it.
 */
export function mergeFileValue({ current, typed, fileValue, base, sameValue = (a, b) => a === b, describe = (v) => v }: {
  current: string;
  typed: boolean;
  fileValue: string | null | undefined;
  base: string;
  sameValue?: (a: string, b: string) => boolean;
  describe?: (fileValue: string) => string;
}): FileFieldMerge {
  const fromFileValue = fileValue?.trim() ? fileValue : null;
  const kept = current.trim();
  if (typed && kept) {
    if (fromFileValue == null || sameValue(kept, fromFileValue.trim())) return { value: current, fromFile: false };
    return { value: current, fromFile: false, note: `File says ${describe(fromFileValue)}` };
  }
  if (fromFileValue == null) return { value: base, fromFile: false };
  return { value: fromFileValue, fromFile: true };
}

export const sameIgnoringCase = (a: string, b: string) => a.toUpperCase() === b.toUpperCase();
