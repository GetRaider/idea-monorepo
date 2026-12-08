"use client";

import { cn } from "../../lib/cn";
import type { UiProps } from "../../lib/ui-props";

export function Skeleton({ className, ref, ...props }: UiProps<"div">) {
  return (
    <div
      ref={ref}
      className={cn(
        "animate-pulse rounded bg-white/[0.06] motion-reduce:animate-none",
        className,
      )}
      {...props}
    />
  );
}
