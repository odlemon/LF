export function batchDurationLabel(durationMs: number | null | undefined): string | null {
  if (durationMs == null || !Number.isFinite(durationMs) || durationMs < 0) return null;
  if (durationMs < 1000) return `Processing time: ${Math.round(durationMs)} ms`;
  const seconds = Math.round(durationMs / 100) / 10;
  return `Processing time: ${seconds} ${seconds === 1 ? "second" : "seconds"}`;
}
