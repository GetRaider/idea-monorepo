import { Skeleton } from "@repo/ui";

export function ListSkeleton({ rows = 6, className }: ListSkeletonProps) {
  return (
    <div className={className} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3 px-2 py-2">
          <Skeleton className="h-3 w-12 shrink-0" />
          <Skeleton className="h-3 min-w-0 flex-1" />
          <Skeleton className="h-3 w-20 shrink-0" />
        </div>
      ))}
    </div>
  );
}

interface ListSkeletonProps {
  rows?: number;
  className?: string;
}
