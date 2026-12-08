"use client";

import { useEffect, useState } from "react";

import { cn } from "../../lib/cn";
import type { UiProps } from "../../lib/ui-props";

export function SpinnerRing({ className, ref, ...props }: UiProps<"div">) {
  return (
    <div
      ref={ref}
      className={cn(
        "h-10 w-10 shrink-0 animate-spin rounded-full border-4 border-white/[0.12] border-t-zinc-200",
        className,
      )}
      {...props}
    />
  );
}

export function Spinner({ className, ref, delay = 0, ...props }: SpinnerProps) {
  const visible = useDelayedVisible(delay);
  if (!visible) return null;

  return (
    <div
      ref={ref}
      className={cn("flex items-center justify-center p-10", className)}
      {...props}
    >
      <SpinnerRing />
    </div>
  );
}

function useDelayedVisible(delay: number) {
  const [visible, setVisible] = useState(delay <= 0);

  useEffect(() => {
    if (delay <= 0) return;
    const handle = window.setTimeout(() => setVisible(true), delay);
    return () => window.clearTimeout(handle);
  }, [delay]);

  return visible;
}

interface SpinnerProps extends UiProps<"div"> {
  delay?: number;
}
