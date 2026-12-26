import { sumIntervalSeconds, TaskStatus } from "@repo/api/todex";
import type { ExecutionCurrent, ExecutionSession, Task } from "@repo/api/todex";

import { scheduleSlotsFrom } from "../planning/task-helpers";
import { isFinishedTask, type FocusMode } from "./execution-time";

export function sessionSummary({
  tasks,
  elapsedSeconds,
  goalMinutes,
  finishedAt,
}: FinishedSession) {
  return {
    done: tasks.filter((task) => task.status === TaskStatus.DONE).length,
    total: tasks.length,
    goalPercent: goalMinutes
      ? Math.round((elapsedSeconds / (goalMinutes * 60)) * 100)
      : null,
    rows: tasks.map((task) => ({
      id: task.id,
      summary: task.summary,
      isFinished: isFinishedTask(task),
      seconds: sumIntervalSeconds(task.intervals, finishedAt),
    })),
    unfinished: tasks.filter((task) => !isFinishedTask(task)),
  };
}

/**
 * Schedule of an unfinished task after the session: tomorrow, or none for the
 * backlog. Tomorrow keeps what is already planned for a later day.
 */
export function slotsAfterSession(
  task: Pick<Task, "scheduleSlots" | "estimation">,
  target: "tomorrow" | "backlog",
  tomorrowStart: Date,
) {
  const later = new Date(tomorrowStart);
  later.setDate(later.getDate() + 1);
  const kept = task.scheduleSlots
    .filter(
      (slot) =>
        slot.retiredAt != null ||
        (target === "tomorrow" && Date.parse(slot.startAt) >= later.getTime()),
    )
    .map(({ id, startAt, endAt, retiredAt }) => ({
      id,
      startAt,
      endAt,
      retiredAt,
    }));
  return target === "backlog"
    ? kept
    : [
        ...scheduleSlotsFrom(tomorrowStart.toISOString(), task.estimation),
        ...kept,
      ];
}

/** The session as it was when it was finished; the live one is gone by then. */
export interface FinishedSession {
  session: ExecutionSession;
  tasks: ExecutionCurrent[];
  mode: FocusMode;
  goalMinutes: number | null;
  elapsedSeconds: number;
  finishedAt: Date;
}
