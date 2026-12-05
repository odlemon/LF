import { Skeleton, SkeletonCard, SkeletonChart, SkeletonKpiTile, SkeletonTable } from "@/components/ui/Skeleton";

/**
 * The firm dashboard while its one request is in flight. It mirrors the loaded layout section by
 * section (header, six KPI tiles, two chart rows, live matters plus the snapshot card with the
 * first-pass tile) at the same grid and heights, so the figures arriving move nothing.
 */
export function DashboardSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className="relative mx-auto flex w-full max-w-[1400px] flex-col gap-6 px-5 pt-6 pb-12 sm:gap-7 sm:px-8 sm:pt-8"
    >
      <span className="sr-only">Loading dashboard data</span>
      <div className="flex flex-col gap-2.5">
        <Skeleton className="h-2.5 w-52" />
        <Skeleton className="h-8 w-72 max-w-full" />
        <Skeleton className="h-3.5 w-96 max-w-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => <SkeletonKpiTile key={i} />)}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-12">
        <SkeletonChart className="h-72 xl:col-span-7" />
        <SkeletonChart className="h-72 xl:col-span-5" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-12">
        <SkeletonChart className="h-64 xl:col-span-5" />
        <SkeletonChart className="h-64 xl:col-span-7" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12">
        <SkeletonTable label="Loading live matters" rows={5} className="lg:col-span-8" />
        <div className="flex flex-col gap-4 lg:col-span-4">
          <SkeletonCard lines={4} className="h-56" />
          {/* The client first-pass tile and its "Same client, same day" strip. */}
          <div aria-hidden="true" className="rounded-[2rem] border border-border/70 bg-surface p-5">
            <Skeleton className="h-3 w-36" />
            <Skeleton className="mt-3 h-10 w-full rounded-xl" />
            <Skeleton className="mt-5 h-2.5 w-40" />
            <div className="mt-3 space-y-2.5">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-4/5" />
              <Skeleton className="h-3 w-3/5" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
