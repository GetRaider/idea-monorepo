"use client";

import { useMemo } from "react";

import {
  blocksForRange,
  dueTaskBlocks,
  unlinkedPreviews,
  unlinkedTasks,
  visibleBlocks,
} from "./calendar-blocks";
import { deviceTimeZone } from "./calendar-datetime";
import { useCalendar } from "./calendar-provider";

/** The loaded range as blocks, after the filters and the Planned / Actual mode. */
export function useCalendarBlocks() {
  const {
    state: {
      events,
      tasks,
      taskLinks,
      sessions,
      boards,
      locks,
      range,
      filters,
      mode,
      previews,
    },
  } = useCalendar();
  const timeZone = deviceTimeZone();
  return useMemo(() => {
    const from = new Date(range.from);
    const to = new Date(range.to);
    const planned = blocksForRange(
      events,
      unlinkedTasks(tasks, taskLinks),
      sessions,
      boards,
      from,
      to,
      new Date(),
      timeZone,
      unlinkedPreviews(previews, taskLinks),
      locks,
    );
    return visibleBlocks(
      [...planned, ...dueTaskBlocks(tasks, boards, from, to, planned)],
      filters,
      mode,
    );
  }, [
    events,
    tasks,
    taskLinks,
    sessions,
    boards,
    locks,
    range.from,
    range.to,
    filters,
    mode,
    timeZone,
    previews,
  ]);
}
