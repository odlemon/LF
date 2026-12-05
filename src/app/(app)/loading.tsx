import { SkeletonPage } from "@/components/ui/Skeleton";

/** Route-level fallback for any workspace page whose chunk is still loading; pages with their own loading.tsx override it. */
export default function Loading() {
  return <SkeletonPage label="Loading page" />;
}
