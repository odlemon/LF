import { Skeleton, SkeletonChart, SkeletonKpiTile } from "@/components/ui/Skeleton";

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
        <div aria-hidden="true" className="overflow-hidden rounded-[2rem] border border-border/70 bg-surface lg:col-span-8">
          <div className="border-b border-border/60 px-5 py-4 sm:px-6">
            <Skeleton className="h-2.5 w-20" />
            <Skeleton className="mt-2.5 h-4 w-56 max-w-full" />
          </div>
          <div className="border-b border-border/50 px-5 py-4 sm:px-6">
            <Skeleton className="h-2.5 w-full rounded-full" />
            <div className="mt-3 flex gap-2">
              {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-9 w-20 rounded-full" />)}
            </div>
          </div>
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex min-h-14 items-center gap-4 border-b border-border/40 px-5 py-3.5 last:border-b-0 sm:px-6">
              <div className="min-w-0 flex-1 space-y-2"><Skeleton className="h-3.5 w-3/5" /><Skeleton className="h-2.5 w-2/5" /></div>
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-3.5 w-14" />
            </div>
          ))}
        </div>
        <div aria-hidden="true" className="rounded-[2rem] border border-border/70 bg-surface p-5 sm:p-6 lg:col-span-4">
          <Skeleton className="h-2.5 w-20" />
          <Skeleton className="mt-2.5 h-4 w-40" />
          <Skeleton className="mt-5 h-28 w-full rounded-2xl" />
          <div className="mt-3 grid grid-cols-2 gap-3">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[5.5rem] rounded-2xl" />)}
            <Skeleton className="col-span-2 h-[5.5rem] rounded-2xl" />
          </div>
          <Skeleton className="mt-3 h-[4.5rem] w-full rounded-2xl" />
          <Skeleton className="mt-3 h-[4.5rem] w-full rounded-2xl" />
          <Skeleton className="mt-5 h-3 w-40" />
        </div>
      </div>
    </div>
  );
}
