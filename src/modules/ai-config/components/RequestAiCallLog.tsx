"use client";

import { useEffect, useState } from "react";
import { getRequestAiCalls } from "@/lib/api/modules/request-ai-calls.api";
import type { RequestAiCallLog as Log } from "@/lib/api/modules/request-ai-calls.api";
import { formatDateTime } from "@/lib/utils/format";

/** Every model call made for this request, and each time the client's AI policy refused one. Collapsed by default. */
export function RequestAiCallLog({ requestUid, refreshKey }: { requestUid: string; refreshKey?: unknown }) {
  const [log, setLog] = useState<Log | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getRequestAiCalls(requestUid, controller.signal)
      .then((next) => { setLog(next); setFailed(false); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [requestUid, refreshKey]);

  if (failed) return null;
  if (!log) return <div className="h-5 w-48 animate-pulse rounded bg-field" aria-hidden="true" />;
  const calls = log.calls.length;
  const refusals = log.refusals.length;
  return (
    <details className="w-full text-xs text-ink/70">
      <summary className="cursor-pointer font-semibold text-ink/80">
        Model log: {calls === 0 ? "no model calls" : `${calls} model call${calls === 1 ? "" : "s"}`}
        {refusals > 0 ? `, ${refusals} refused by the client's AI policy` : ""}
      </summary>
      <ul className="mt-2 space-y-1">
        {log.calls.map((call, index) => (
          <li key={`c-${index}`}>
            {formatDateTime(call.at)} · {call.feature ?? "model"} · {call.provider ?? "provider"} {call.model ?? ""}
            {call.inputTokens != null || call.outputTokens != null ? ` · ${call.inputTokens ?? 0} in / ${call.outputTokens ?? 0} out` : ""}
          </li>
        ))}
        {log.refusals.map((refusal, index) => (
          <li key={`r-${index}`} className="text-ink">{formatDateTime(refusal.at)} · refused · {refusal.detail}</li>
        ))}
        {calls === 0 && refusals === 0 && <li>Nothing was sent to a model for this request.</li>}
      </ul>
    </details>
  );
}
