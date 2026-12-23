import { TaskStatus } from "@repo/api/todex";

export function formatClock(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  const paddedMinutes = String(minutes).padStart(2, "0");
  const paddedSeconds = String(remainder).padStart(2, "0");
  if (hours > 0) return `${hours}:${paddedMinutes}:${paddedSeconds}`;
  return `${paddedMinutes}:${paddedSeconds}`;
}

export function formatSessionClock(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return [hours, minutes, remainder]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

export function formatDuration(totalSeconds: number | null) {
  if (totalSeconds == null) return "—";
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h`;
  if (minutes > 0) return `${minutes}m`;
  return `${seconds}s`;
}

/** Time of one task: "5m 03s", from an hour on "1h 05m". */
export function formatSpent(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  if (minutes >= 60) {
    return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
  }
  return `${minutes}m ${String(seconds % 60).padStart(2, "0")}s`;
}

export function isCountingTime(task: {
  intervals: Array<{ endedAt: string | null }>;
}) {
  return task.intervals.some((interval) => interval.endedAt == null);
}

export function isFinishedTask(task: { status: string }) {
  return (
    task.status === TaskStatus.DONE || task.status === TaskStatus.CANCELLED
  );
}

export function openEstimateMinutes(
  tasks: Array<{ status: string; estimation: number }>,
) {
  return tasks
    .filter((task) => !isFinishedTask(task))
    .reduce((sum, task) => sum + task.estimation, 0);
}

/** The next unfinished task after `taskId`, starting over at the end. */
export function nextOpenTask<Task extends { id: string; status: string }>(
  tasks: Task[],
  taskId: string,
) {
  const index = tasks.findIndex((task) => task.id === taskId);
  return [
    ...tasks.slice(index + 1),
    ...tasks.slice(0, Math.max(0, index)),
  ].find((task) => !isFinishedTask(task));
}

export function focusSeconds(input: {
  mode: FocusMode;
  elapsedSeconds: number;
  goalMinutes: number;
}) {
  if (input.mode === "stopwatch") return input.elapsedSeconds;
  return Math.max(0, input.goalMinutes * 60 - input.elapsedSeconds);
}

export function sessionElapsedSeconds(
  tasks: Array<{ intervals: SessionInterval[] }>,
  now: Date,
) {
  // Tasks within the same session may have overlapping active intervals.
  // Count the union of wall-clock time, not the sum of task-time intervals.
  const spans = tasks
    .flatMap((task) => task.intervals)
    .map((interval) => ({
      start: Date.parse(interval.startedAt),
      end: Date.parse(interval.endedAt ?? now.toISOString()),
    }))
    .filter(
      (span) =>
        Number.isFinite(span.start) &&
        Number.isFinite(span.end) &&
        span.end > span.start,
    )
    .sort((left, right) => left.start - right.start);
  let total = 0;
  let start = -1;
  let end = -1;
  for (const span of spans) {
    if (start < 0) {
      start = span.start;
      end = span.end;
    } else if (span.start <= end) {
      end = Math.max(end, span.end);
    } else {
      total += Math.floor((end - start) / 1000);
      start = span.start;
      end = span.end;
    }
  }
  return total + (start < 0 ? 0 : Math.floor((end - start) / 1000));
}

export function sessionCompletion(tasks: Array<{ status: string }>) {
  const completed = tasks.filter(
    (task) => task.status === TaskStatus.DONE,
  ).length;
  const total = tasks.length;
  return {
    completed,
    total,
    ratio: total === 0 ? 0 : completed / total,
  };
}

export function sessionClockSeconds(input: {
  mode: FocusMode;
  elapsedSeconds: number;
  goalMinutes: number | null;
}) {
  if (input.mode === "stopwatch" || input.goalMinutes == null) {
    return input.elapsedSeconds;
  }
  return Math.max(0, input.goalMinutes * 60 - input.elapsedSeconds);
}

/** Counts down in timer mode and shows overtime with a plus. */
export function formatGoalClock(input: {
  mode: FocusMode;
  elapsedSeconds: number;
  goalMinutes: number | null;
}) {
  if (input.mode === "stopwatch" || input.goalMinutes == null) {
    return formatSessionClock(input.elapsedSeconds);
  }
  const left = input.goalMinutes * 60 - input.elapsedSeconds;
  return left < 0 ? `+${formatSessionClock(-left)}` : formatSessionClock(left);
}

export function sessionRingProgress(input: {
  mode: FocusMode;
  elapsedSeconds: number;
  goalMinutes: number | null;
}) {
  if (input.goalMinutes == null || input.goalMinutes <= 0) return 0;
  return Math.min(1, input.elapsedSeconds / (input.goalMinutes * 60));
}

const MAX_GOAL_MINUTES = 24 * 60;

export function extendGoalMinutes(input: {
  goalMinutes: number;
  elapsedSeconds: number;
  addMinutes: number;
}) {
  if (!Number.isFinite(input.addMinutes) || input.addMinutes <= 0) {
    return input.goalMinutes;
  }
  const elapsedMinutes = Math.ceil(Math.max(0, input.elapsedSeconds) / 60);
  const base = Math.max(Math.ceil(input.goalMinutes), elapsedMinutes);
  if (base >= MAX_GOAL_MINUTES) return base;
  return Math.min(MAX_GOAL_MINUTES, base + Math.floor(input.addMinutes));
}

export type FocusMode = "timer" | "stopwatch";

interface SessionInterval {
  startedAt: string;
  endedAt: string | null;
}
