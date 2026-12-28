/** The installed app and the web app are updated apart, so nothing is taken for granted. */
export function parseExecutionSession(value: unknown): ExecutionSession | null {
  if (!isRecord(value) || !isRecord(value.clock)) return null;
  const { title, details, isRunning, isFinishing, tasks } = value;
  const { elapsedSeconds, measuredAt, goalSeconds } = value.clock;
  if (typeof title !== "string" || typeof details !== "string") return null;
  if (!Number.isFinite(elapsedSeconds) || !Number.isFinite(measuredAt))
    return null;
  if (goalSeconds !== null && !Number.isFinite(goalSeconds)) return null;
  return {
    title,
    details,
    isRunning: isRunning === true,
    isFinishing: isFinishing === true,
    clock: {
      elapsedSeconds: elapsedSeconds as number,
      measuredAt: measuredAt as number,
      goalSeconds: goalSeconds as number | null,
    },
    tasks: Array.isArray(tasks) ? tasks.flatMap(parseTask) : [],
  };
}

/** Counts down to the goal, then shows overtime with a plus, like the web session pill. */
export function sessionClock(
  { clock, isRunning }: ExecutionSession,
  now: number,
): string {
  const sinceMeasured = isRunning
    ? Math.max(0, Math.floor((now - clock.measuredAt) / 1000))
    : 0;
  const elapsed = clock.elapsedSeconds + sinceMeasured;
  if (clock.goalSeconds === null) return formatClock(elapsed);
  const left = clock.goalSeconds - elapsed;
  return left < 0 ? `+${formatClock(-left)}` : formatClock(left);
}

function formatClock(totalSeconds: number): string {
  return [
    Math.floor(totalSeconds / 3600),
    Math.floor((totalSeconds % 3600) / 60),
    Math.floor(totalSeconds % 60),
  ]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

function parseTask(value: unknown): ExecutionSessionTask[] {
  if (!isRecord(value)) return [];
  const { id, label, isCounting, isFinished } = value;
  if (typeof id !== "string" || typeof label !== "string") return [];
  return [
    {
      id,
      label,
      isCounting: isCounting === true,
      isFinished: isFinished === true,
    },
  ];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export type ExecutionSession = {
  title: string;
  details: string;
  isRunning: boolean;
  isFinishing: boolean;
  clock: {
    elapsedSeconds: number;
    /** When `elapsedSeconds` was read, in epoch milliseconds. */
    measuredAt: number;
    /** Null counts up. */
    goalSeconds: number | null;
  };
  tasks: ExecutionSessionTask[];
};

type ExecutionSessionTask = {
  id: string;
  label: string;
  isCounting: boolean;
  isFinished: boolean;
};
