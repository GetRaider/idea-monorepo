import type { CSSProperties } from "react";
import { Skeleton, cn } from "@repo/ui";

/** A card with loading rows, shaped like the lists of the app. */
export function ListSkeleton({ rows = 6, className }: ListSkeletonProps) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-[#1c1c1f] bg-[#0d0d0f] px-[18px] py-1.5",
        className,
      )}
      aria-busy="true"
      aria-label="Loading"
    >
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="flex h-11 items-center gap-3.5 border-b border-[#18181b] last:border-b-0"
        >
          <Skeleton className="size-3.5 shrink-0 rounded-full" />
          <Skeleton
            className="h-2.5 w-[var(--line-width)]"
            style={
              {
                "--line-width": `${LINE_WIDTHS[index % LINE_WIDTHS.length]}%`,
              } as CSSProperties
            }
          />
          <Skeleton className="ml-auto h-2.5 w-14 shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function SectionLoading() {
  return (
    <section
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-[22px] overflow-auto px-4 pt-5 xl:px-8"
      aria-busy="true"
      aria-label="Loading"
    >
      <Skeleton className="h-[26px] w-44" />
      <ListSkeleton rows={8} />
    </section>
  );
}

const LINE_WIDTHS = [36, 52, 68, 46, 62, 40];

interface ListSkeletonProps {
  rows?: number;
  className?: string;
}
