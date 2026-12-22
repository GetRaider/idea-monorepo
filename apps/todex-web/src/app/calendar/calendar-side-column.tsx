"use client";

import { CalendarDayPanel } from "./calendar-day-panel";
import { CalendarEventView } from "./calendar-event-view";
import { CalendarMiniMonth } from "./calendar-mini-month";
import { useCalendar } from "./calendar-provider";
import { CalendarRescalePanel } from "./calendar-rescale-panel";
import { CalendarSchedulePanel } from "./calendar-schedule-panel";
import { CalendarSessionView } from "./calendar-session-view";
import { CalendarTaskView } from "./calendar-task-view";

/** Right of the grid: one detail panel, or the mini month above To schedule or Time. */
export function CalendarSideSlot() {
  const {
    state: {
      composer,
      selectedEvent,
      selectedTaskId,
      selectedSessionId,
      scheduleOpen,
      timeOpen,
      rescale,
    },
  } = useCalendar();
  if (rescale) return <CalendarRescalePanel />;
  if (composer || selectedEvent) return <CalendarEventView />;
  if (selectedTaskId) return <CalendarTaskView />;
  if (selectedSessionId) return <CalendarSessionView />;
  if (!scheduleOpen && !timeOpen) return null;
  return (
    <aside className="flex min-h-0 w-72 shrink-0 flex-col gap-1.5 max-[1180px]:w-[252px]">
      <CalendarMiniMonth />
      {scheduleOpen ? <CalendarSchedulePanel /> : <CalendarDayPanel />}
    </aside>
  );
}
