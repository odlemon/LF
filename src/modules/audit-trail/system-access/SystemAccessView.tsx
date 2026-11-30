"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { HiEye, HiOutlineDownload, HiOutlineFilter, HiOutlineClock } from "react-icons/hi";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { DatePicker } from "@/components/ui/DatePicker";
import { Drawer } from "@/components/ui/Drawer";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Pagination } from "@/components/ui/Pagination";
import { Select } from "@/components/ui/Select";
import { accessAuditApi } from "@/lib/api/modules/accessAudit.api";
import type { PaginatedResponse } from "@/lib/api/modules/audit.api";
import { apiErrorMessage } from "@/lib/apiError";
import { formatDateTime } from "@/lib/utils/format";
import {
  ACCESS_EVENT_LABELS,
  SURFACE_LABELS,
  deviceLabel,
  type AccessEvent,
  type AccessEventFilters,
  type AccessEventType,
  type AccessSession,
} from "./types";

const PAGE_SIZE = 25;

const EVENT_OPTIONS = [
  { value: "ALL", label: "All events" },
  ...(Object.keys(ACCESS_EVENT_LABELS) as AccessEventType[]).map((key) => ({
    value: key,
    label: ACCESS_EVENT_LABELS[key],
  })),
];

const SURFACE_OPTIONS = [
  { value: "ALL", label: "Firm app and portal" },
  { value: "FIRM_APP", label: SURFACE_LABELS.FIRM_APP },
  { value: "PORTAL", label: SURFACE_LABELS.PORTAL },
];

/** The shared date style with seconds, for the exact time in the detail view. */
function exactTime(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return formatDateTime(iso);
  return `${formatDateTime(d)}:${String(d.getSeconds()).padStart(2, "0")}`;
}

/** Black-and-white event pill: solid for the events an admin should notice, outlined otherwise. */
function EventPill({ type }: { type: AccessEventType }) {
  const strong = type === "LOGIN_FAILED" || type === "SESSION_EXPIRED" || type === "PASSWORD_RESET";
  return (
    <span
      className={`inline-flex h-6 items-center whitespace-nowrap rounded-full border px-2.5 text-[10px] font-bold uppercase tracking-wider ${
        strong ? "border-ink bg-ink text-canvas" : "border-border bg-surface text-ink/80"
      }`}
    >
      {ACCESS_EVENT_LABELS[type] || type}
    </span>
  );
}

function FilterLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="text-[10px] font-extrabold text-ink/60 uppercase tracking-widest">{children}</label>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 border-t border-border/60 pt-3">
      <span className="font-extrabold text-ink/60 uppercase tracking-wide text-[10px]">{label}</span>
      <span className="text-sm font-medium text-ink break-words mt-0.5">{children || "—"}</span>
    </div>
  );
}

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), ms);
    return () => window.clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

export function SystemAccessView() {
  const searchParams = useSearchParams();

  const [user, setUser] = useState(searchParams.get("user") || "");
  const [eventType, setEventType] = useState(searchParams.get("eventType") || "ALL");
  const [surface, setSurface] = useState("ALL");
  const [country, setCountry] = useState("");
  const [ip, setIp] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(0);
  const [reloadToken, setReloadToken] = useState(0);
  const [isExporting, setIsExporting] = useState(false);

  const typedUser = useDebounced(user, 350);
  const typedCountry = useDebounced(country, 350);
  const typedIp = useDebounced(ip, 350);

  const filters: AccessEventFilters = useMemo(
    () => ({ user: typedUser, eventType, surface, country: typedCountry, ip: typedIp, dateFrom, dateTo }),
    [typedUser, eventType, surface, typedCountry, typedIp, dateFrom, dateTo]
  );
  const requestKey = JSON.stringify({ filters, page, reloadToken });

  const [result, setResult] = useState<{ key: string; data?: PaginatedResponse<AccessEvent>; error?: string } | null>(
    null
  );
  const isLoading = result?.key !== requestKey;

  useEffect(() => {
    let cancelled = false;
    accessAuditApi.list(filters, page, PAGE_SIZE).then(
      (data) => {
        if (!cancelled) setResult({ key: requestKey, data });
      },
      (err: unknown) => {
        if (!cancelled) {
          setResult({ key: requestKey, error: apiErrorMessage(err, "System access events could not be loaded.") });
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, [filters, page, requestKey]);

  const events = result?.data?.content ?? [];
  const totalPages = result?.data?.totalPages ?? 0;
  const loadError = !isLoading ? result?.error : undefined;

  // Detail drawer: the full record (full IP and User-Agent) is fetched when it opens.
  const [detailUid, setDetailUid] = useState<string | null>(searchParams.get("event"));
  const [detail, setDetail] = useState<{ uid: string; event?: AccessEvent; error?: string } | null>(null);
  useEffect(() => {
    if (!detailUid) return;
    let cancelled = false;
    accessAuditApi.detail(detailUid).then(
      (event) => {
        if (!cancelled) setDetail({ uid: detailUid, event });
      },
      (err: unknown) => {
        if (!cancelled) setDetail({ uid: detailUid, error: apiErrorMessage(err, "This record could not be loaded.") });
      }
    );
    return () => {
      cancelled = true;
    };
  }, [detailUid]);
  const detailState = detail && detail.uid === detailUid ? detail : null;

  // Session timeline drawer for one person.
  const [timelineUser, setTimelineUser] = useState<string | null>(null);
  const [timeline, setTimeline] = useState<{ user: string; sessions?: AccessSession[]; error?: string } | null>(null);
  useEffect(() => {
    if (!timelineUser) return;
    let cancelled = false;
    accessAuditApi.timeline(timelineUser, dateFrom || undefined, dateTo || undefined).then(
      (sessions) => {
        if (!cancelled) setTimeline({ user: timelineUser, sessions });
      },
      (err: unknown) => {
        if (!cancelled) {
          setTimeline({ user: timelineUser, error: apiErrorMessage(err, "Sessions could not be loaded.") });
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, [timelineUser, dateFrom, dateTo]);
  const timelineState = timeline && timeline.user === timelineUser ? timeline : null;

  const clearFilters = () => {
    setUser("");
    setEventType("ALL");
    setSurface("ALL");
    setCountry("");
    setIp("");
    setDateFrom("");
    setDateTo("");
    setPage(0);
  };

  const handleExport = useCallback(async () => {
    setIsExporting(true);
    try {
      const blob = await accessAuditApi.exportCsv(filters);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `system-access-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success("System access export downloaded.");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Export failed."));
    } finally {
      setIsExporting(false);
    }
  }, [filters]);

  const onFilter = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setPage(0);
  };

  return (
    <div className="flex flex-col gap-6" data-testid="system-access-view">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-sm text-ink/60 max-w-2xl">
          Sign-ins, sign-outs, sessions and pages opened in the firm app and the client portal. Times are shown in
          your local time; addresses are shortened here and shown in full in each record.
        </p>
        <Button
          variant="primary"
          onClick={handleExport}
          disabled={isExporting}
          className="self-start text-xs sm:self-center shrink-0"
        >
          <HiOutlineDownload className="w-4 h-4" />
          {isExporting ? "Exporting..." : "Export CSV"}
        </Button>
      </div>

      <div className="bg-surface rounded-[2rem] border border-border/60 p-5 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div className="flex flex-col gap-1.5">
            <FilterLabel>User</FilterLabel>
            <Input
              value={user}
              onChange={(e) => onFilter(setUser)(e.target.value)}
              placeholder="Email or part of it"
              aria-label="Filter by user"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <FilterLabel>Event</FilterLabel>
            <Select value={eventType} onChange={onFilter(setEventType)} options={EVENT_OPTIONS} />
          </div>
          <div className="flex flex-col gap-1.5">
            <FilterLabel>Surface</FilterLabel>
            <Select value={surface} onChange={onFilter(setSurface)} options={SURFACE_OPTIONS} />
          </div>
          <div className="flex flex-col gap-1.5">
            <FilterLabel>Country</FilterLabel>
            <Input
              value={country}
              onChange={(e) => onFilter(setCountry)(e.target.value)}
              placeholder="e.g. GB or United Kingdom"
              aria-label="Filter by country"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <FilterLabel>IP address</FilterLabel>
            <Input
              value={ip}
              onChange={(e) => onFilter(setIp)(e.target.value)}
              placeholder="Starts with, e.g. 81.2."
              aria-label="Filter by IP address"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <FilterLabel>Date from</FilterLabel>
            <DatePicker value={dateFrom} onChange={onFilter(setDateFrom)} placeholder="Select date..." />
          </div>
          <div className="flex flex-col gap-1.5">
            <FilterLabel>Date to</FilterLabel>
            <DatePicker value={dateTo} onChange={onFilter(setDateTo)} placeholder="Select date..." />
          </div>
          <div className="flex items-end justify-end">
            <button
              onClick={clearFilters}
              type="button"
              aria-label="Clear filters"
              title="Clear filters"
              className="p-2.5 rounded-full border border-border/50 bg-field hover:bg-canvas text-ink/60 hover:text-ink transition-all"
            >
              <HiOutlineFilter className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {loadError ? (
        <div className="flex flex-col gap-3">
          <Alert variant="error" message={loadError} />
          <Button variant="secondary" className="self-start text-xs" onClick={() => setReloadToken((n) => n + 1)}>
            Try again
          </Button>
        </div>
      ) : (
        <div className="bg-surface rounded-[2rem] border border-border/60 shadow-sm overflow-hidden flex flex-col">
          <div className="overflow-x-auto rates-scrollable">
            {/* A minimum width so narrow panes scroll the table instead of squeezing columns: at ~800px the
                Page column wrapped a few characters per line and Device was cut off (PT-21). */}
            <table className="w-full min-w-[980px] text-left text-sm border-collapse">
              <thead>
                <tr className="bg-field/60 text-xs font-bold text-ink/60 border-b border-border">
                  <th className="px-5 py-4">Time</th>
                  <th className="px-5 py-4">User</th>
                  <th className="px-5 py-4">Event</th>
                  <th className="px-5 py-4">Page</th>
                  <th className="px-5 py-4">Location</th>
                  <th className="px-5 py-4">Device</th>
                  <th className="px-5 py-4">IP</th>
                  <th className="px-5 py-4 w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {isLoading && events.length === 0 ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      {Array.from({ length: 8 }).map((__, j) => (
                        <td key={j} className="px-5 py-5">
                          <div className="h-3.5 bg-canvas rounded-lg w-20" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : events.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12">
                      <EmptyState
                        title="No system access events match these filters."
                        description="Sign-ins, sign-outs and page views appear here as people use Lysp."
                      />
                    </td>
                  </tr>
                ) : (
                  events.map((event) => (
                    <tr
                      key={event.uid}
                      className={`hover:bg-field/20 text-ink/90 transition-colors ${isLoading ? "opacity-60" : ""}`}
                      data-access-event={event.eventType}
                    >
                      <td className="px-5 py-4 whitespace-nowrap text-xs font-medium text-ink/60">
                        {formatDateTime(event.occurredAt)}
                      </td>
                      <td className="px-5 py-4">
                        {event.userEmail ? (
                          <button
                            type="button"
                            onClick={() => setTimelineUser(event.userEmail)}
                            className="font-bold text-ink hover:underline underline-offset-2 text-left cursor-pointer"
                            title="Show this person's sessions"
                          >
                            {event.userEmail}
                          </button>
                        ) : (
                          <span className="text-ink/50">—</span>
                        )}
                        <div className="text-[11px] text-ink/50 mt-0.5">{SURFACE_LABELS[event.surface]}</div>
                      </td>
                      <td className="px-5 py-4">
                        <EventPill type={event.eventType} />
                      </td>
                      <td className="px-5 py-4 text-xs max-w-[16rem]">
                        {event.path ? (
                          <span
                            className="block truncate whitespace-nowrap font-mono text-ink/75"
                            title={event.pageTitle ? `${event.path} (${event.pageTitle})` : event.path}
                          >
                            {event.path}
                          </span>
                        ) : (
                          <span className="text-ink/40">—</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-xs text-ink/75 whitespace-nowrap">{event.location || "—"}</td>
                      <td className="px-5 py-4 text-xs text-ink/75 min-w-[10rem] whitespace-nowrap">{deviceLabel(event)}</td>
                      <td className="px-5 py-4 text-xs font-mono text-ink/60 whitespace-nowrap">
                        {event.ipAddress || "—"}
                      </td>
                      <td className="px-5 py-4 text-center">
                        <button
                          type="button"
                          onClick={() => setDetailUid(event.uid)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink/60 transition-all hover:bg-field hover:text-ink cursor-pointer"
                          aria-label="View this access record in full"
                          title="View record"
                        >
                          <HiEye className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="px-6 pb-2 shrink-0">
              <Pagination currentPage={page} totalPages={totalPages} onPageChange={(p) => setPage(p)} />
            </div>
          )}
        </div>
      )}

      <Drawer isOpen={!!detailUid} onClose={() => setDetailUid(null)} title="Access record" size="md">
        {!detailState ? (
          <div className="flex flex-col gap-3 animate-pulse">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-10 bg-field rounded-xl" />
            ))}
          </div>
        ) : detailState.error ? (
          <Alert variant="error" message={detailState.error} />
        ) : detailState.event ? (
          <div className="flex flex-col gap-4 text-xs" data-testid="access-detail">
            <div className="flex items-center justify-between gap-3">
              <EventPill type={detailState.event.eventType} />
              <span className="text-ink/60">{SURFACE_LABELS[detailState.event.surface]}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
              <Field label="When (your time)">{exactTime(detailState.event.occurredAt)}</Field>
              <Field label="When (UTC)">{detailState.event.occurredAt}</Field>
              <Field label="User">{detailState.event.userEmail}</Field>
              <Field label="User ID">{detailState.event.userUid}</Field>
              <Field label="Page">{detailState.event.path}</Field>
              <Field label="Page title">{detailState.event.pageTitle}</Field>
              <Field label="IP address">{detailState.event.ipAddress}</Field>
              <Field label="Location">{detailState.event.location}</Field>
              <Field label="City / region">
                {[detailState.event.city, detailState.event.region].filter(Boolean).join(", ")}
              </Field>
              <Field label="Country">
                {detailState.event.country
                  ? `${detailState.event.country}${detailState.event.countryCode ? ` (${detailState.event.countryCode})` : ""}`
                  : null}
              </Field>
              <Field label="Approximate coordinates">
                {detailState.event.latitude != null && detailState.event.longitude != null
                  ? `${detailState.event.latitude}, ${detailState.event.longitude}`
                  : null}
              </Field>
              <Field label="Device">{deviceLabel(detailState.event)}</Field>
              <Field label="Session">{detailState.event.sessionId}</Field>
              <Field label="Detail">{detailState.event.detail}</Field>
            </div>
            <Field label="User-Agent">
              <span className="font-mono text-[11px] text-ink/70">{detailState.event.userAgent}</span>
            </Field>
            {detailState.event.userEmail && (
              <Button
                variant="secondary"
                className="self-start text-xs"
                onClick={() => {
                  setTimelineUser(detailState.event?.userEmail ?? null);
                  setDetailUid(null);
                }}
              >
                <HiOutlineClock className="w-4 h-4" />
                Show this person&apos;s sessions
              </Button>
            )}
          </div>
        ) : null}
      </Drawer>

      <Drawer
        isOpen={!!timelineUser}
        onClose={() => setTimelineUser(null)}
        title={timelineUser ? `Sessions: ${timelineUser}` : "Sessions"}
        size="lg"
      >
        {!timelineState ? (
          <div className="flex flex-col gap-3 animate-pulse">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-24 bg-field rounded-2xl" />
            ))}
          </div>
        ) : timelineState.error ? (
          <Alert variant="error" message={timelineState.error} />
        ) : !timelineState.sessions || timelineState.sessions.length === 0 ? (
          <EmptyState title="No sessions recorded for this person in the selected dates." />
        ) : (
          <div className="flex flex-col gap-5" data-testid="access-timeline">
            {timelineState.sessions.map((session) => (
              <section
                key={session.sessionId ?? "outside"}
                className="rounded-2xl border border-border/70 bg-surface p-4"
              >
                <header className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                  <h3 className="text-sm font-bold text-ink">
                    {session.sessionId ? `Session from ${formatDateTime(session.startedAt)}` : "Outside a session"}
                  </h3>
                  <span className="text-[11px] text-ink/55">
                    {SURFACE_LABELS[session.surface]}
                    {session.sessionId
                      ? session.endedBy === "LOGOUT"
                        ? " · signed out"
                        : session.endedBy === "SESSION_EXPIRED"
                          ? " · expired"
                          : " · no sign-out recorded"
                      : ""}
                  </span>
                </header>
                <ol className="relative border-l border-border ml-1.5 flex flex-col gap-3">
                  {session.events.map((event) => (
                    <li key={event.uid} className="pl-4 relative">
                      <span
                        className={`absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border ${
                          event.eventType === "PAGE_VIEW" ? "bg-surface border-ink/40" : "bg-ink border-ink"
                        }`}
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-mono text-ink/55">{formatDateTime(event.occurredAt)}</span>
                        <EventPill type={event.eventType} />
                        {event.path && <span className="text-xs font-mono text-ink/80 break-all">{event.path}</span>}
                      </div>
                      {event.eventType !== "PAGE_VIEW" && (
                        <div className="text-[11px] text-ink/55 mt-1">
                          {[event.location, deviceLabel(event), event.ipAddress].filter(Boolean).join(" · ")}
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        )}
      </Drawer>
    </div>
  );
}
