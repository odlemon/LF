import { Skeleton, SkeletonCard, SkeletonChart } from "@/components/ui/Skeleton";

const CARD = "rounded-[2rem] border border-border/70 bg-surface";

/**
 * The firm dashboard while its one request is in flight. It follows the loaded layout (sticky header,
 * the KPI rail or grid, the live book beside this week, then the trends) with the same container
 * breakpoints and heights, so the figures arriving move nothing.
 */
export function DashboardSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className="sticky-header-page relative min-h-full pb-12">
      <span className="sr-only">Loading dashboard data</span>
      <div className="@container mx-auto w-full max-w-[1600px]">
        <div className="flex h-[4.5rem] items-center justify-between gap-3 border-b border-border/60 px-5 sm:px-8">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-2.5 w-44" />
            <Skeleton className="h-6 w-60 max-w-full" />
          </div>
          <Skeleton className="h-11 w-24 rounded-full sm:h-9 sm:w-40" />
        </div>
        <div className="flex flex-col gap-5 px-5 pt-5 sm:gap-6 sm:px-8 sm:pt-6">
          <Skeleton className="h-5 w-96 max-w-full" />
          <div className="@container">
            <div className="-mx-5 flex gap-3 overflow-hidden px-5 sm:-mx-8 sm:px-8 @md:mx-0 @md:grid @md:grid-cols-2 @md:p-0 @2xl:grid-cols-3 @6xl:grid-cols-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} aria-hidden="true" className={`flex h-[11.5rem] shrink-0 basis-[72%] flex-col justify-between p-4 sm:basis-[44%] @md:basis-auto ${CARD}`}>
                  <Skeleton className="h-2.5 w-24" />
                  <Skeleton className="h-7 w-20" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-2.5 w-28" />
                </div>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2 @4xl:grid-cols-12 sm:gap-5">
            <SkeletonChart className="h-[56rem] @2xl:col-span-2 @4xl:col-span-8 @4xl:h-[59rem]" />
            <SkeletonCard lines={6} className="h-[50rem] @2xl:col-span-2 @4xl:col-span-4 @4xl:h-[59rem]" />
            <SkeletonChart className="h-[26.5rem] @2xl:col-span-2 @4xl:col-span-7" />
            <SkeletonChart className="h-[26.5rem] @2xl:col-span-1 @4xl:col-span-5" />
            <SkeletonCard lines={5} className="h-[26.25rem] @2xl:col-span-1 @4xl:col-span-12" />
          </div>
        </div>
      </div>
    </div>
  );
}
