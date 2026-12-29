"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { apiClient } from "@/lib/api/client";
import { formatDateTime } from "@/lib/utils/format";

interface ModelLogEntry {
  uid: string;
  calledAt: string;
  feature: string;
  outcome: string;
  refusalReason: string | null;
  redactedPreview: string | null;
  provider: string | null;
  model: string | null;
}

interface ModelLogResponse {
  aiEnabled: boolean;
  sent: number;
  refused: number;
  truncated: boolean;
  entries: ModelLogEntry[];
}

/** Admin/auditor view of the redacted prompt preview for this client's preflight narrative calls. */
export function PreflightNarrativeModelLog({ clientUid }: { clientUid: string }) {
  const { user } = useAuth();
  const canRead = (user?.roles ?? []).some((role) => ["ADMIN", "SUPER_ADMIN", "AUDITOR"].includes(role));
  const [log, setLog] = useState<ModelLogResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!canRead || !clientUid) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ clientUid, feature: "PREFLIGHT_NARRATIVE_REVIEW" });
    apiClient.get<ModelLogResponse>(`/v1/ai-config/model-log?${query}`, { signal: controller.signal })
      .then(({ data }) => { setLog(data); setFailed(false); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [canRead, clientUid]);

  if (!canRead) return null;
  return (
    <section aria-label="AI narrative model log" className="rounded-2xl border border-border bg-surface p-4">
      <h3 className="text-sm font-bold text-ink">AI narrative model log</h3>
      <p className="mt-1 text-xs text-ink/60">Admin and auditor view. Prompt previews show the text after policy redaction.</p>
      {failed ? <p role="alert" className="mt-3 text-sm text-danger">The model log could not be loaded.</p>
        : !log ? <p className="mt-3 text-sm text-ink/60" aria-busy="true">Loading model log…</p>
          : <>
            <p className="mt-3 text-sm text-ink">{log.sent} sent · {log.refused} refused · firm AI {log.aiEnabled ? "on" : "off"}</p>
            {log.entries.length === 0 && <p className="mt-2 text-sm text-ink/60">No narrative model calls or refusals are recorded for this client.</p>}
            <ul className="mt-2 space-y-3">
              {log.entries.map((entry) => (
                <li key={entry.uid} className="rounded-xl bg-field/60 p-3">
                  <p className="text-xs font-semibold text-ink">{entry.outcome} · {formatDateTime(entry.calledAt)} · {entry.provider ?? "Provider"} {entry.model ?? ""}</p>
                  {entry.refusalReason && <p className="mt-1 text-xs text-ink/65">Reason: {entry.refusalReason}</p>}
                  {entry.redactedPreview && <>
                    <p className="mt-2 text-xs font-semibold text-ink/75">Redacted prompt preview</p>
                    <pre className="mt-1 max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-border bg-surface p-3 font-mono text-xs text-ink">{entry.redactedPreview}</pre>
                  </>}
                </li>
              ))}
            </ul>
            {log.truncated && <p className="mt-2 text-xs text-ink/60">Showing the newest 500 entries.</p>}
          </>}
    </section>
  );
}
