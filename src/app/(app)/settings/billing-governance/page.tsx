"use client";

import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { HiOutlineBadgeCheck, HiOutlineClipboardCheck, HiOutlineDocumentText, HiOutlineDownload, HiOutlineHand, HiOutlineLockClosed, HiOutlinePaperAirplane, HiOutlineUserGroup } from "react-icons/hi";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import {
  getCommercialUsage,
  getRetention,
  placeRetentionHold,
  purgeRetentionNow,
  releaseRetentionHold,
  saveRetention,
  type RetentionSettings,
  type UsageSummary,
} from "@/lib/api/modules/client-access.api";
import { formatDateTime } from "@/lib/utils/format";
import { listClientCoverage } from "@/lib/api/modules/client-coverage.api";
import { SkeletonTiles } from "@/components/ui/Skeleton";
import { fieldClassName } from "@/components/ui/Input";

const USAGE_TYPES = [
  { type: "BILL_CHECKED", label: "Bills checked", icon: HiOutlineClipboardCheck },
  { type: "AGREEMENT_LOADED", label: "Agreements loaded", icon: HiOutlineDocumentText },
  { type: "AGREEMENT_ACTIVATED", label: "Agreements activated", icon: HiOutlineBadgeCheck },
  { type: "APPROVAL_REQUESTED", label: "Approvals requested", icon: HiOutlineHand },
  { type: "PORTAL_SENT", label: "Sent to client portal", icon: HiOutlinePaperAirplane },
  { type: "EXPORTED", label: "Exports", icon: HiOutlineDownload },
] as const;

const PERIODS = [
  { days: 7, label: "7 days", long: "last 7 days" },
  { days: 30, label: "30 days", long: "last 30 days" },
  { days: 90, label: "90 days", long: "last 90 days" },
  { days: 365, label: "12 months", long: "last 12 months" },
];

/** Common retention periods; null keeps content forever. */
const PRESETS: (number | null)[] = [90, 365, 730, 2555, null];

function periodLabel(days: number) {
  if (days % 365 === 0) return `${days / 365} ${days === 365 ? "year" : "years"}`;
  return `${days} days`;
}

const eyebrow = "text-[10px] font-bold uppercase tracking-[0.18em] text-ink/50";
const surface = "rounded-[2rem] border border-border/70 bg-surface";

const RETENTION_EVENT_LABEL: Record<string, string> = {
  POLICY_CHANGED: "Retention changed",
  HOLD_PLACED: "Client hold placed",
  HOLD_RELEASED: "Client hold released",
  CHECK_PURGED: "Bill content removed",
  WIP_PURGED: "Unbilled-time content removed",
};

function message(error: unknown, fallback: string) {
  return (error as { response?: { data?: { message?: string } } })?.response?.data?.message ?? fallback;
}

export default function BillingGovernancePage() {
  const [days, setDays] = useState(30);
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [usageError, setUsageError] = useState<string | null>(null);
  const [retention, setRetention] = useState<RetentionSettings | null>(null);
  const [retentionError, setRetentionError] = useState<string | null>(null);
  const [daysInput, setDaysInput] = useState("");
  const [legalHold, setLegalHold] = useState(false);
  const [holdClient, setHoldClient] = useState("");
  const [confirm, setConfirm] = useState<null | "policy" | "purge">(null);
  const [busy, setBusy] = useState(false);
  const [clients, setClients] = useState<{ uid: string; name: string }[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    listClientCoverage({ asOf: new Date().toISOString().slice(0, 10), page: 0, size: 200 }, controller.signal)
      .then((page) => setClients(page.items.map((c) => ({ uid: c.clientProfileUid, name: c.clientName })).sort((a, b) => a.name.localeCompare(b.name))))
      .catch(() => { /* The hold picker stays empty; holds already placed still list by name. */ });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    getCommercialUsage(days, controller.signal)
      .then(setUsage)
      .catch((error) => !controller.signal.aborted && setUsageError(message(error, "Usage could not be loaded.")));
    return () => controller.abort();
  }, [days]);

  const applyRetention = useCallback((settings: RetentionSettings) => {
    setRetention(settings);
    setDaysInput(settings.retentionDays == null ? "" : String(settings.retentionDays));
    setLegalHold(settings.legalHold);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    getRetention(controller.signal)
      .then(applyRetention)
      .catch((error) => !controller.signal.aborted && setRetentionError(message(error, "Retention could not be loaded.")));
    return () => controller.abort();
  }, [applyRetention]);

  const parsedDays = daysInput.trim() === "" ? null : Number(daysInput);
  const daysValid = parsedDays === null || (Number.isInteger(parsedDays) && parsedDays >= 30 && parsedDays <= 3650);

  const run = async (action: () => Promise<RetentionSettings>, done: string) => {
    setBusy(true);
    try {
      applyRetention(await action());
      toast.success(done);
      setConfirm(null);
    } catch (error) {
      toast.error(message(error, "The change could not be saved."));
    } finally {
      setBusy(false);
    }
  };

  const purge = async () => {
    setBusy(true);
    try {
      const result = await purgeRetentionNow();
      toast.success(result.skippedForLegalHold
        ? "Nothing removed: the firm is on legal hold."
        : `Removed content from ${result.checksPurged} bill checks and ${result.wipUploadsPurged} unbilled-time uploads.`);
      applyRetention(await getRetention());
      setConfirm(null);
    } catch (error) {
      toast.error(message(error, "The purge could not run."));
    } finally {
      setBusy(false);
    }
  };

  const holdOptions = clients.filter((c) => !retention?.holds.some((h) => h.clientProfileUid === c.uid));
  const policyDirty = retention != null && (parsedDays !== retention.retentionDays || legalHold !== retention.legalHold);
  const maxPeople = Math.max(usage?.activeUsers ?? 0, 1);

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-[1200px] flex-col gap-10 px-4 py-8 text-ink/90 sm:px-8">
      <header>
        <p className={eyebrow}>Settings</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Billing governance</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/60">How the firm uses Ratebook and Preflight, and how long uploaded bill content is kept.</p>
      </header>

      <section aria-labelledby="usage-title" className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 border-b border-border pb-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className={eyebrow}>01</p>
            <h2 id="usage-title" className="mt-1 text-lg font-bold tracking-tight text-ink">Usage</h2>
            <p className="mt-0.5 text-xs text-ink/55">Counts only. No client names, amounts or text are recorded.</p>
          </div>
          <div role="radiogroup" aria-label="Period" className="inline-flex w-fit rounded-full border border-border bg-field p-0.5">
            {PERIODS.map((p) => (
              <button key={p.days} type="button" role="radio" aria-checked={days === p.days}
                onClick={() => { if (days === p.days) return; setUsage(null); setUsageError(null); setDays(p.days); }}
                className={`h-8 rounded-full px-3.5 text-xs font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink ${days === p.days ? "bg-ink text-on-primary" : "text-ink/60 hover:text-ink"}`}>
                {p.label}
              </button>
            ))}
          </div>
        </div>
        {usageError ? (
          <p role="alert" className="rounded-xl border border-ink/25 bg-field/60 px-4 py-3 text-sm text-ink">{usageError}</p>
        ) : !usage ? (
          <SkeletonTiles label="Loading usage" tiles={7} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className={`${surface} flex flex-col justify-between p-4 sm:row-span-2`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase leading-tight tracking-[0.11em] text-ink/60">Active people</span>
                <span aria-hidden className="flex size-7 items-center justify-center rounded-full border border-border/70 bg-field text-ink/60"><HiOutlineUserGroup className="size-3.5" /></span>
              </div>
              <div>
                <div className="mt-6 text-4xl font-semibold tracking-tight text-ink tabular-nums">{usage.activeUsers}</div>
                <p className="mt-1 text-[10px] leading-snug text-ink/60">Used Ratebook or Preflight in the {PERIODS.find((p) => p.days === days)?.long ?? `last ${days} days`}.</p>
              </div>
            </div>
            {USAGE_TYPES.map(({ type, label, icon: Icon }) => {
              const total = usage.totals.find((t) => t.eventType === type);
              const events = total?.events ?? 0;
              const people = total?.activeUsers ?? 0;
              return (
                <div key={type} className={`${surface} flex flex-col gap-3 p-4`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase leading-tight tracking-[0.11em] text-ink/60">{label}</span>
                    <span aria-hidden className="flex size-7 items-center justify-center rounded-full border border-border/70 bg-field text-ink/60"><Icon className="size-3.5" /></span>
                  </div>
                  <div className={`text-xl font-semibold tracking-tight tabular-nums sm:text-2xl ${events > 0 ? "text-ink" : "text-ink/30"}`}>{events}</div>
                  <div>
                    <div className="h-1 overflow-hidden rounded-full bg-field" aria-hidden>
                      <div className="h-full rounded-full bg-ink" style={{ width: `${Math.round((people / maxPeople) * 100)}%` }} />
                    </div>
                    <p className="mt-1.5 text-[10px] leading-snug text-ink/60 tabular-nums">{people} of {usage.activeUsers} {usage.activeUsers === 1 ? "person" : "people"}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="retention-title" className="flex flex-col gap-4">
        <div className="border-b border-border pb-3">
          <p className={eyebrow}>02</p>
          <h2 id="retention-title" className="mt-1 text-lg font-bold tracking-tight text-ink">Retention of uploaded bills and unbilled time</h2>
          <p className="mt-0.5 max-w-3xl text-xs leading-5 text-ink/55">After the period, the line content of uploaded bills and unbilled-time files is removed. Findings, verdicts, totals, approvals and outcomes are kept, so reports still add up. Legal holds stop removal.</p>
        </div>
        {retentionError ? (
          <p role="alert" className="rounded-xl border border-ink/25 bg-field/60 px-4 py-3 text-sm text-ink">{retentionError}</p>
        ) : !retention ? (
          <SkeletonTiles label="Loading retention settings" tiles={3} className="grid grid-cols-1 gap-4 lg:grid-cols-3" />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
            <div className="flex flex-col gap-4">
              <div className={`${surface} flex flex-col gap-5 p-5`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-ink/50">Current rule</p>
                    <p className="mt-1 text-2xl font-bold tracking-tight text-ink">{retention.retentionDays == null ? "Keep forever" : periodLabel(retention.retentionDays)}</p>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold ${retention.legalHold ? "bg-ink text-on-primary" : "border border-border text-ink/60"}`}>
                    <HiOutlineLockClosed aria-hidden className="size-3.5" />{retention.legalHold ? "Legal hold on" : "No firm hold"}
                  </span>
                </div>
                <dl className="grid grid-cols-2 gap-3 border-t border-border/70 pt-4">
                  <div><dt className="text-[10px] font-bold uppercase tracking-wider text-ink/50">Bill checks cleared</dt><dd className="mt-1 text-xl font-bold tabular-nums text-ink">{retention.checksPurged}</dd></div>
                  <div><dt className="text-[10px] font-bold uppercase tracking-wider text-ink/50">Unbilled-time files cleared</dt><dd className="mt-1 text-xl font-bold tabular-nums text-ink">{retention.wipUploadsPurged}</dd></div>
                </dl>
                {retention.updatedAt && <p className="text-xs text-ink/50">Last changed {formatDateTime(retention.updatedAt)}</p>}
              </div>
              <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-ink/30 p-5">
                <div>
                  <p className="text-sm font-bold text-ink">Remove due content now</p>
                  <p className="mt-0.5 text-xs leading-5 text-ink/55">The nightly job does this on its own. Running it now cannot be undone.</p>
                </div>
                <Button variant="secondary" className="w-fit" disabled={retention.retentionDays == null || retention.legalHold} onClick={() => setConfirm("purge")}>Remove due content</Button>
                {retention.retentionDays == null && <p className="text-[11px] text-ink/50">Set a period first; nothing is due while content is kept forever.</p>}
              </div>
            </div>

            <div className={`${surface} flex flex-col gap-5 p-5`}>
              <div>
                <p className="text-sm font-bold text-ink">Keep content for</p>
                <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Retention period">
                  {PRESETS.map((preset) => {
                    const active = preset === null ? parsedDays === null : parsedDays === preset;
                    return (
                      <button key={String(preset)} type="button" role="radio" aria-checked={active}
                        onClick={() => setDaysInput(preset === null ? "" : String(preset))}
                        className={`h-9 rounded-full px-4 text-xs font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${active ? "bg-ink text-on-primary" : "border border-border text-ink/70 hover:border-ink/40 hover:text-ink"}`}>
                        {preset === null ? "Keep forever" : periodLabel(preset)}
                      </button>
                    );
                  })}
                </div>
                <label className="mt-4 flex max-w-xs flex-col gap-1.5 text-[10px] font-bold uppercase tracking-wider text-ink/55">
                  Or a number of days
                  <span className="relative flex items-center">
                    <input
                      inputMode="numeric"
                      className={`${fieldClassName} pr-14 tabular-nums normal-case tracking-normal`}
                      placeholder="Keep forever"
                      value={daysInput}
                      onChange={(e) => setDaysInput(e.target.value.replace(/[^0-9]/g, ""))}
                    />
                    <span className="pointer-events-none absolute right-4 text-xs font-semibold normal-case tracking-normal text-ink/40">days</span>
                  </span>
                </label>
                {!daysValid && <p className="mt-2 text-xs text-ink">Use 30 to 3650 days, or leave it empty to keep content.</p>}
              </div>

              <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-border bg-field/40 p-4">
                <span>
                  <span className="block text-sm font-bold text-ink">Firm-wide legal hold</span>
                  <span className="mt-0.5 block text-xs leading-5 text-ink/55">Stops all removal, for every client, while it is on.</span>
                </span>
                <input type="checkbox" role="switch" className="peer sr-only" checked={legalHold} onChange={(e) => setLegalHold(e.target.checked)} />
                <span aria-hidden className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-border transition after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-surface after:shadow after:transition peer-checked:bg-ink peer-checked:after:translate-x-5 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink" />
              </label>

              <div className="mt-auto flex flex-wrap items-center gap-3 border-t border-border/70 pt-4">
                <Button variant="primary" disabled={!daysValid || !policyDirty} onClick={() => setConfirm("policy")}>Save retention</Button>
                {policyDirty
                  ? <button type="button" className="text-xs font-bold text-ink/60 underline-offset-4 hover:text-ink hover:underline" onClick={() => applyRetention(retention)}>Discard changes</button>
                  : <span className="text-xs text-ink/45">No unsaved changes</span>}
              </div>
            </div>

            <div className={`${surface} flex flex-col gap-4 p-5`}>
              <div>
                <p className="text-sm font-bold text-ink">Client legal holds</p>
                <p className="mt-0.5 text-xs leading-5 text-ink/55">Keeps one client&apos;s content whatever the period.</p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Select className="min-w-0 flex-1" ariaLabel="Client to hold" placeholder={clients.length ? "Choose a client" : "No clients to choose"} value={holdClient} onChange={setHoldClient}
                  options={holdOptions.map((c) => ({ value: c.uid, label: c.name }))} />
                <Button variant="secondary" disabled={!holdClient || busy}
                  onClick={() => void run(() => placeRetentionHold(holdClient), "Hold placed.").then(() => setHoldClient(""))}>
                  Place hold
                </Button>
              </div>
              {retention.holds.length === 0 ? (
                <p className="rounded-xl bg-field/70 px-4 py-3 text-xs text-ink/55">No client is on hold.</p>
              ) : (
                <ul className="flex flex-col divide-y divide-border/70 rounded-xl border border-border px-4">
                  {retention.holds.map((hold) => (
                    <li key={hold.clientProfileUid} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <span className="flex min-w-0 items-center gap-2"><HiOutlineLockClosed aria-hidden className="size-4 shrink-0 text-ink/50" /><span className="truncate font-semibold text-ink">{hold.clientName ?? hold.clientProfileUid}</span></span>
                      <button type="button" disabled={busy} className="text-xs font-bold text-ink/60 underline-offset-4 hover:text-ink hover:underline disabled:opacity-40"
                        onClick={() => void run(() => releaseRetentionHold(hold.clientProfileUid), "Hold released.")}>Release</button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className={`${surface} flex flex-col gap-4 p-5`}>
              <p className="text-sm font-bold text-ink">Recent activity</p>
              {retention.recentEvents.length === 0 ? (
                <p className="rounded-xl bg-field/70 px-4 py-3 text-xs text-ink/55">Nothing recorded yet.</p>
              ) : (
                <ol className="relative flex flex-col gap-4 border-l border-border pl-5">
                  {retention.recentEvents.map((event) => (
                    <li key={event.uid} className="relative">
                      <span aria-hidden className="absolute -left-[1.6rem] top-1 size-2.5 rounded-full border-2 border-surface bg-ink" />
                      <p className="text-sm font-semibold text-ink">
                        {RETENTION_EVENT_LABEL[event.eventType] ?? event.eventType}
                        {event.eventType === "POLICY_CHANGED" ? <span className="font-normal text-ink/60"> · {event.retentionDays == null ? "keep forever" : periodLabel(event.retentionDays)}</span> : null}
                      </p>
                      <p className="text-xs text-ink/50 tabular-nums">{formatDateTime(event.occurredAt)}</p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        )}
      </section>

      <Modal isOpen={confirm === "policy"} onClose={() => setConfirm(null)} title="Confirm retention change" size="md">
        <div className="flex flex-col gap-4 text-sm text-ink/80">
          <p>
            {parsedDays == null
              ? "Uploaded bill and unbilled-time content will be kept until you set a period."
              : `Line content older than ${parsedDays} days will be removed by the nightly job. This cannot be undone.`}
            {legalHold ? " The firm-wide legal hold stops all removal while it is on." : ""}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirm(null)} disabled={busy}>Back</Button>
            <Button
              variant="primary"
              loading={busy}
              onClick={() => void run(() => saveRetention({ retentionDays: parsedDays, legalHold, confirm: true }), "Retention saved.")}
            >
              Confirm and save
            </Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={confirm === "purge"} onClose={() => setConfirm(null)} title="Remove due content now" size="md">
        <div className="flex flex-col gap-4 text-sm text-ink/80">
          <p>Line content past the retention period will be removed now. Findings and totals stay. This cannot be undone.</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirm(null)} disabled={busy}>Back</Button>
            <Button variant="danger" loading={busy} onClick={() => void purge()}>Remove content</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
