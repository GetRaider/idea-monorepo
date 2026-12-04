import { describe, expect, it } from "vitest";

import { pasteTargets } from "./calendar-clipboard";

const at = (h: number, m = 0) => new Date(2030, 0, 3, h, m);

describe("pasteTargets", () => {
  it("puts the earliest block at the anchor and keeps the others' offsets", () => {
    const blocks = [
      { key: "b", start: at(11), end: at(12) },
      { key: "a", start: at(9), end: at(9, 30) },
    ];
    const targets = pasteTargets(blocks, new Date(2030, 0, 5, 14));
    expect(targets.map((t) => [t.block.key, t.start.getHours(), t.end.getHours(), t.end.getMinutes()])).toEqual([
      ["b", 16, 17, 0],
      ["a", 14, 14, 30],
    ]);
    expect(targets[0]!.start.getDate()).toBe(5);
  });

  it("returns nothing for an empty clipboard", () => {
    expect(pasteTargets([], at(9))).toEqual([]);
  });
});

describe("dateFromSlot", () => {
  it("reads the column date and slot time, snapping to the lower half", async () => {
    const { dateFromSlot } = await import("./calendar-clipboard");
    expect(dateFromSlot("2030-01-03", "09:30:00", 0.7)).toEqual(new Date(2030, 0, 3, 9, 45));
    expect(dateFromSlot("2030-01-03", "09:30:00", 0.2)).toEqual(new Date(2030, 0, 3, 9, 30));
  });
});
