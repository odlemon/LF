"use client";

import { Suspense } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useFirmDashboard } from "@/modules/dashboard/useFirmDashboard";
import { DashboardSkeleton } from "@/modules/dashboard/DashboardSkeleton";
import { LoadError } from "@/components/ui/Skeleton";
import { WorkspaceDashboard } from "@/modules/dashboard/WorkspaceDashboard";
import { DashboardView } from "@/modules/dashboard/redesign/DashboardView";
import { canViewFirmDashboard } from "@/lib/utils/dashboardAccess";

function greetingForHour(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default function DashboardPage() {
  const { user } = useAuth();
  // The greeting uses the person's full name, not only the first.
  const firstName = [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "there";
  const greeting = greetingForHour(new Date().getHours());
  const today = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  const roles = user?.roles || [];
  const isPartner =
    roles.includes("PARTNER") &&
    !roles.includes("ADMIN") &&
    !roles.includes("SUPER_ADMIN");

  const firmMetrics = !!user && canViewFirmDashboard(user.roles, user.permissions);
  const { data, loading, error, reload } = useFirmDashboard(firmMetrics);

  if (user && !firmMetrics) {
    return <WorkspaceDashboard firstName={firstName} greeting={greeting} today={today} permissions={user.permissions} />;
  }

  if (loading || !user) {
    return <DashboardSkeleton />;
  }

  if (error || !data) {
    return <LoadError title="Firm overview unavailable" message={error} onRetry={() => void reload()} className="min-h-[60vh] max-w-[1400px]" />;
  }

  const { currency, restricted } = data;
  // Says what the figures are, and when. It used to read "Live overview - demo data" on a
  // screen that was exactly that.
  const asOf = !data.hasData
    ? "No priced matters yet"
    : restricted
      ? "Live · proposal activity"
      : `Live · ${currency} · year to date`;

  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardView data={data} greeting={greeting} firstName={firstName} today={today} asOf={asOf} isPartner={isPartner} />
    </Suspense>
  );
}
