"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/Button";
import * as negotiationApi from "../api";
import type { EngagementPack, EngagementPackTeamMember } from "../types";

function money(value: number, currency?: string | null) {
  return `${currency ?? ""} ${Number(value).toLocaleString("en-US", { maximumFractionDigits: 2 })}`.trim();
}

const inputClassName =
  "h-9 w-full min-w-0 rounded-lg border border-border bg-field px-3 text-sm text-ink placeholder:text-ink/40 focus:border-ink focus:outline-none";

/**
 * The approved team in the engagement pack: who may bill this matter, at which agreed rate. The firm names
 * timekeepers by ID on each agreed grade line while the pack is a draft; the client sees and acknowledges it.
 */
export function EngagementPackTeam({
  pack,
  editable,
  onSaved,
}: {
  pack: EngagementPack;
  editable: boolean;
  onSaved: (pack: EngagementPack) => void;
}) {
  const [rows, setRows] = useState<EngagementPackTeamMember[]>(pack.approvedTeam ?? []);
  const [saving, setSaving] = useState(false);

  // Re-seed the editable rows when the saved team changes (adjusting state during render).
  const [syncedTeam, setSyncedTeam] = useState(pack.approvedTeam);
  if (syncedTeam !== pack.approvedTeam) {
    setSyncedTeam(pack.approvedTeam);
    setRows(pack.approvedTeam ?? []);
  }

  const update = (index: number, patch: Partial<EngagementPackTeamMember>) =>
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const addPerson = (index: number) =>
    setRows((current) => [
      ...current.slice(0, index + 1),
      { ...current[index], timekeeperId: "", timekeeperName: "" },
      ...current.slice(index + 1),
    ]);
  const remove = (index: number) => setRows((current) => current.filter((_, i) => i !== index));

  const save = async () => {
    setSaving(true);
    try {
      onSaved(await negotiationApi.updateEngagementPackTeam(pack.negotiationUid, rows));
      toast.success("Approved team saved");
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } }; message?: string };
      toast.error(e.response?.data?.message || e.message || "Could not save the team");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mx-auto w-full max-w-[720px] rounded-2xl bg-white p-5 text-ink shadow-sm sm:p-10">
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink/60">Approved team</p>
      <h2 className="mt-1 text-lg font-bold tracking-tight">Who will work on this matter</h2>
      <p className="mt-1 text-xs leading-5 text-ink/60">
        {editable
          ? "Name each timekeeper by ID on the agreed grade lines. Rates come from the agreed schedule and cannot be changed here."
          : "Only these timekeepers and grades may bill this matter, at these agreed rates."}
      </p>
      {rows.length === 0 ? (
        <p className="mt-6 text-sm text-ink/60">No team recorded.</p>
      ) : (
        <ul className="mt-5 divide-y divide-border border-y border-border">
          {rows.map((row, index) => (
            <li key={`${row.feeEarnerLevelCode}-${index}`} className="py-3">
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 truncate text-sm font-semibold">
                  {row.feeEarnerLevelName || row.feeEarnerLevelCode}
                </p>
                <p className="shrink-0 text-sm tabular-nums">{money(row.hourlyRate, pack.currency)}/h</p>
              </div>
              {editable ? (
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[8rem_1fr_auto]">
                  <input
                    aria-label="Timekeeper ID"
                    placeholder="Timekeeper ID"
                    value={row.timekeeperId ?? ""}
                    maxLength={64}
                    onChange={(e) => update(index, { timekeeperId: e.target.value })}
                    className={inputClassName}
                  />
                  <input
                    aria-label="Name"
                    placeholder="Name (optional)"
                    value={row.timekeeperName ?? ""}
                    maxLength={255}
                    onChange={(e) => update(index, { timekeeperName: e.target.value })}
                    className={inputClassName}
                  />
                  <div className="flex gap-2">
                    <Button variant="secondary" onClick={() => addPerson(index)}>
                      Add
                    </Button>
                    {rows.filter((r) => r.feeEarnerLevelCode === row.feeEarnerLevelCode
                      && r.hourlyRate === row.hourlyRate).length > 1 && (
                      <Button variant="secondary" onClick={() => remove(index)}>
                        Remove
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <p className="mt-1 text-xs text-ink/70">
                  {row.timekeeperId
                    ? `${row.timekeeperName ? `${row.timekeeperName} · ` : ""}ID ${row.timekeeperId}`
                    : "Any timekeeper at this grade"}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {editable && rows.length > 0 && (
        <div className="mt-4 flex justify-end">
          <Button variant="cta" loading={saving} onClick={save}>
            Save team
          </Button>
        </div>
      )}
    </section>
  );
}
