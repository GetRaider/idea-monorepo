import Link from "next/link";
import { formatEstimation, type TaskCalendarPreview } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { RepeatIcon } from "@components/icons";
import { useTimeFormat } from "@lib/use-time-format";

import { formatSliceRange } from "../calendar/calendar-actual";
import { isMidnightSchedule } from "./task-helpers";
import { useBoardUrl } from "./use-board-url";

/** A repeat that is not a task yet, so it only leads to the open one. */
export function UpcomingRepeat({ repeat }: UpcomingRepeatProps) {
  const timeFormat = useTimeFormat();
  const boardUrl = useBoardUrl();
  const { openTask } = repeat;
  const times = repeat.slots
    .filter((slot) => !isMidnightSchedule(slot.startAt))
    .map((slot) =>
      formatSliceRange(
        new Date(slot.startAt),
        new Date(slot.endAt),
        timeFormat,
      ),
    );
  const className = cn(
    "flex min-h-11 shrink-0 items-center gap-2.5 border-t border-[#222226] px-4 text-[13.5px] text-muted-foreground outline-none",
    openTask &&
      "hover:bg-white/[0.02] hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/30",
  );
  const content = (
    <>
      <RepeatIcon size={13} className="shrink-0" />
      <span className="min-w-0 truncate font-medium">{repeat.title}</span>
      <span className="ml-auto shrink-0 text-xs tabular-nums">
        {[...times, formatEstimation(repeat.estimation)].join(" · ")}
      </span>
    </>
  );

  if (!openTask) {
    return (
      <div className={className} title="Becomes a task when its time comes">
        {content}
      </div>
    );
  }
  return (
    <Link
      href={boardUrl(openTask.spaceId, openTask.taskKey)}
      className={className}
      title={`Becomes a task when ${openTask.taskKey} is done or its time comes`}
    >
      {content}
    </Link>
  );
}

interface UpcomingRepeatProps {
  repeat: TaskCalendarPreview;
}
