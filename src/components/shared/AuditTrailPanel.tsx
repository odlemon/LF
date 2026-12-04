"use client";

import React from "react";
import Link from "next/link";
import { usePermission } from "@/hooks/usePermission";
import { useEntityAuditTrail } from "@/modules/audit-trail/hooks/useAuditTrail";
import { ACTION_SENTENCE_MAP, ACTION_COLOR_MAP } from "@/modules/audit-trail/types";
import { HiOutlineClock, HiChevronRight } from "react-icons/hi";
import { formatDate as sharedFormatDate } from "@/lib/utils/format";

interface AuditTrailPanelProps {
  entityUid: string;
  title?: string; // default: "Activity History"
  maxRows?: number; // default: 10
}

/** "RatebookClientAccess" reads as "ratebook client access"; code names never reach the screen as one word. */
function readableResourceName(name: string | null | undefined): string {
  const text = (name ?? "").replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim();
  if (text.toLowerCase() === "ratebook client access") return "client rate-access setting";
  return text.replace(/\bai\b/gi, "AI");
}

/** The AI policy gate records each model call it decides on; say what happened, not "approved this gate". */
function aiPolicyGateSentence(name: string | null | undefined, action: string): string | null {
  if (!name || name.replace(/\s+/g, "").toLowerCase() !== "aipolicygate") return null;
  if (action === "APPROVE") return "made an AI request that this client's policy allowed";
  if (action === "REJECT") return "made an AI request that this client's policy refused";
  return null;
}

export function AuditTrailPanel({
  entityUid,
  title = "Activity History",
  maxRows = 10,
}: AuditTrailPanelProps) {
  // 1. Gated: if user lacks AUDIT_READ permission, return null silently
  const hasAccess = usePermission("AUDIT_READ");
  
  // 2. Fetch the entity trail
  const { events, isLoading } = useEntityAuditTrail(entityUid, maxRows + 1, hasAccess);

  if (!hasAccess || !entityUid) return null;

  // Formatting helper for premium relative timestamps
  const getRelativeTime = (dateStr: string) => {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHrs = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHrs / 24);

    if (diffMs < 0) return "Just now"; // Catch local timezone offsets
    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHrs < 24) return `${diffHrs}h ago`;
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 30) return `${diffDays} days ago`;
    
    return sharedFormatDate(d);
  };

  // Determine if we exceed maxRows
  const hasMore = events.length > maxRows;
  const displayedEvents = events.slice(0, maxRows);

  return (
    <div className="flex flex-col gap-4 animate-fade-in w-full">
      <div className="flex items-center justify-between gap-3 border-b border-border pb-2.5">
        <h3 className="text-sm font-bold text-ink flex items-center gap-1.5">
          <HiOutlineClock className="w-4 h-4 text-ink/60" />
          {title}
        </h3>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-3 pl-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-3.5 w-4/5 animate-pulse rounded-full bg-field/60" />
          ))}
        </div>
      ) : events.length === 0 ? (
        // Small muted message if no events exist
        <p className="text-xs text-ink/60 italic leading-relaxed py-2">
          No activity recorded yet.
        </p>
      ) : (
        <div className="flex flex-col gap-0.5 pl-2">
          <div className="relative border-l border-border/80 ml-2.5 pl-6 pb-2 flex flex-col gap-5.5">
            {displayedEvents.map((event) => {
              const gateSentence = aiPolicyGateSentence(event.resourceName, event.actionType);
              const readableResource = readableResourceName(event.resourceName);
              const sentenceTemplate = ACTION_SENTENCE_MAP[event.actionType];
              const sentence = gateSentence
                ?? (sentenceTemplate
                  ? sentenceTemplate(readableResource)
                  : `interacted with this ${readableResource || "item"}`);
              
              const circleBgColor = ACTION_COLOR_MAP[event.actionType] || "bg-ink/35";

              return (
                <div key={event.uid} className="relative text-xs leading-normal">
                  {/* Timeline Circle Bullet */}
                  <span className={`absolute -left-[30px] top-1 w-2.5 h-2.5 rounded-full ring-4 ring-surface ${circleBgColor}`} />
                  
                  <div className="text-ink/65">
                    <strong className="font-bold text-ink pr-1 hover:text-primary transition-colors">
                      {event.actorName}
                    </strong>
                    {sentence}
                  </div>
                  <span className="text-[10px] text-ink/60 mt-1 block">
                    {getRelativeTime(event.createdAt)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Deep link if more records exist */}
          {hasMore && (
            <Link
              href={`/audit-trail?entityUid=${encodeURIComponent(entityUid)}`}
              className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-primary hover:text-primary-hover hover:underline self-start transition-all py-1.5"
            >
              <span>View all activity history</span>
              <HiChevronRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
