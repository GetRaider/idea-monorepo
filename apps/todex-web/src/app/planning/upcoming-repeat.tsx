import Link from "next/link";
import { formatEstimation, type TaskCalendarPreview } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { RepeatIcon } from "@components/icons";
import { useTimeFormat } from "@lib/use-time-format";
import { tasksUrlHelper } from "@/helpers/tasks-url.helper";

import { formatSliceRange } from "../calendar/calendar-actual";
import { isMidnightSchedule } from "./task-helpers";

/** A repeat that is not a task yet, so it only leads to the open one. */
export function UpcomingRepeat({ repeat, layout }: UpcomingRepeatProps) {
  const timeFormat = useTimeFormat();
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
    "flex shrink-0 items-center gap-2.5 text-[13.5px] text-muted-foreground outline-none",
    layout === "card"
      ? "mb-1.5 min-h-10 rounded-[11px] border border-dashed border-[#2e2e33] px-3 py-2"
      : "min-h-11 border-[#222226] px-4",
    layout === "row" && "border-b",
    layout === "plan" && "border-t",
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
      href={tasksUrlHelper.routing.buildBoardUrl(
        openTask.spaceId,
        openTask.taskKey,
      )}
      className={className}
      title={`Becomes a task when ${openTask.taskKey} is done or its time comes`}
    >
      {content}
    </Link>
  );
}

interface UpcomingRepeatProps {
  repeat: TaskCalendarPreview;
  /** "plan" is a line of the Planning card on the Overview. */
  layout: "card" | "row" | "plan";
}
