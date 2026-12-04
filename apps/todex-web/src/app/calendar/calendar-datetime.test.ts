import { describe, expect, it } from "vitest";

import { formatDurationLabel } from "./calendar-datetime";

describe("formatDurationLabel", () => {
  it("shows minutes, hours, or both", () => {
    expect(formatDurationLabel(45)).toBe("45m");
    expect(formatDurationLabel(60)).toBe("1h");
    expect(formatDurationLabel(270)).toBe("4h 30m");
  });
});
