import { describe, expect, it } from "vitest";

import {
  rescaleDay,
  type EngineBlock,
  type EngineSpace,
  type RescaleInput,
  type RescaleResult,
} from "./autoscale-engine";

/** "10:30" → minutes from local midnight; "24:00" is the next midnight. */
function t(clock: string): number {
  const [hours, minutes] = clock.split(":").map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

function block(
  key: string,
  from: string,
  to: string,
  spaceId: string | null,
  mode: EngineBlock["mode"],
): EngineBlock {
  return { key, spaceId, mode, start: t(from), end: t(to) };
}

/** The PRD's default Thursday (08:30–00:00). Work Warm Up gets Personal so the examples' numbers hold. */
const THURSDAY: EngineBlock[] = [
  block("wake", "08:30", "09:00", "personal", "fixed_length"),
  block("home-training", "09:00", "09:45", "sport", "flexible"),
  block("warm-up", "09:45", "10:00", "personal", "fixed_length"),
  block("job-search", "10:00", "11:00", "career", "flexible"),
  block("breakfast", "11:00", "11:30", "personal", "fixed_length"),
  block("software-1", "11:30", "16:00", "software", "flexible"),
  block("lunch", "16:00", "16:30", "personal", "locked"),
  block("software-2", "16:30", "17:30", "software", "flexible"),
  block("side-1", "17:30", "18:00", "side", "flexible"),
  block("gym", "18:30", "19:30", "sport", "locked"),
  block("dinner", "20:00", "20:30", "personal", "locked"),
  block("side-2", "20:30", "23:00", "side", "flexible"),
  block("shower", "23:45", "24:00", "personal", "fixed_length"),
];

const SPACES: EngineSpace[] = [
  {
    spaceId: "software",
    tier: "p1",
    allocated: t("05:00"),
    min: t("03:00"),
    max: t("06:00"),
  },
  {
    spaceId: "career",
    tier: "p1",
    allocated: t("01:00"),
    min: t("00:30"),
    max: t("01:30"),
  },
  {
    spaceId: "side",
    tier: "p2",
    allocated: t("03:00"),
    min: t("01:00"),
    max: t("03:00"),
  },
  {
    spaceId: "sport",
    tier: "p0",
    allocated: t("01:45"),
    min: t("01:45"),
    max: t("01:45"),
  },
  {
    spaceId: "personal",
    tier: "p0",
    allocated: t("03:00"),
    min: t("03:00"),
    max: t("03:00"),
  },
];

function thursday(overrides: Partial<RescaleInput> = {}): RescaleInput {
  return {
    blocks: THURSDAY,
    spaces: SPACES,
    window: { start: t("08:30"), end: t("24:00") },
    now: t("08:00"),
    ...overrides,
  };
}

function delta(result: RescaleResult, spaceId: string): number {
  const row = result.perSpace.find((entry) => entry.spaceId === spaceId);
  if (!row) throw new Error(`no perSpace row for ${spaceId}`);
  return row.after - row.before;
}

/** Final intervals of every block after the result is applied, pieces included. */
function finalIntervals(input: RescaleInput, result: RescaleResult) {
  const byKey = new Map(result.changes.map((change) => [change.key, change]));
  return input.blocks.flatMap((entry) => {
    const change = byKey.get(entry.key);
    if (!change)
      return [{ key: entry.key, start: entry.start, end: entry.end }];
    if (change.kind === "dropped") return [];
    const pieces = change.kind === "split" ? change.to : [change.to];
    return pieces.map((piece) => ({ key: entry.key, ...piece }));
  });
}

function expectValidPlan(input: RescaleInput, result: RescaleResult) {
  const intervals = finalIntervals(input, result).sort(
    (a, b) => a.start - b.start,
  );
  for (let index = 1; index < intervals.length; index += 1) {
    const previous = intervals[index - 1]!;
    const current = intervals[index]!;
    expect(
      current.start,
      `${previous.key} overlaps ${current.key}`,
    ).toBeGreaterThanOrEqual(previous.end);
  }
  for (const change of result.changes) {
    const pieces =
      change.kind === "dropped"
        ? []
        : change.kind === "split"
          ? change.to
          : [change.to];
    for (const piece of pieces) {
      expect(piece.start % 15, `${change.key} starts off the grid`).toBe(0);
      expect(
        piece.end - piece.start,
        `${change.key} piece under 15 min`,
      ).toBeGreaterThanOrEqual(15);
      expect(piece.start).toBeGreaterThanOrEqual(input.window.start);
      expect(piece.end).toBeLessThanOrEqual(input.window.end);
    }
  }
}

describe("rescaleDay — PRD examples", () => {
  it("day start 10:30 cuts 0:15 from Software Growth's over-allocation only", () => {
    const input = thursday({ window: { start: t("10:30"), end: t("24:00") } });
    const result = rescaleDay(input);

    expect(result.deficit).toBeNull();
    expect(delta(result, "software")).toBe(-15);
    for (const spaceId of ["career", "side", "sport", "personal"]) {
      expect(delta(result, spaceId)).toBe(0);
    }
    expectValidPlan(input, result);
  });

  it("day start 11:30 cuts Software Growth 0:30 then Side Product 0:45", () => {
    const input = thursday({ window: { start: t("11:30"), end: t("24:00") } });
    const result = rescaleDay(input);

    expect(result.deficit).toBeNull();
    expect(delta(result, "software")).toBe(-30);
    expect(delta(result, "side")).toBe(-45);
    for (const spaceId of ["career", "sport", "personal"]) {
      expect(delta(result, spaceId)).toBe(0);
    }
    expectValidPlan(input, result);
  });

  it("never moves or resizes Locked blocks", () => {
    const result = rescaleDay(
      thursday({ window: { start: t("11:30"), end: t("24:00") } }),
    );
    const touched = result.changes.map((change) => change.key);
    expect(touched).not.toContain("lunch");
    expect(touched).not.toContain("gym");
    expect(touched).not.toContain("dinner");
  });

  it("keeps blocks in their original order", () => {
    const input = thursday({ window: { start: t("11:30"), end: t("24:00") } });
    const result = rescaleDay(input);
    const firstStart = new Map<string, number>();
    for (const interval of finalIntervals(input, result)) {
      const seen = firstStart.get(interval.key);
      if (seen === undefined || interval.start < seen)
        firstStart.set(interval.key, interval.start);
    }
    const movable = THURSDAY.filter((entry) => entry.mode !== "locked").map(
      (entry) => entry.key,
    );
    const order = [...movable].sort(
      (a, b) => firstStart.get(a)! - firstStart.get(b)!,
    );
    expect(order).toEqual(movable);
  });
});

describe("rescaleDay — cut rules", () => {
  it("splits a same-tier cut in proportion to allocation", () => {
    const input: RescaleInput = {
      blocks: [
        block("big", "09:00", "14:00", "big", "flexible"),
        block("small", "14:00", "15:00", "small", "flexible"),
      ],
      spaces: [
        {
          spaceId: "big",
          tier: "p1",
          allocated: t("05:00"),
          min: 0,
          max: t("05:00"),
        },
        {
          spaceId: "small",
          tier: "p1",
          allocated: t("01:00"),
          min: 0,
          max: t("01:00"),
        },
      ],
      window: { start: t("10:30"), end: t("15:00") },
      now: 0,
    };
    const result = rescaleDay(input);

    expect(result.deficit).toBeNull();
    expect(delta(result, "big")).toBe(-75);
    expect(delta(result, "small")).toBe(-15);
    expectValidPlan(input, result);
  });

  it("cuts P3 to its floor before touching P2", () => {
    const input: RescaleInput = {
      blocks: [
        block("p2", "09:00", "11:00", "p2", "flexible"),
        block("p3", "11:00", "13:00", "p3", "flexible"),
      ],
      spaces: [
        {
          spaceId: "p2",
          tier: "p2",
          allocated: t("02:00"),
          min: t("01:00"),
          max: t("02:00"),
        },
        {
          spaceId: "p3",
          tier: "p3",
          allocated: t("02:00"),
          min: t("01:30"),
          max: t("02:00"),
        },
      ],
      window: { start: t("10:00"), end: t("13:00") },
      now: 0,
    };
    const result = rescaleDay(input);

    expect(delta(result, "p3")).toBe(-30);
    expect(delta(result, "p2")).toBe(-30);
  });

  it("drops a block whose Space is cut to nothing", () => {
    const input: RescaleInput = {
      blocks: [
        block("keep", "09:00", "10:00", "keep", "fixed_length"),
        block("extra", "10:00", "10:30", "extra", "flexible"),
      ],
      spaces: [
        {
          spaceId: "keep",
          tier: "p0",
          allocated: 60,
          min: 60,
          max: 60,
        },
        { spaceId: "extra", tier: "p3", allocated: 30, min: 0, max: 30 },
      ],
      window: { start: t("09:30"), end: t("10:30") },
      now: 0,
    };
    const result = rescaleDay(input);

    expect(result.changes).toContainEqual({
      kind: "dropped",
      key: "extra",
      from: { start: t("10:00"), end: t("10:30") },
    });
  });

  it("never shrinks Fixed length or P0 time and reports the deficit", () => {
    const input: RescaleInput = {
      blocks: [
        block("fixed", "09:00", "10:00", "personal", "fixed_length"),
        block("training", "10:00", "11:00", "sport", "flexible"),
      ],
      spaces: [
        { spaceId: "personal", tier: "p3", allocated: 0, min: 0, max: 0 },
        { spaceId: "sport", tier: "p0", allocated: 0, min: 0, max: 0 },
      ],
      window: { start: t("09:30"), end: t("11:00") },
      now: 0,
    };
    const result = rescaleDay(input);

    expect(result.changes).toEqual([]);
    expect(result.deficit?.minutes).toBe(30);
    expect(delta(result, "personal")).toBe(0);
    expect(delta(result, "sport")).toBe(0);
  });

  it("treats a Space without a tier as P3", () => {
    const input: RescaleInput = {
      blocks: [
        block("tiered", "09:00", "10:00", "tiered", "flexible"),
        block("untiered", "10:00", "11:00", "untiered", "flexible"),
      ],
      spaces: [
        { spaceId: "tiered", tier: "p2", allocated: 60, min: 0, max: 60 },
        { spaceId: "untiered", tier: null, allocated: 60, min: 0, max: 60 },
      ],
      window: { start: t("09:30"), end: t("11:00") },
      now: 0,
    };
    const result = rescaleDay(input);

    expect(delta(result, "untiered")).toBe(-30);
    expect(delta(result, "tiered")).toBe(0);
  });
});

describe("rescaleDay — extra time", () => {
  it("extends P1 up to its cap and leaves the rest as buffer", () => {
    const input: RescaleInput = {
      blocks: [
        block("p1", "10:00", "11:00", "p1", "flexible"),
        block("p2", "11:00", "12:00", "p2", "flexible"),
      ],
      spaces: [
        { spaceId: "p1", tier: "p1", allocated: 60, min: 30, max: 90 },
        { spaceId: "p2", tier: "p2", allocated: 60, min: 30, max: 120 },
      ],
      window: { start: t("09:00"), end: t("12:00") },
      now: 0,
    };
    const result = rescaleDay(input);

    expect(result.deficit).toBeNull();
    expect(delta(result, "p1")).toBe(30);
    expect(delta(result, "p2")).toBe(0);
    expectValidPlan(input, result);
  });
});

describe("rescaleDay — placement", () => {
  it("splits a Flexible block around a Locked block with no piece under 15 min", () => {
    const input: RescaleInput = {
      blocks: [
        block("work", "09:00", "11:00", "work", "flexible"),
        block("meeting", "10:00", "10:30", "work", "locked"),
      ],
      spaces: [
        { spaceId: "work", tier: "p1", allocated: 150, min: 0, max: 150 },
      ],
      window: { start: t("09:00"), end: t("12:00") },
      now: 0,
    };
    const result = rescaleDay(input);
    const change = result.changes.find((entry) => entry.key === "work");

    expect(change).toEqual({
      kind: "split",
      key: "work",
      from: { start: t("09:00"), end: t("11:00") },
      to: [
        { start: t("09:00"), end: t("10:00") },
        { start: t("10:30"), end: t("11:30") },
      ],
    });
    expectValidPlan(input, result);
  });

  it("moves a Fixed length block whole instead of splitting it", () => {
    const input: RescaleInput = {
      blocks: [
        block("breakfast", "09:00", "10:00", "personal", "fixed_length"),
        block("meeting", "09:30", "10:00", null, "locked"),
      ],
      spaces: [
        {
          spaceId: "personal",
          tier: "p0",
          allocated: 60,
          min: 60,
          max: 60,
        },
      ],
      window: { start: t("09:00"), end: t("11:00") },
      now: 0,
    };
    const result = rescaleDay(input);

    expect(result.changes).toEqual([
      {
        kind: "moved",
        key: "breakfast",
        from: { start: t("09:00"), end: t("10:00") },
        to: { start: t("10:00"), end: t("11:00") },
      },
    ]);
  });

  it("treats an event without a Space as Locked", () => {
    const input: RescaleInput = {
      blocks: [
        block("errand", "09:00", "10:00", null, "flexible"),
        block("work", "10:00", "11:00", "work", "flexible"),
      ],
      spaces: [{ spaceId: "work", tier: "p1", allocated: 60, min: 0, max: 60 }],
      window: { start: t("09:30"), end: t("11:00") },
      now: 0,
    };
    const result = rescaleDay(input);

    expect(result.changes.map((change) => change.key)).not.toContain("errand");
  });

  it("leaves past and in-progress blocks alone and never places before now", () => {
    const input: RescaleInput = {
      blocks: [
        block("done", "08:30", "09:00", "work", "flexible"),
        block("running", "09:00", "10:00", "work", "flexible"),
        block("next", "10:00", "11:00", "work", "flexible"),
      ],
      spaces: [
        { spaceId: "work", tier: "p1", allocated: 150, min: 0, max: 150 },
      ],
      window: { start: t("08:30"), end: t("12:00") },
      now: t("09:20"),
    };
    const result = rescaleDay(input);
    const keys = result.changes.map((change) => change.key);

    expect(keys).not.toContain("done");
    expect(keys).not.toContain("running");
    for (const change of result.changes) {
      if (change.kind === "dropped") continue;
      const pieces = change.kind === "split" ? change.to : [change.to];
      for (const piece of pieces)
        expect(piece.start).toBeGreaterThanOrEqual(t("10:00"));
    }
  });

  it("returns no changes when the plan already fits exactly", () => {
    const input: RescaleInput = {
      blocks: [block("work", "09:00", "10:00", "work", "flexible")],
      spaces: [{ spaceId: "work", tier: "p1", allocated: 60, min: 0, max: 60 }],
      window: { start: t("09:00"), end: t("10:00") },
      now: 0,
    };
    expect(rescaleDay(input).changes).toEqual([]);
  });
});

describe("rescaleDay — buffers", () => {
  it("moves a buffered block whole and counts only the event toward its Space", () => {
    // Gym 18:00-19:00 with 30m travel each side, so it holds 17:30-19:30.
    const gym = { ...block("gym", "17:30", "19:30", "personal", "fixed_length"), buffer: 60 };
    const input: RescaleInput = {
      blocks: [block("call", "17:00", "18:00", null, "locked"), gym],
      spaces: [
        { spaceId: "personal", tier: "p2", allocated: 60, min: 60, max: 60 },
      ],
      window: { start: t("08:30"), end: t("24:00") },
      now: t("08:00"),
    };

    const result = rescaleDay(input);

    expect(result.deficit).toBeNull();
    expect(result.perSpace).toEqual([
      { spaceId: "personal", allocated: 60, before: 60, after: 60 },
    ]);
    expect(result.changes).toEqual([
      {
        kind: "moved",
        key: "gym",
        from: { start: t("17:30"), end: t("19:30") },
        // Blocks are packed from the window start; the buffers keep their length.
        to: { start: t("08:30"), end: t("10:30") },
      },
    ]);
  });
});

describe("late day start", () => {
  const input = (windowStart: string, now: string): RescaleInput => ({
    blocks: THURSDAY,
    spaces: SPACES,
    window: { start: t(windowStart), end: t("24:00") },
    now: t(now),
  });

  it("moves blocks missed before a later day start into the rest of the day", () => {
    const result = rescaleDay(input("15:00", "15:05"));
    const touched = new Set(result.changes.map((change) => change.key));
    expect(touched.has("job-search")).toBe(true);
    expect(touched.has("software-1")).toBe(true);
  });

  it("keeps blocks that already happened inside the day", () => {
    const result = rescaleDay(input("08:30", "12:00"));
    const touched = new Set(result.changes.map((change) => change.key));
    expect(touched.has("job-search")).toBe(false);
    expect(touched.has("software-1")).toBe(false);
  });
});
