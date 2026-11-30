/**
 * Where a finding sits on the invoice. The invoice's own line ID leads ("Line A-17"); the position in the uploaded
 * file follows as "file row 3" (the header is row 1), so the two numbers can no longer be read as one.
 */
export function findingLineLabel(lineNumber: number | null | undefined, lineReference: string | null | undefined) {
  const reference = lineReference?.trim();
  const row = lineNumber && lineNumber > 0 ? lineNumber : null;
  if (reference && row) return `Line ${reference} · file row ${row}`;
  if (reference) return `Line ${reference}`;
  if (row) return `File row ${row}`;
  return "Invoice level";
}
