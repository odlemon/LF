"use client";

import { useEffect, useState } from "react";
import { getRequestAiCalls } from "@/lib/api/modules/request-ai-calls.api";
import type { RequestAiCallLog as Log } from "@/lib/api/modules/request-ai-calls.api";
import { formatDateTime } from "@/lib/utils/format";

/** Every model call made for this request, and each time the client's AI policy refused one. */
export function useRequestAiCalls(requestUid: string, refreshKey?: unknown) {
  const [log, setLog] = useState<Log | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getRequestAiCalls(requestUid, controller.signal)
      .then((next) => { setLog(next); setFailed(false); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [requestUid, refreshKey]);

  return { log, failed };
}

/** The detail of the log: one row per call, newest last, with the tokens each one used. */
export function AiCallLogList({ log }: { log: Log }) {
  const calls = log.calls.length;
  const refusals = log.refusals.length;
  const tokensIn = log.calls.reduce((sum, call) => sum + (call.inputTokens ?? 0), 0);
  const tokensOut = log.calls.reduce((sum, call) => sum + (call.outputTokens ?? 0), 0);
  if (calls === 0 && refusals === 0) {
    return <p className="px-4 py-5 text-xs text-ink/60">Nothing was sent to a model for this request.</p>;
  }
  return (
    <div>
      <p className="border-b border-border bg-field/50 px-4 py-2 text-[11px] font-medium text-ink/60">
        {calls} {calls === 1 ? "call" : "calls"} · {tokensIn.toLocaleString()} in / {tokensOut.toLocaleString()} out
        {refusals > 0 ? ` · ${refusals} refused by the client's AI policy` : ""}
      </p>
      <ul className="divide-y divide-border">
        {log.calls.map((call, index) => (
          <li key={`c-${index}`} className="flex items-start justify-between gap-3 px-4 py-2.5">
            <div className="min-w-0">
              <p className="text-xs font-semibold capitalize text-ink">{(call.feature ?? "model").toLowerCase()}</p>
              <p className="truncate text-[11px] text-ink/55">
                {formatDateTime(call.at)} · {call.provider ?? "provider"} {call.model ?? ""}
              </p>
            </div>
            {(call.inputTokens != null || call.outputTokens != null) && (
              <span className="shrink-0 rounded-full bg-field px-2 py-0.5 text-[10px] font-semibold text-ink/65">
                {(call.inputTokens ?? 0).toLocaleString()} in · {(call.outputTokens ?? 0).toLocaleString()} out
              </span>
            )}
          </li>
        ))}
        {log.refusals.map((refusal, index) => (
          <li key={`r-${index}`} className="px-4 py-2.5">
            <p className="text-xs font-semibold text-ink">Refused</p>
            <p className="text-[11px] text-ink/60">{formatDateTime(refusal.at)} · {refusal.detail}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
