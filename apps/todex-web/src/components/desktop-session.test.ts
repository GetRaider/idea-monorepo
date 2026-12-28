import { TaskStatus } from "@repo/api/todex";
import { describe, expect, it } from "vitest";

import { desktopSession } from "./desktop-session";

const now = new Date("2026-12-28T10:00:10.000Z");
const input: Parameters<typeof desktopSession>[0] = {
  title: "Career Growth (CG-8)",
  tasks: [
    {
      id: "task-1",
      summary: "Apply to a new jobs",
      taskKey: "CG-8",
      status: TaskStatus.IN_PROGRESS,
      estimation: 60,
      intervals: [{ startedAt: "2026-12-28T10:00:00.000Z", endedAt: null }],
    },
  ],
  mode: "timer",
  goalMinutes: 60,
  isRunning: true,
  isFinishing: false,
  now,
};

describe("desktopSession", () => {
  it("gives a timer its goal and the time so far", () => {
    expect(desktopSession(input)).toMatchObject({
      details: "Timer · goal 1h · total estimate 1h",
      clock: {
        elapsedSeconds: 10,
        measuredAt: now.getTime(),
        goalSeconds: 3600,
      },
      tasks: [
        {
          label: "Apply to a new jobs · CG-8",
          isCounting: true,
          isFinished: false,
        },
      ],
    });
  });

  it("lets a stopwatch count up", () => {
    expect(
      desktopSession({ ...input, mode: "stopwatch" }).clock.goalSeconds,
    ).toBeNull();
  });
});
