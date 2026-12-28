import { describe, expect, it } from "vitest";

import { parseExecutionSession, sessionClock } from "./execution-session";

const running = {
  title: "Career Growth (CG-8)",
  details: "Timer · goal 1h",
  isRunning: true,
  isFinishing: false,
  clock: { elapsedSeconds: 10, measuredAt: 1_000_000, goalSeconds: 3600 },
  tasks: [
    { id: "task-1", label: "Apply", isCounting: true, isFinished: false },
  ],
};

describe("execution session", () => {
  it("counts a timer down and shows overtime with a plus", () => {
    expect(sessionClock(running, 1_000_000)).toBe("00:59:50");
    expect(sessionClock(running, 1_005_900)).toBe("00:59:45");
    expect(sessionClock(running, 1_000_000 + 3_595_000)).toBe("+00:00:05");
  });

  it("counts a stopwatch up and stands still while paused", () => {
    const stopwatch = {
      ...running,
      clock: { ...running.clock, goalSeconds: null },
    };
    expect(sessionClock(stopwatch, 1_005_000)).toBe("00:00:15");
    expect(sessionClock({ ...stopwatch, isRunning: false }, 1_005_000)).toBe(
      "00:00:10",
    );
  });

  it("keeps a valid session and drops what it cannot read", () => {
    expect(parseExecutionSession(running)).toEqual(running);
    expect(parseExecutionSession(null)).toBeNull();
    expect(parseExecutionSession({ ...running, clock: {} })).toBeNull();
    expect(
      parseExecutionSession({ ...running, tasks: [{ id: 1 }] })?.tasks,
    ).toEqual([]);
  });
});
