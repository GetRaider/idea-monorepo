import { describe, expect, it } from "vitest";
import { TaskPriority, TaskStatus } from "@repo/api/todex";
import type { ExecutionCurrent } from "@repo/api/todex";

import {
  sessionSummary,
  slotsAfterSession,
  type FinishedSession,
} from "./session-summary";

const finishedAt = new Date("2026-12-22T10:30:00.000Z");

function sessionTask(
  id: string,
  status: ExecutionCurrent["status"],
): ExecutionCurrent {
  return {
    id,
    taskKey: id,
    summary: id,
    status,
    priority: TaskPriority.MEDIUM,
    estimation: 30,
    intervals: [{ startedAt: "2026-12-22T10:00:00.000Z", endedAt: null }],
  } as unknown as ExecutionCurrent;
}

const finished: FinishedSession = {
  session: {} as FinishedSession["session"],
  tasks: [
    sessionTask("done", TaskStatus.DONE),
    sessionTask("cancelled", TaskStatus.CANCELLED),
    sessionTask("open", TaskStatus.TODO),
  ],
  mode: "timer",
  goalMinutes: 20,
  elapsedSeconds: 30 * 60,
  finishedAt,
};

describe("session summary", () => {
  it("counts time, done and share of goal", () => {
    const summary = sessionSummary(finished);
    expect(summary).toMatchObject({ done: 1, total: 3, goalPercent: 150 });
    expect(summary.rows[2]).toMatchObject({ isFinished: false, seconds: 1800 });
    expect(
      sessionSummary({ ...finished, goalMinutes: null }).goalPercent,
    ).toBeNull();
  });

  it("lists only unfinished tasks", () => {
    expect(sessionSummary(finished).unfinished.map((task) => task.id)).toEqual([
      "open",
    ]);
  });

  it("moves to tomorrow and keeps later days, the backlog keeps none", () => {
    const slot = (
      id: string,
      day: string,
      retiredAt: string | null = null,
    ) => ({
      id,
      startAt: new Date(`${day}T09:00:00`).toISOString(),
      endAt: new Date(`${day}T10:00:00`).toISOString(),
      retiredAt,
    });
    const task = {
      estimation: 30,
      scheduleSlots: [
        slot("retired", "2026-12-20", "2026-12-20T12:00:00.000Z"),
        slot("today", "2026-12-22"),
        slot("tomorrow", "2026-12-23"),
        slot("later", "2026-12-25"),
      ],
    };
    const tomorrowStart = new Date("2026-12-23T00:00:00");
    const tomorrow = slotsAfterSession(task, "tomorrow", tomorrowStart);
    expect(tomorrow[0]).toEqual({
      startAt: tomorrowStart.toISOString(),
      endAt: new Date("2026-12-23T00:30:00").toISOString(),
    });
    expect(
      tomorrow.slice(1).map((item) => ("id" in item ? item.id : null)),
    ).toEqual(["retired", "later"]);
    expect(
      slotsAfterSession(task, "backlog", tomorrowStart).map((item) =>
        "id" in item ? item.id : null,
      ),
    ).toEqual(["retired"]);
  });
});
