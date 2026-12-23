import { describe, expect, it } from "vitest";

import { dayKey, monthDays, spaceDotsByDay } from "./calendar-month";

function block(spaceId: string | null, start: Date, end: Date) {
  return { spaceId, color: `color-${spaceId}`, start, end };
}

describe("monthDays", () => {
  it("starts on the Monday on or before the first", () => {
    const days = monthDays(new Date(2026, 10, 15), "monday");
    expect(days).toHaveLength(42);
    expect(dayKey(days[0]!)).toBe(dayKey(new Date(2026, 9, 26)));
    expect(dayKey(monthDays(new Date(2026, 5, 1), "monday")[0]!)).toBe(
      dayKey(new Date(2026, 5, 1)),
    );
    expect(dayKey(monthDays(new Date(2026, 10, 15), "sunday")[0]!)).toBe(
      dayKey(new Date(2026, 10, 1)),
    );
  });
});

describe("spaceDotsByDay", () => {
  const from = new Date(2026, 11, 22);
  const to = new Date(2026, 11, 24);

  it("shows each space once, at most three, in start order", () => {
    const at = (hour: number) => new Date(2026, 11, 22, hour);
    const dots = spaceDotsByDay(
      [
        block("d", at(15), at(16)),
        block("a", at(9), at(10)),
        block("b", at(11), at(12)),
        block("a", at(12), at(13)),
        block("c", at(13), at(14)),
      ],
      from,
      to,
    );
    expect(dots.get(dayKey(from))).toEqual(["color-a", "color-b", "color-c"]);
    expect(dots.has(dayKey(new Date(2026, 11, 23)))).toBe(false);
  });

  it("marks every day a block covers inside the range only", () => {
    const dots = spaceDotsByDay(
      [block(null, new Date(2026, 11, 21), new Date(2026, 11, 26))],
      from,
      to,
    );
    expect([...dots.keys()]).toEqual([
      dayKey(from),
      dayKey(new Date(2026, 11, 23)),
    ]);
  });
});
