"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { HiOutlineLockClosed, HiPlus, HiX } from "react-icons/hi";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Drawer } from "@/components/ui/Drawer";
import { Select } from "@/components/ui/Select";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  getClientWallOptions,
  listClientWallEvents,
  listClientWalls,
  saveClientWall,
  type ClientWall,
  type WallEvent,
  type WallMemberKind,
  type WallOptions,
} from "@/lib/api/modules/client-access.api";
import { formatDateTime } from "@/lib/utils/format";
import { SkeletonLines } from "@/components/ui/Skeleton";

type Draft = {
  clientProfileUid: string;
  active: boolean;
  members: { kind: WallMemberKind; ref: string }[];
};

const EVENT_LABEL: Record<WallEvent["eventType"], string> = {
  WALL_ENABLED: "Access list switched on",
  WALL_DISABLED: "Access list switched off",
  MEMBER_ADDED: "Added",
  MEMBER_REMOVED: "Removed",
};

function errorMessage(error: unknown) {
  const data = (error as { response?: { data?: { message?: string } } })?.response?.data;
  return data?.message ?? "The access list could not be saved.";
}

export default function ClientAccessPage() {
  const [walls, setWalls] = useState<ClientWall[]>([]);
  const [options, setOptions] = useState<WallOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState<{ client: string; events: WallEvent[] } | null>(null);
  const [pick, setPick] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [w, o] = await Promise.all([listClientWalls(), getClientWallOptions()]);
      setWalls(w);
      setOptions(o);
    } catch (error) {
      setLoadError(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([listClientWalls(controller.signal), getClientWallOptions(controller.signal)])
      .then(([w, o]) => {
        setWalls(w);
        setOptions(o);
      })
      .catch((error) => !controller.signal.aborted && setLoadError(errorMessage(error)))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, []);

  const userLabel = useMemo(() => new Map(options?.users.map((u) => [u.uid, u.label]) ?? []), [options]);
  const clientLabel = useMemo(() => new Map(options?.clients.map((c) => [c.uid, c.label]) ?? []), [options]);

  const openDraft = (wall?: ClientWall, clientUid?: string) => {
    setPick("");
    setDraft({
      clientProfileUid: wall?.clientProfileUid ?? clientUid ?? "",
      active: wall?.active ?? true,
      members: wall?.members.map((m) => ({ kind: m.kind, ref: m.ref })) ?? [],
    });
  };

  const addMember = () => {
    if (!draft || !pick) return;
    const [kind, ref] = pick.split(":", 2) as [WallMemberKind, string];
    if (draft.members.some((m) => m.kind === kind && m.ref === ref)) return;
    setDraft({ ...draft, members: [...draft.members, { kind, ref }] });
    setPick("");
  };

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      await saveClientWall(draft.clientProfileUid, { active: draft.active, members: draft.members, confirm: true });
      toast.success("Access list saved.");
      setConfirming(false);
      setDraft(null);
      await load();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const openHistory = async (clientProfileUid: string) => {
    try {
      setHistory({ client: clientProfileUid, events: await listClientWallEvents(clientProfileUid) });
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const memberLabel = (kind: WallMemberKind, ref: string) =>
    kind === "USER" ? userLabel.get(ref) ?? "Former firm user" : `Role: ${ref}`;
  const unwalledClients = (options?.clients ?? []).filter((c) => !walls.some((w) => w.clientProfileUid === c.uid));

  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-6 px-4 py-8 text-ink/90 sm:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-ink">
            <HiOutlineLockClosed className="h-6 w-6" /> Client access lists
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-ink/60">
            Restrict a client so only the people and roles you list can see its rates, bill checks, approvals,
            variance and outcomes. Everyone else in the firm will not see the client at all. Every change is recorded.
          </p>
        </div>
        <Button variant="primary" onClick={() => openDraft()} disabled={!options || unwalledClients.length === 0}>
          <HiPlus className="h-4 w-4" /> Restrict a client
        </Button>
      </div>

      {loadError ? (
        <div className="rounded-[2rem] border border-border/60 bg-surface p-6 text-sm text-ink/70">
          {loadError}
          <div className="mt-3">
            <Button variant="secondary" onClick={() => void load()}>Try again</Button>
          </div>
        </div>
      ) : loading ? (
        <div className="rounded-[2rem] border border-border/60 bg-surface p-6"><SkeletonLines label="Loading access lists" lines={4} /></div>
      ) : walls.length === 0 ? (
        <EmptyState title="No restricted clients" description="Every firm user with Ratebook or Preflight access can see every client." />
      ) : (
        <ul className="flex flex-col gap-3">
          {walls.map((wall) => (
            <li key={wall.clientProfileUid} className="rounded-[2rem] border border-border/60 bg-surface p-5 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-base font-semibold text-ink">
                      {wall.clientName ?? clientLabel.get(wall.clientProfileUid) ?? "Client"}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        wall.active ? "border-ink bg-ink text-surface" : "border-border text-ink/60"
                      }`}
                    >
                      {wall.active ? "Restricted" : "Off"}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-ink/60">
                    <span className="tabular-nums">{wall.members.length}</span> listed ·{" "}
                    {wall.members.map((m) => memberLabel(m.kind, m.ref)).join(", ") || "nobody"}
                  </p>
                  <p className="mt-1 text-[11px] text-ink/40 tabular-nums">
                    Updated {formatDateTime(wall.updatedAt)}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button variant="secondary" onClick={() => void openHistory(wall.clientProfileUid)}>History</Button>
                  <Button variant="primary" onClick={() => openDraft(wall)}>Edit</Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal isOpen={!!draft && !confirming} onClose={() => setDraft(null)} title="Client access list" size="lg">
        {draft && options && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5 text-xs font-semibold text-ink/70">
              <span>Client</span>
              <Select
                ariaLabel="Client"
                value={draft.clientProfileUid}
                disabled={walls.some((w) => w.clientProfileUid === draft.clientProfileUid)}
                onChange={(v) => setDraft({ ...draft, clientProfileUid: v })}
                options={[
                  { value: "", label: "Choose a client" },
                  ...(walls.some((w) => w.clientProfileUid === draft.clientProfileUid) ? options.clients : unwalledClients).map((c) => ({
                    value: c.uid,
                    label: c.label,
                  })),
                ]}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                className="h-4 w-4 accent-black"
                checked={draft.active}
                onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
              />
              Restrict this client to the people below
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Select
                className="min-w-0 flex-1"
                ariaLabel="Person or role to add"
                value={pick}
                onChange={setPick}
                options={[
                  { value: "", label: "Add a person or role" },
                  ...options.users.map((u) => ({ value: `USER:${u.uid}`, label: u.label, description: "Person" })),
                  ...options.roles.map((r) => ({ value: `ROLE:${r}`, label: r, description: "Role" })),
                ]}
              />
              <Button variant="secondary" onClick={addMember} disabled={!pick}>Add</Button>
            </div>
            <ul className="flex flex-wrap gap-2">
              {draft.members.map((m) => (
                <li key={`${m.kind}:${m.ref}`} className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-field pl-3 pr-1.5 text-xs text-ink">
                  <span className="max-w-[220px] truncate">{memberLabel(m.kind, m.ref)}</span>
                  <button
                    type="button"
                    className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-hover"
                    aria-label="Remove"
                    onClick={() => setDraft({ ...draft, members: draft.members.filter((x) => x !== m) })}
                  >
                    <HiX className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
              {draft.members.length === 0 && <li className="text-xs text-ink/50">Nobody listed yet.</li>}
            </ul>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDraft(null)}>Cancel</Button>
              <Button
                variant="primary"
                disabled={!draft.clientProfileUid || (draft.active && draft.members.length === 0)}
                onClick={() => setConfirming(true)}
              >
                Review change
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={confirming} onClose={() => setConfirming(false)} title="Confirm access change" size="md">
        {draft && (
          <div className="flex flex-col gap-4 text-sm text-ink/80">
            <p>
              {draft.active
                ? <>Only the <span className="tabular-nums">{draft.members.length}</span> listed people and roles will see{" "}
                    <strong>{clientLabel.get(draft.clientProfileUid) ?? "this client"}</strong>. Everyone else loses access immediately.</>
                : <>The restriction on <strong>{clientLabel.get(draft.clientProfileUid) ?? "this client"}</strong> will be switched off. Every firm user with access to Ratebook or Preflight will see it.</>}
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirming(false)} disabled={saving}>Back</Button>
              <Button variant="primary" onClick={() => void save()} loading={saving}>Confirm and save</Button>
            </div>
          </div>
        )}
      </Modal>

      <Drawer isOpen={!!history} onClose={() => setHistory(null)} title="Access list history" size="lg">
        {history && (
          <ul className="flex flex-col divide-y divide-border/60 text-sm">
            {history.events.length === 0 && <li className="py-3 text-ink/50">No changes recorded.</li>}
            {history.events.map((event) => (
              <li key={event.uid} className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-ink">
                  {EVENT_LABEL[event.eventType]}
                  {event.memberKind && event.memberRef ? ` · ${memberLabel(event.memberKind, event.memberRef)}` : ""}
                </span>
                <span className="text-xs text-ink/50 tabular-nums">
                  {userLabel.get(event.actorUid) ?? "Firm user"} · {formatDateTime(event.occurredAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Drawer>
    </div>
  );
}
