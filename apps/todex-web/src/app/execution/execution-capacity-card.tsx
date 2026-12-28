"use client";

import type { CSSProperties } from "react";
import { formatEstimation } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { ClockIcon, WarningIcon } from "@components/icons";

import { useDayCapacity } from "./use-day-capacity";

export function ExecutionCapacityCard() {
  const {
    ready,
    totalMinutes,
    trackedMinutes,
    queuedMinutes,
    left,
    free,
    over,
    percent,
  } = useDayCapacity();
  if (!ready) return null;
  const overflows = over > 0;

  return (
    <section
      aria-label="Today's capacity"
      className={cn(
        "flex w-[360px] max-w-full flex-col justify-center gap-2 rounded-xl border border-white/[0.09] bg-white/[0.03] px-3.5 py-2",
        overflows &&
          "border-[#7d3a3a] bg-[radial-gradient(120%_120%_at_100%_0%,rgba(229,83,75,0.16),transparent_60%)]",
      )}
    >
      <div
        className={cn(
          "flex h-4 items-center gap-2 text-xs text-muted-foreground",
          overflows && "text-[#f0a0a0]",
        )}
      >
        {overflows ? <WarningIcon size={13} /> : <ClockIcon size={13} />}
        Today&apos;s capacity
        {totalMinutes != null ? (
          <span
            className={cn(
              "ml-auto text-[13px] tabular-nums",
              !overflows && "text-foreground",
            )}
          >
            <b className="font-semibold">
              {label(trackedMinutes + queuedMinutes)}
            </b>{" "}
            of {label(totalMinutes)}
            {percent != null ? (
              <>
                {" "}
                · <b className="font-semibold">{percent}%</b>
              </>
            ) : null}
          </span>
        ) : null}
      </div>
      <div className="flex h-1.5 gap-0.5" aria-hidden>
        <CapacityBar
          minutes={totalMinutes != null ? trackedMinutes : 0}
          className="bg-[#8fe0a8]"
        />
        <CapacityBar
          minutes={overflows ? left : queuedMinutes}
          className="bg-[#d8d8dc]"
        />
        <CapacityBar
          minutes={overflows ? over : totalMinutes != null ? free : 0}
          className={overflows ? "bg-[#e5534b]" : "bg-[#26262b]"}
        />
      </div>
      <p className="flex h-4 items-center gap-3.5 text-[11.5px] tabular-nums text-muted-foreground">
        <span>
          <Figure>{label(queuedMinutes)}</Figure> queued
        </span>
        <span>
          <Figure>{label(trackedMinutes)}</Figure> tracked
        </span>
        {totalMinutes != null ? (
          <span className={cn("ml-auto", overflows && "text-[#f0a0a0]")}>
            {overflows ? `Overflow by ${label(over)}` : `${label(free)} free`}
          </span>
        ) : null}
      </p>
    </section>
  );
}

function CapacityBar({
  minutes,
  className,
}: {
  minutes: number;
  className: string;
}) {
  if (minutes <= 0) return null;
  return (
    <span
      className={cn("rounded-sm [flex:var(--capacity-share)]", className)}
      style={{ "--capacity-share": minutes } as CSSProperties}
    />
  );
}

function Figure({ children }: { children: string }) {
  return <span className="font-semibold text-foreground">{children}</span>;
}

function label(minutes: number) {
  return formatEstimation(minutes) || "0m";
}
