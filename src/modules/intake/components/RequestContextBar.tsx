"use client";

import { localToday } from "@/lib/utils/format";
import { useId, useState, type ReactNode } from "react";
import {
  HiOutlineCalendar,
  HiOutlineClipboardList,
  HiOutlineEye,
  HiOutlineEyeOff,
  HiOutlineLightBulb,
  HiOutlineShieldCheck,
  HiX,
} from "react-icons/hi";
import { intakeApi } from "@/lib/api/modules/intake.api";
import {
  ClientAiPolicyBanner,
  isAiBlocked,
  useClientAiStanding,
} from "@/modules/ai-config/components/ClientAiPolicyBanner";
import { AiCallLogList, useRequestAiCalls } from "@/modules/ai-config/components/RequestAiCallLog";
import { HouseViewCitation } from "./HouseViewCitation";
import { formatDay, GuidelineTermsList, ParentGuidelineNotice, useGuidelineTerms, useParentGuidelineNotice } from "./IntakeGuidelineTerms";

type PanelKey = "positions" | "ai" | "log" | "guideline" | "start";

/**
 * Everything the firm knows before the conversation starts, held in one quiet row: the positions the firm already
 * holds, the client's AI policy, the model log, the client's guideline and when the matter starts. Each is a pill
 * that opens one scrollable panel below the row; all of them are hidden until asked for, so the conversation gets
 * the space. A client whose AI is blocked is the exception: that notice always shows, because it changes what the
 * user can do next.
 */
export function RequestContextBar({
  requestUid,
  clientProfileUid,
  expectedStartDate,
  onExpectedStartDateChange,
  refreshKey,
  manualSurface,
  threadHasPolicyNotice = false,
  className = "",
}: {
  /** True while the thread already shows the policy notice, so the card here would repeat it. */
  threadHasPolicyNotice?: boolean;
  requestUid: string;
  clientProfileUid: string;
  expectedStartDate: string | null;
  onExpectedStartDateChange: (date: string | null) => void;
  /** Changes whenever the conversation moves, so the model log counts new calls. */
  refreshKey?: unknown;
  /** Where "Scope manually" goes when the client's AI is blocked; undefined once a plan exists. */
  manualSurface?: string;
  className?: string;
}) {
  const panelId = useId();
  const [active, setActive] = useState<PanelKey | null>(null);
  const toggle = (key: PanelKey) => setActive((current) => (current === key ? null : key));
  const [positionCount, setPositionCount] = useState(0);
  const [quotes, setQuotes] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dateError, setDateError] = useState<string | null>(null);

  const { loading: aiLoading, standing, selfHostedMissing, refusedPending } = useClientAiStanding(clientProfileUid);
  const { log } = useRequestAiCalls(requestUid, refreshKey);
  const terms = useGuidelineTerms(clientProfileUid, expectedStartDate);
  const parentNotice = useParentGuidelineNotice(clientProfileUid, expectedStartDate, Array.isArray(terms) && terms.length === 0);
  const blocked = isAiBlocked(standing) || refusedPending;
  const calls = log?.calls.length ?? 0;
  const refusals = log?.refusals.length ?? 0;

  const saveDate = async (value: string) => {
    setSaving(true);
    setDateError(null);
    try {
      const updated = await intakeApi.setExpectedStartDate(requestUid, value || null);
      onExpectedStartDateChange(updated.expectedStartDate ?? null);
    } catch {
      setDateError("Couldn't save the start date. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const today = localToday();
  const startNote = expectedStartDate
    ? expectedStartDate > today
      ? `Terms in force on ${formatDay(expectedStartDate)} apply.`
      : "That date has passed, so today's terms apply."
    : "Not set, so today's terms apply. Set it to check against the terms in force when work starts.";
  const guidelineOpen = active === "guideline";

  return (
    <div className={`w-full ${className}`}>
      {(blocked || selfHostedMissing) && !threadHasPolicyNotice && (
        <ClientAiPolicyBanner
          clientProfileUid={clientProfileUid}
          manualSurface={manualSurface}
          manualPermission="REQUEST_UPDATE"
          manualPath="Chat is off for this client. Build the scope by hand: add phases, tasks and hours in the scope panel."
          className="mb-2"
        />
      )}

      {parentNotice && <ParentGuidelineNotice notice={parentNotice} className="mb-2" />}

      <div className="flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="Request context">
        {positionCount > 0 && (
          <Pill
            icon={<HiOutlineLightBulb className="h-3.5 w-3.5" />}
            label={`Firm positions · ${positionCount}`}
            active={active === "positions"}
            controls={`${panelId}-positions`}
            onClick={() => toggle("positions")}
          />
        )}
        {!blocked && !selfHostedMissing && (
          <Pill
            icon={<HiOutlineShieldCheck className="h-3.5 w-3.5" />}
            label={aiLoading ? "AI policy" : standing?.aiUse === "LOCAL_ONLY" ? "AI: self-hosted only" : "AI allowed"}
            active={active === "ai"}
            controls={`${panelId}-ai`}
            onClick={() => toggle("ai")}
          />
        )}
        <Pill
          icon={<HiOutlineClipboardList className="h-3.5 w-3.5" />}
          label={`Model log${log ? ` · ${calls} ${calls === 1 ? "call" : "calls"}${refusals > 0 ? ` · ${refusals} refused` : ""}` : ""}`}
          alert={refusals > 0}
          active={active === "log"}
          controls={`${panelId}-log`}
          onClick={() => toggle("log")}
        />
        <Pill
          icon={guidelineOpen ? <HiOutlineEyeOff className="h-3.5 w-3.5" /> : <HiOutlineEye className="h-3.5 w-3.5" />}
          label={terms === null ? "Client guideline" : terms === "error" ? "Client guideline · unavailable" : `Client guideline · ${terms.length === 0 ? "none" : terms.length}`}
          active={guidelineOpen}
          controls={`${panelId}-guideline`}
          onClick={() => toggle("guideline")}
        />
        <Pill
          icon={<HiOutlineCalendar className="h-3.5 w-3.5" />}
          label={expectedStartDate ? `Starts ${formatDay(expectedStartDate)}` : "Start date not set"}
          active={active === "start"}
          controls={`${panelId}-start`}
          onClick={() => toggle("start")}
        />
      </div>

      {/* The positions are always mounted so the pill can show their count; only their panel comes and goes. */}
      <div hidden={active !== "positions"}>
        <Panel id={`${panelId}-positions`} title="Positions the firm already holds" subtitle="Read by the agent before it scopes. Correct one and every future matter of this kind is told." onClose={() => setActive(null)}>
          <HouseViewCitation requestUid={requestUid} bare onCount={setPositionCount} />
        </Panel>
      </div>

      {active === "ai" && !blocked && (
        <Panel id={`${panelId}-ai`} title="Client AI policy" onClose={() => setActive(null)}>
          <p className="px-4 py-4 text-xs leading-5 text-ink/75" role="status">
            {standing?.aiUse === "LOCAL_ONLY"
              ? "Only a model the firm has marked self-hosted may be used for this client."
              : "AI may be used for this client."}{" "}
            Every model call made for this request is recorded in the model log.
          </p>
        </Panel>
      )}

      {active === "log" && (
        <Panel
          id={`${panelId}-log`}
          title="Model log"
          subtitle="Every model call made for this request, and any the client's AI policy refused."
          onClose={() => setActive(null)}
        >
          {log ? <AiCallLogList log={log} /> : <div className="m-4 h-10 animate-pulse rounded-lg bg-field" aria-busy="true" />}
        </Panel>
      )}

      {guidelineOpen && (
        <Panel
          id={`${panelId}-guideline`}
          title="Client guideline"
          subtitle={terms && terms !== "error" ? `What this pricing has to respect · ${terms.length} ${terms.length === 1 ? "term" : "terms"}` : undefined}
          onClose={() => setActive(null)}
          action={
            terms && terms !== "error" && terms.length > 0 ? (
              <button
                type="button"
                onClick={() => setQuotes((value) => !value)}
                className="text-xs font-medium text-ink/55 underline-offset-2 hover:text-ink hover:underline"
              >
                {quotes ? "Hide clause text" : "Show clause text"}
              </button>
            ) : null
          }
        >
          {terms === null ? (
            <div className="m-4 h-16 animate-pulse rounded-lg bg-field" aria-busy="true" aria-label="Loading the client's guideline terms" />
          ) : terms === "error" ? (
            <p role="alert" className="px-4 py-4 text-xs leading-5 text-ink/65">
              The client&apos;s guideline terms could not be loaded. This does not mean the client has none; reload the
              page to try again.
            </p>
          ) : terms.length === 0 ? (
            <p className="px-4 py-4 text-xs leading-5 text-ink/65">
              No published guideline is in force for this client
              {expectedStartDate ? ` on ${formatDay(expectedStartDate)}` : " today"}, so pricing is not checked against
              guideline terms.
              {expectedStartDate ? "" : " A guideline that takes effect later applies once the matter start date falls within it."}
            </p>
          ) : (
            <GuidelineTermsList terms={terms} quotes={quotes} />
          )}
        </Panel>
      )}

      {active === "start" && (
        <Panel id={`${panelId}-start`} title="Matter starts" onClose={() => setActive(null)}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-4 text-xs text-ink/65">
            <label htmlFor={`start-${requestUid}`} className="sr-only">
              Matter starts
            </label>
            <input
              id={`start-${requestUid}`}
              type="date"
              value={expectedStartDate ?? ""}
              disabled={saving}
              onChange={(event) => void saveDate(event.target.value)}
              className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink"
            />
            <span className="min-w-0 flex-1 basis-48">{startNote}</span>
            {dateError && (
              <span role="alert" className="w-full font-semibold text-ink">
                {dateError}
              </span>
            )}
          </div>
        </Panel>
      )}
    </div>
  );
}

function Pill({
  icon,
  label,
  active,
  alert = false,
  controls,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  active: boolean;
  alert?: boolean;
  controls: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={active}
      aria-controls={controls}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
        active
          ? "border-ink bg-ink text-on-primary"
          : "border-border bg-surface text-ink/70 hover:border-ink/30 hover:text-ink"
      }`}
    >
      {icon}
      <span>{label}</span>
      {alert && <span className="h-1.5 w-1.5 rounded-full bg-ink ring-2 ring-surface" aria-label="Some calls were refused" />}
    </button>
  );
}

function Panel({
  id,
  title,
  subtitle,
  action,
  onClose,
  children,
}: {
  id: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-label={title}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      className="mt-2 overflow-hidden rounded-2xl border border-border bg-surface shadow-[0_10px_30px_-12px_rgba(0,0,0,0.18)]"
    >
      <header className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-ink">{title}</h2>
          {subtitle && <p className="mt-0.5 text-[11px] leading-4 text-ink/55">{subtitle}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {action}
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="flex h-6 w-6 items-center justify-center rounded-full text-ink/55 transition-colors hover:bg-field hover:text-ink cursor-pointer"
          >
            <HiX className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>
      {/* Focusable so a keyboard user can scroll a long list (a 300-term guideline) with the arrow keys. */}
      <div
        tabIndex={0}
        role="group"
        aria-label={`${title} contents`}
        className="max-h-[38vh] overflow-y-auto overscroll-contain focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      >
        {children}
      </div>
    </section>
  );
}
