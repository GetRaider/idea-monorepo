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
    expect(
      targets.map((t) => [
        t.block.key,
        t.start.getHours(),
        t.end.getHours(),
        t.end.getMinutes(),
      ]),
    ).toEqual([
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
    expect(dateFromSlot("2030-01-03", "09:30:00", 0.7)).toEqual(
      new Date(2030, 0, 3, 9, 45),
    );
    expect(dateFromSlot("2030-01-03", "09:30:00", 0.2)).toEqual(
      new Date(2030, 0, 3, 9, 30),
    );
  });
});

describe("blocksInSelection", () => {
  const block = (key: string, day: number, from: number, to: number) => ({
    key,
    start: new Date(2030, 0, day, from),
    end: new Date(2030, 0, day, to),
  });

  it("picks blocks overlapping the selected hours on each selected day", async () => {
    const { blocksInSelection } = await import("./calendar-clipboard");
    const blocks = [
      block("mon-9", 6, 9, 10),
      block("mon-14", 6, 14, 15),
      block("tue-10", 7, 10, 11),
      block("wed-9", 8, 9, 10),
      block("tue-8", 7, 7, 8),
    ];
    const keys = blocksInSelection(
      blocks,
      new Date(2030, 0, 6, 9, 30),
      new Date(2030, 0, 7, 12),
    ).map((item) => item.key);
    expect(keys).toEqual(["mon-9", "tue-10"]);
  });
});

describe("previousBlock", () => {
  it("is the block that starts before the reference, else none", async () => {
    const { previousBlock } = await import("./calendar-clipboard");
    const blocks = [
      { key: "b", start: new Date(2030, 0, 6, 11) },
      { key: "a", start: new Date(2030, 0, 6, 9) },
      { key: "c", start: new Date(2030, 0, 6, 14) },
    ];
    expect(previousBlock(blocks, new Date(2030, 0, 6, 14))?.key).toBe("b");
    expect(previousBlock(blocks, new Date(2030, 0, 6, 9))).toBeNull();
  });
});
