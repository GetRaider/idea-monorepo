import { useRef, useState } from "react";
import type { CalendarOptions } from "@fullcalendar/core";

/**
 * The same functions on every render, each calling the latest handler. A new
 * function in any option makes FullCalendar draw the whole grid again.
 */
export function useStableHandlers(handlers: CalendarHandlers) {
  const latest = useRef(handlers);
  latest.current = handlers;
  const [stable] = useState<CalendarHandlers>(() => ({
    datesSet: (arg) => latest.current.datesSet(arg),
    select: (arg) => latest.current.select(arg),
    unselect: (arg) => latest.current.unselect(arg),
    eventClick: (arg) => latest.current.eventClick(arg),
    eventsSet: (events) => latest.current.eventsSet(events),
    eventDidMount: (arg) => latest.current.eventDidMount(arg),
    eventDrop: (arg) => latest.current.eventDrop(arg),
    eventResize: (arg) => latest.current.eventResize(arg),
    eventReceive: (arg) => latest.current.eventReceive(arg),
  }));
  return stable;
}

type CalendarHandlers = Required<
  Pick<
    CalendarOptions,
    | "datesSet"
    | "select"
    | "unselect"
    | "eventClick"
    | "eventsSet"
    | "eventDidMount"
    | "eventDrop"
    | "eventResize"
    | "eventReceive"
  >
>;
