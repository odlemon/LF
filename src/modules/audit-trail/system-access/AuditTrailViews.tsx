"use client";

import React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { HiClipboardList } from "react-icons/hi";
import { Tabs } from "@/components/ui/Tabs";
import { SystemAccessView } from "./SystemAccessView";

type View = "activity" | "system-access";

const TABS = [
  { id: "activity" as const, label: "Activity" },
  { id: "system-access" as const, label: "System access" },
];

/**
 * The audit trail's two categories: record activity (the existing trail) and System access
 * (sign-ins, sessions and page views). The choice lives in the URL (?view=system-access) so
 * notifications and bookmarks can open either one.
 */
export function AuditTrailViews({ activity }: { activity: React.ReactNode }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const view: View = searchParams.get("view") === "system-access" ? "system-access" : "activity";

  const select = (next: View) => {
    router.replace(next === "system-access" ? `${pathname}?view=system-access` : pathname);
  };

  if (view === "activity") {
    return (
      <div className="flex flex-col">
        <div className="px-5 pt-8 sm:px-8 max-w-[1400px] w-full mx-auto">
          <Tabs tabs={TABS} activeId={view} onChange={select} />
        </div>
        {activity}
      </div>
    );
  }

  return (
    <div className="px-5 py-8 sm:px-8 max-w-[1400px] w-full mx-auto flex flex-col gap-6 animate-fade-in">
      <Tabs tabs={TABS} activeId={view} onChange={select} />
      <div>
        <h1 className="text-2xl font-bold text-ink tracking-tight flex items-center gap-2">
          <HiClipboardList className="w-7 h-7 text-primary shrink-0" />
          System access
        </h1>
      </div>
      <SystemAccessView />
    </div>
  );
}
