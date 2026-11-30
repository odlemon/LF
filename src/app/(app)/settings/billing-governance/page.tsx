"use client";

import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { HiOutlineChartBar, HiOutlineArchive } from "react-icons/hi";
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
import { SkeletonLines, SkeletonTiles } from "@/components/ui/Skeleton";

const USAGE_LABEL: Record<string, string> = {
  BILL_CHECKED: "Bills checked",
  AGREEMENT_LOADED: "Agreements loaded",
  AGREEMENT_ACTIVATED: "Agreements activated",
  APPROVAL_REQUESTED: "Approvals requested",
  PORTAL_SENT: "Sent to client portal",
  EXPORTED: "Exports",
};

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

  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-6 px-4 py-8 text-ink/90 sm:px-8">
      <section className="rounded-[2rem] border border-border/60 bg-surface p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-ink">
            <HiOutlineChartBar className="h-5 w-5" /> Ratebook and Preflight usage
          </h1>
          <Select
            className="sm:w-48"
            ariaLabel="Period"
            value={String(days)}
            onChange={(v) => {
              setUsageError(null);
              setDays(Number(v));
            }}
            options={[
              { value: "7", label: "Last 7 days" },
              { value: "30", label: "Last 30 days" },
              { value: "90", label: "Last 90 days" },
              { value: "365", label: "Last 12 months" },
            ]}
          />
        </div>
        <p className="mt-1 text-sm text-ink/60">Counts only. No client names, amounts or text are recorded.</p>
        {usageError ? (
          <p className="mt-4 text-sm text-ink/70">{usageError}</p>
        ) : !usage ? (
          <SkeletonTiles label="Loading usage" tiles={8} className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" />
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            <div className="rounded-2xl border border-border/60 bg-field p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-ink/50">Active people</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-ink">{usage.activeUsers}</div>
            </div>
            {Object.keys(USAGE_LABEL).map((type) => {
              const total = usage.totals.find((t) => t.eventType === type);
              return (
                <div key={type} className="rounded-2xl border border-border/60 bg-field p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-ink/50">{USAGE_LABEL[type]}</div>
                  <div className="mt-1 text-2xl font-bold tabular-nums text-ink">{total?.events ?? 0}</div>
                  <div className="text-[11px] text-ink/50 tabular-nums">{total?.activeUsers ?? 0} {(total?.activeUsers ?? 0) === 1 ? "person" : "people"}</div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-[2rem] border border-border/60 bg-surface p-5 shadow-sm sm:p-6">
        <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight text-ink">
          <HiOutlineArchive className="h-5 w-5" /> Retention of uploaded bills and unbilled time
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-ink/60">
          After the retention period the line content of uploaded bills and unbilled-time files is removed. Findings,
          verdicts, totals, approvals and outcomes are kept so reports still add up. Legal holds stop removal.
        </p>
        {retentionError ? (
          <p className="mt-4 text-sm text-ink/70">{retentionError}</p>
        ) : !retention ? (
          <SkeletonLines label="Loading retention settings" className="mt-4" />
        ) : (
          <div className="mt-4 flex flex-col gap-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink/70">
                Keep content for (days)
                <input
                  inputMode="numeric"
                  className="h-9 w-full rounded-full border border-border bg-field px-3 text-sm tabular-nums text-ink sm:w-40"
                  placeholder="Keep forever"
                  value={daysInput}
                  onChange={(e) => setDaysInput(e.target.value.replace(/[^0-9]/g, ""))}
                />
              </label>
              <label className="flex h-9 items-center gap-2 text-sm text-ink">
                <input type="checkbox" className="h-4 w-4 accent-black" checked={legalHold} onChange={(e) => setLegalHold(e.target.checked)} />
                Firm-wide legal hold
              </label>
              <Button variant="primary" disabled={!daysValid} onClick={() => setConfirm("policy")}>Save</Button>
              <Button variant="secondary" disabled={retention.retentionDays == null} onClick={() => setConfirm("purge")}>
                Remove due content now
              </Button>
            </div>
            {!daysValid && <p className="text-xs text-ink/70">Use 30 to 3650 days, or leave empty to keep content.</p>}
            <p className="text-xs text-ink/50 tabular-nums">
              Removed so far: {retention.checksPurged} bill checks · {retention.wipUploadsPurged} unbilled-time uploads
            </p>

            <div>
              <h3 className="text-sm font-semibold text-ink">Client legal holds</h3>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <input
                  className="h-9 min-w-0 flex-1 rounded-full border border-border bg-field px-3 text-sm text-ink"
                  placeholder="Client profile ID"
                  value={holdClient}
                  onChange={(e) => setHoldClient(e.target.value)}
                />
                <Button
                  variant="secondary"
                  disabled={!holdClient.trim() || busy}
                  onClick={() => void run(() => placeRetentionHold(holdClient.trim()), "Hold placed.").then(() => setHoldClient(""))}
                >
                  Place hold
                </Button>
              </div>
              <ul className="mt-3 flex flex-col divide-y divide-border/60">
                {retention.holds.length === 0 && <li className="py-2 text-xs text-ink/50">No client holds.</li>}
                {retention.holds.map((hold) => (
                  <li key={hold.clientProfileUid} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="min-w-0 truncate text-ink">{hold.clientName ?? hold.clientProfileUid}</span>
                    <Button
                      variant="secondary"
                      disabled={busy}
                      onClick={() => void run(() => releaseRetentionHold(hold.clientProfileUid), "Hold released.")}
                    >
                      Release
                    </Button>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-ink">Recent activity</h3>
              <ul className="mt-2 flex flex-col divide-y divide-border/60 text-sm">
                {retention.recentEvents.length === 0 && <li className="py-2 text-xs text-ink/50">Nothing recorded yet.</li>}
                {retention.recentEvents.map((event) => (
                  <li key={event.uid} className="flex flex-col gap-0.5 py-2 sm:flex-row sm:justify-between">
                    <span className="text-ink">
                      {RETENTION_EVENT_LABEL[event.eventType] ?? event.eventType}
                      {event.eventType === "POLICY_CHANGED"
                        ? ` · ${event.retentionDays == null ? "keep forever" : `${event.retentionDays} days`}`
                        : ""}
                    </span>
                    <span className="text-xs text-ink/50 tabular-nums">{formatDateTime(event.occurredAt)}</span>
                  </li>
                ))}
              </ul>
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
