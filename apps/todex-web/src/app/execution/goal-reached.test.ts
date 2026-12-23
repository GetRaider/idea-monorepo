import { describe, expect, it } from "vitest";

import { goalToAnnounce } from "./goal-reached";

const reached = {
  sessionId: "session",
  goalMinutes: 30,
  elapsedSeconds: 30 * 60,
  announcedKey: null,
};

describe("goal reached", () => {
  it("announces a goal once", () => {
    expect(goalToAnnounce({ ...reached, elapsedSeconds: 1799 })).toBeNull();
    const key = goalToAnnounce(reached);
    expect(key).not.toBeNull();
    expect(goalToAnnounce({ ...reached, announcedKey: key })).toBeNull();
    expect(goalToAnnounce({ ...reached, sessionId: null })).toBeNull();
    expect(goalToAnnounce({ ...reached, goalMinutes: null })).toBeNull();
  });

  it("announces again after extending", () => {
    const announcedKey = goalToAnnounce(reached);
    const extended = { ...reached, goalMinutes: 45, announcedKey };
    expect(goalToAnnounce(extended)).toBeNull();
    expect(
      goalToAnnounce({ ...extended, elapsedSeconds: 45 * 60 }),
    ).not.toBeNull();
  });
});
