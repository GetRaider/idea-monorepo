import { formatEstimation, type ExecutionCurrent } from "@repo/api/todex";

import {
  isCountingTime,
  isFinishedTask,
  sessionElapsedSeconds,
  type FocusMode,
} from "@/app/execution/execution-time";

/** What the menu bar of the desktop app shows of a session. */
export function desktopSession({
  title,
  tasks,
  mode,
  goalMinutes,
  isRunning,
  isFinishing,
  now,
}: DesktopSessionInput): DesktopSession {
  const totalMinutes = tasks.reduce((sum, task) => sum + task.estimation, 0);
  const goal = formatEstimation(goalMinutes) || "0m";
  const total = formatEstimation(totalMinutes) || "0m";
  return {
    title,
    details: `${mode === "timer" ? "Timer" : "Stopwatch"} · goal ${goal} · total estimate ${total}`,
    isRunning,
    isFinishing,
    clock: {
      elapsedSeconds: sessionElapsedSeconds(tasks, now),
      measuredAt: now.getTime(),
      goalSeconds:
        mode === "timer" && goalMinutes != null ? goalMinutes * 60 : null,
    },
    tasks: tasks.map((task) => ({
      id: task.id,
      label: `${task.summary} · ${task.taskKey}`,
      isCounting: isCountingTime(task),
      isFinished: isFinishedTask(task),
    })),
  };
}

/** Set by the preload of todex-desktop; main reads the session in execution-session.ts. */
export interface DesktopApp {
  publishSession: (session: DesktopSession | null) => void;
  onCommand: (listener: (command: DesktopCommand) => void) => () => void;
}

export type DesktopCommand =
  | { type: "pause" | "resume" | "finish" }
  | { type: "setCounting"; taskId: string; counting: boolean }
  | { type: "open"; path: string };

interface DesktopSession {
  title: string;
  details: string;
  isRunning: boolean;
  isFinishing: boolean;
  clock: {
    elapsedSeconds: number;
    measuredAt: number;
    /** Null counts up. */
    goalSeconds: number | null;
  };
  tasks: Array<{
    id: string;
    label: string;
    isCounting: boolean;
    isFinished: boolean;
  }>;
}

interface DesktopSessionInput {
  title: string;
  tasks: Array<
    Pick<
      ExecutionCurrent,
      "id" | "summary" | "taskKey" | "status" | "estimation" | "intervals"
    >
  >;
  mode: FocusMode;
  goalMinutes: number | null;
  isRunning: boolean;
  isFinishing: boolean;
  now: Date;
}
