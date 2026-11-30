"use client";

import React, { useEffect, useMemo, useState } from "react";
import { auditApi } from "@/lib/api/modules/audit.api";

type Flat = Record<string, string>;

/** Flattens a JSON value into dot paths ("rates.TK007", "grades[0].name") with display strings. */
function flatten(value: unknown, path = "", out: Flat = {}): Flat {
  if (value === null || value === undefined) {
    if (path) out[path] = "—";
    return out;
  }
  if (Array.isArray(value)) {
    if (value.length === 0 && path) out[path] = "none";
    value.forEach((item, i) => flatten(item, `${path}[${i}]`, out));
    return out;
  }
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0 && path) out[path] = "—";
    for (const [k, v] of entries) flatten(v, path ? `${path}.${k}` : k, out);
    return out;
  }
  out[path] = display(value);
  return out;
}

const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/;

/** Timestamps read as dates; everything else as stored. */
function display(value: unknown): string {
  if (typeof value === "string" && ISO_DATE_TIME.test(value)) {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    }
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

function parse(json: string | null | undefined): Flat | null {
  if (!json) return null;
  try {
    return flatten(JSON.parse(json));
  } catch {
    return null;
  }
}

/** "approvedTimekeeperIds[0]" -> "Approved timekeeper ids 1". */
function humanise(path: string): string {
  return path
    .split(".")
    .map((part) =>
      part
        .replace(/\[(\d+)\]/g, (_, n) => ` ${Number(n) + 1}`)
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/_/g, " ")
        .toLowerCase(),
    )
    .join(" · ")
    .replace(/^./, (c) => c.toUpperCase());
}

const label = "text-[10px] font-bold uppercase leading-tight tracking-[0.11em] text-ink/60";

/**
 * What an audited action changed: the record's last recorded state against the state the action
 * left it in. Loaded per event, so the log itself stays light.
 */
export function AuditChanges({ eventUid }: { eventUid: string }) {
  const [state, setState] = useState<{ uid: string; before: Flat | null; after: Flat | null; failed: boolean } | null>(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let live = true;
    auditApi
      .getEvent(eventUid)
      .then((e) => live && setState({ uid: eventUid, before: parse(e.beforeState), after: parse(e.afterState), failed: false }))
      .catch(() => live && setState({ uid: eventUid, before: null, after: null, failed: true }));
    return () => {
      live = false;
    };
  }, [eventUid]);

  const changes = useMemo(() => {
    if (!state?.before || !state.after) return [];
    const keys = Array.from(new Set([...Object.keys(state.before), ...Object.keys(state.after)])).sort();
    return keys
      .filter((k) => state.before![k] !== state.after![k])
      .map((k) => ({ key: k, before: state.before![k] ?? "—", after: state.after![k] ?? "—" }));
  }, [state]);

  if (!state || state.uid !== eventUid) {
    return (
      <section aria-label="Loading changes" className="flex flex-col gap-2">
        <div className="h-3 w-24 animate-pulse rounded-full bg-field" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-10 animate-pulse rounded-2xl bg-field" />
        ))}
      </section>
    );
  }

  if (state.failed) {
    return <p className="rounded-2xl border border-border/70 px-4 py-3 text-xs text-ink/60">The recorded state could not be loaded.</p>;
  }

  if (!state.after) {
    return (
      <section className="flex flex-col gap-2">
        <h3 className={label}>Changes</h3>
        <p className="rounded-2xl border border-dashed border-border px-4 py-3 text-xs leading-relaxed text-ink/60">
          No record state was captured for this action. Events logged before before-and-after recording started, and actions that
          return no single record (exports, sign-ins, bulk jobs), show the description only.
        </p>
      </section>
    );
  }

  const afterRows = Object.entries(state.after);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className={label}>{state.before ? "Changes" : "Recorded state"}</h3>
        <span className="text-[10px] text-ink/60">
          {state.before
            ? changes.length === 0
              ? "No field changed since the last recorded state"
              : `${changes.length} field${changes.length === 1 ? "" : "s"} changed`
            : "First recorded state of this record"}
        </span>
      </div>

      {state.before && changes.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-border/70">
          <table className="w-full table-fixed text-xs">
            <thead className="bg-field/50 text-left">
              <tr>
                <th scope="col" className={`w-[34%] px-3 py-2 ${label}`}>Field</th>
                <th scope="col" className={`px-3 py-2 ${label}`}>Before</th>
                <th scope="col" className={`px-3 py-2 ${label}`}>After</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {changes.map((c) => (
                <tr key={c.key} className="align-top">
                  <th scope="row" className="break-words px-3 py-2 text-left font-semibold text-ink">{humanise(c.key)}</th>
                  <td className="break-words px-3 py-2 text-ink/50 line-through decoration-ink/30">{c.before}</td>
                  <td className="break-words px-3 py-2 font-semibold text-ink">{c.after}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(!state.before || showAll) && (
        <dl className="divide-y divide-border/70 rounded-2xl border border-border/70 px-3 text-xs">
          {afterRows.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[34%_1fr] gap-3 py-2">
              <dt className="break-words font-semibold text-ink/70">{humanise(k)}</dt>
              <dd className="break-words text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      )}

      {state.before && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="self-start text-xs font-semibold text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-ink"
          aria-expanded={showAll}
        >
          {showAll ? "Hide the full record" : "Show the full record after this action"}
        </button>
      )}
    </section>
  );
}
