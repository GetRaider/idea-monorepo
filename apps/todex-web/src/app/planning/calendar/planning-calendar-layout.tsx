"use client";

import { Suspense, useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

import { useCalendarEnabled } from "../../settings/use-calendar-enabled";
import { CalendarDayPanel } from "../../calendar/calendar-day-panel";
import { CalendarEventView } from "../../calendar/calendar-event-view";
import { CalendarRescalePanel } from "../../calendar/calendar-rescale-panel";
import { CalendarSchedulePanel } from "../../calendar/calendar-schedule-panel";
import { CalendarSessionView } from "../../calendar/calendar-session-view";
import { CalendarTaskView } from "../../calendar/calendar-task-view";
import {
  CalendarProvider,
  useCalendar,
} from "../../calendar/calendar-provider";

export function PlanningCalendarLayout({
  children,
}: PlanningCalendarLayoutProps) {
  return (
    <Suspense>
      <CalendarModuleGuard>
        <CalendarProvider>
          <div className="flex min-h-0 min-w-0 flex-1">
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              {children}
            </div>
            <CalendarSideSlot />
          </div>
        </CalendarProvider>
      </CalendarModuleGuard>
    </Suspense>
  );
}

function CalendarSideSlot() {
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
  if (scheduleOpen) return <CalendarSchedulePanel />;
  if (timeOpen) return <CalendarDayPanel />;
  return null;
}

function CalendarModuleGuard({ children }: CalendarModuleGuardProps) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const { enabled, isPending } = useCalendarEnabled();
  const blocked = pathname === "/planning/calendar" && (isPending || !enabled);

  useEffect(() => {
    if (pathname !== "/planning/calendar" || isPending || enabled) return;
    router.replace("/overview");
  }, [enabled, isPending, pathname, router]);

  if (blocked) return null;
  return children;
}

interface PlanningCalendarLayoutProps {
  children: ReactNode;
}

interface CalendarModuleGuardProps {
  children: ReactNode;
}
