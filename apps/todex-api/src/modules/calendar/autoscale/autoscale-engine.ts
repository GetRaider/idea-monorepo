/**
 * Calendar autoscale engine: a pure function that rescales the rest of one day.
 * All times are minutes from local midnight of that day (24:00 = next midnight).
 * Rules follow the Calendar Autoscale PRD v1 (docs/TDX/spec/calendar-autoscale.spec.md).
 */

const GRID = 15;
const CUT_ORDER: CuttableTier[] = ["p3", "p2", "p1"];

export function rescaleDay(input: RescaleInput): RescaleResult {
  const window = {
    start: Math.max(input.window.start, ceilGrid(input.now)),
    end: input.window.end,
  };
  const spaces = spaceTable(input);
  const pinned = input.blocks.filter((block) => isPinned(block, input));
  const movable = input.blocks
    .filter((block) => !isPinned(block, input))
    .sort((a, b) => a.start - b.start || a.key.localeCompare(b.key));

  const duration = new Map(
    movable.map((block) => [block.key, block.end - block.start]),
  );
  const before = spaceTotals(input.blocks, () => undefined);
  const gaps = freeGaps(pinned, window);
  const free = sum(gaps.map((gap) => gap.end - gap.start));
  const demand = sum([...duration.values()]);

  const plan = { movable, duration, spaces, input };
  if (demand > free) {
    const left = cutFlexible(plan, ceilGrid(demand - free));
    if (left > 0) return deficitResult(plan, before, left);
  } else if (free > demand) {
    extendP1(plan, floorGrid(free - demand));
  }

  const { placements, overflow } = place(movable, duration, gaps);
  if (overflow > 0) return deficitResult(plan, before, overflow);

  const after = spaceTotals(input.blocks, (key) => duration.get(key));
  return {
    changes: movable.flatMap((block) =>
      diffBlock(block, placements.get(block.key) ?? []),
    ),
    perSpace: perSpaceRows(spaces, before, after),
    deficit: null,
  };
}

/**
 * Locked and space-less blocks never move. A block that started before now is
 * done, unless it started before the day did: then it was missed (the day began
 * late) and goes back into the rest of the day.
 */
function isPinned(block: EngineBlock, input: RescaleInput) {
  if (block.mode === "locked" || block.spaceId === null) return true;
  return block.start < input.now && block.start >= input.window.start;
}

function spaceTable(input: RescaleInput) {
  const table = new Map<string, EngineSpace>();
  for (const space of input.spaces) table.set(space.spaceId, space);
  for (const block of input.blocks) {
    if (block.spaceId && !table.has(block.spaceId)) {
      table.set(block.spaceId, {
        spaceId: block.spaceId,
        tier: null,
        allocated: 0,
        min: 0,
        max: 0,
      });
    }
  }
  return table;
}

/** Planned minutes per Space for the whole day; `override` supplies rescaled durations. */
function spaceTotals(
  blocks: EngineBlock[],
  override: (key: string) => number | undefined,
) {
  const totals = new Map<string, number>();
  for (const block of blocks) {
    if (!block.spaceId) continue;
    const minutes = counted(block, override(block.key));
    totals.set(block.spaceId, (totals.get(block.spaceId) ?? 0) + minutes);
  }
  return totals;
}

/** Usable grid-aligned gaps inside the window that no pinned block covers. */
function freeGaps(pinned: EngineBlock[], window: Interval): Interval[] {
  const busy = pinned
    .map((block) => ({
      start: Math.max(block.start, window.start),
      end: Math.min(block.end, window.end),
    }))
    .filter((interval) => interval.end > interval.start)
    .sort((a, b) => a.start - b.start);
  const gaps: Interval[] = [];
  let cursor = window.start;
  for (const interval of [...busy, { start: window.end, end: window.end }]) {
    const start = ceilGrid(cursor);
    const end = floorGrid(interval.start);
    if (end - start >= GRID) gaps.push({ start, end });
    cursor = Math.max(cursor, interval.end);
  }
  return gaps;
}

/** Cuts Flexible time in PRD order; returns the minutes that could not be cut. */
function cutFlexible(plan: Plan, need: number) {
  let left = need;
  const total = (spaceId: string) => spaceMinutes(plan, spaceId, () => true);
  const flexible = (spaceId: string) => spaceMinutes(plan, spaceId, isFlexible);

  for (const tier of CUT_ORDER) {
    if (left <= 0) break;
    left -= cutGroup(plan, tier, left, (space) =>
      Math.min(total(space.spaceId) - space.allocated, flexible(space.spaceId)),
    );
  }
  for (const tier of CUT_ORDER) {
    if (left <= 0) break;
    left -= cutGroup(plan, tier, left, (space) =>
      Math.min(flexible(space.spaceId), total(space.spaceId) - space.min),
    );
  }
  return Math.max(0, left);
}

function cutGroup(
  plan: Plan,
  tier: CuttableTier,
  need: number,
  capacity: (space: EngineSpace) => number,
) {
  const group = [...plan.spaces.values()].filter(
    (space) => tierOf(space) === tier,
  );
  const cuts = waterfill(group, need, capacity);
  for (const [spaceId, minutes] of cuts) shrinkSpace(plan, spaceId, minutes);
  return sum([...cuts.values()]);
}

function extendP1(plan: Plan, extra: number) {
  const group = [...plan.spaces.values()].filter(
    (space) => tierOf(space) === "p1",
  );
  const total = (spaceId: string) => spaceMinutes(plan, spaceId, () => true);
  const grows = waterfill(group, extra, (space) =>
    lastFlexible(plan, space.spaceId) ? space.max - total(space.spaceId) : 0,
  );
  for (const [spaceId, minutes] of grows) {
    const block = lastFlexible(plan, spaceId);
    if (block)
      plan.duration.set(
        block.key,
        (plan.duration.get(block.key) ?? 0) + minutes,
      );
  }
}

/**
 * Hands out `amount` in 15-minute units so each Space's share stays proportional
 * to its allocation, never exceeding its capacity.
 */
function waterfill(
  group: EngineSpace[],
  amount: number,
  capacity: (space: EngineSpace) => number,
) {
  const room = new Map(
    group.map((space) => [
      space.spaceId,
      floorGrid(Math.max(0, capacity(space))),
    ]),
  );
  const given = new Map<string, number>();
  let left = amount;
  while (left > 0) {
    let pick: EngineSpace | null = null;
    let best = Infinity;
    for (const space of group) {
      const taken = given.get(space.spaceId) ?? 0;
      if ((room.get(space.spaceId) ?? 0) - taken < GRID) continue;
      const ratio = (taken + GRID) / Math.max(space.allocated, 1);
      if (ratio < best) {
        best = ratio;
        pick = space;
      }
    }
    if (!pick) break;
    given.set(pick.spaceId, (given.get(pick.spaceId) ?? 0) + GRID);
    left -= GRID;
  }
  return given;
}

/** Takes minutes from the Space's Flexible blocks, latest block first. */
function shrinkSpace(plan: Plan, spaceId: string, minutes: number) {
  let left = minutes;
  const blocks = plan.movable
    .filter((block) => block.spaceId === spaceId && isFlexible(block))
    .reverse();
  for (const block of blocks) {
    if (left <= 0) break;
    const current = plan.duration.get(block.key) ?? 0;
    const take = Math.min(current, left);
    plan.duration.set(block.key, current - take);
    left -= take;
  }
}

function lastFlexible(plan: Plan, spaceId: string) {
  return plan.movable
    .filter((block) => block.spaceId === spaceId && isFlexible(block))
    .at(-1);
}

function spaceMinutes(
  plan: Plan,
  spaceId: string,
  include: (block: EngineBlock) => boolean,
) {
  let minutes = 0;
  for (const block of plan.input.blocks) {
    if (block.spaceId !== spaceId || !include(block)) continue;
    minutes += counted(block, plan.duration.get(block.key));
  }
  return minutes;
}

/** Minutes a block gives its Space: its length without travel buffers. */
function counted(block: EngineBlock, duration?: number) {
  return (duration ?? block.end - block.start) - (block.buffer ?? 0);
}

function isFlexible(block: EngineBlock) {
  return block.mode === "flexible";
}

function tierOf(space: EngineSpace): AllocationTier {
  return space.tier ?? "p3";
}

/** Lays blocks out in order across the gaps; Flexible blocks may split, Fixed length ones move whole. */
function place(
  movable: EngineBlock[],
  duration: Map<string, number>,
  gaps: Interval[],
) {
  const placements = new Map<string, Interval[]>();
  let overflow = 0;
  let gapIndex = 0;
  let cursor = gaps[0]?.start ?? 0;

  for (const block of movable) {
    const pieces: Interval[] = [];
    let remaining = duration.get(block.key) ?? 0;
    while (remaining > 0) {
      const gap = gaps[gapIndex];
      if (!gap) {
        overflow += remaining;
        break;
      }
      cursor = ceilGrid(Math.max(cursor, gap.start));
      const room = gap.end - cursor;
      const piece = pieceLength(remaining, room, isFlexible(block));
      if (piece === 0) {
        gapIndex += 1;
        cursor = gaps[gapIndex]?.start ?? cursor;
        continue;
      }
      pieces.push({ start: cursor, end: cursor + piece });
      cursor += piece;
      remaining -= piece;
    }
    placements.set(block.key, pieces);
  }
  return { placements, overflow };
}

/** How much of the block fits in this gap; 0 means skip to the next gap. */
function pieceLength(remaining: number, room: number, splittable: boolean) {
  if (room <= 0) return 0;
  if (remaining <= room) return remaining;
  if (!splittable || room < GRID) return 0;
  const piece = remaining - room < GRID ? remaining - GRID : room;
  return piece >= GRID ? piece : 0;
}

function diffBlock(block: EngineBlock, pieces: Interval[]): RescaleChange[] {
  const from = { start: block.start, end: block.end };
  const [first] = pieces;
  if (!first) return [{ kind: "dropped", key: block.key, from }];
  if (pieces.length > 1)
    return [{ kind: "split", key: block.key, from, to: pieces }];
  if (first.start === from.start && first.end === from.end) return [];
  const sameLength = first.end - first.start === from.end - from.start;
  return [
    { kind: sameLength ? "moved" : "resized", key: block.key, from, to: first },
  ];
}

function deficitResult(
  plan: Plan,
  before: Map<string, number>,
  minutes: number,
): RescaleResult {
  const stuck = new Map<string, number>();
  for (const block of plan.movable) {
    if (!block.spaceId) continue;
    stuck.set(
      block.spaceId,
      (stuck.get(block.spaceId) ?? 0) + counted(block),
    );
  }
  return {
    changes: [],
    perSpace: perSpaceRows(plan.spaces, before, before),
    deficit: {
      minutes,
      bySpace: [...stuck]
        .map(([spaceId, planned]) => ({ spaceId, minutes: planned }))
        .sort((a, b) => b.minutes - a.minutes),
    },
  };
}

function perSpaceRows(
  spaces: Map<string, EngineSpace>,
  before: Map<string, number>,
  after: Map<string, number>,
) {
  return [...spaces.values()].map((space) => ({
    spaceId: space.spaceId,
    allocated: space.allocated,
    before: before.get(space.spaceId) ?? 0,
    after: after.get(space.spaceId) ?? 0,
  }));
}

function ceilGrid(minutes: number) {
  return Math.ceil(minutes / GRID) * GRID;
}

function floorGrid(minutes: number) {
  return Math.floor(minutes / GRID) * GRID;
}

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

export type AllocationTier = "p0" | "p1" | "p2" | "p3";
export type AutoscaleMode = "locked" | "fixed_length" | "flexible";
type CuttableTier = Exclude<AllocationTier, "p0">;

export interface Interval {
  start: number;
  end: number;
}

export interface EngineBlock extends Interval {
  key: string;
  /** null = no Space; the engine treats it as Locked. */
  spaceId: string | null;
  /** Effective mode, already resolved (organizer-others and lock ranges → "locked"). */
  mode: AutoscaleMode;
  /** Travel minutes included in the interval; they never count toward the Space. */
  buffer?: number;
}

export interface EngineSpace {
  spaceId: string;
  /** null = no tier; cut as P3. */
  tier: AllocationTier | null;
  allocated: number;
  min: number;
  max: number;
}

export interface RescaleInput {
  blocks: EngineBlock[];
  spaces: EngineSpace[];
  window: Interval;
  now: number;
}

export type RescaleChange =
  | { kind: "moved" | "resized"; key: string; from: Interval; to: Interval }
  | { kind: "split"; key: string; from: Interval; to: Interval[] }
  | { kind: "dropped"; key: string; from: Interval };

export interface RescaleResult {
  changes: RescaleChange[];
  perSpace: {
    spaceId: string;
    allocated: number;
    before: number;
    after: number;
  }[];
  /** Set when the plan can't fit; `bySpace` lists the movable minutes each Space still needs. */
  deficit: null | {
    minutes: number;
    bySpace: { spaceId: string; minutes: number }[];
  };
}

interface Plan {
  movable: EngineBlock[];
  duration: Map<string, number>;
  spaces: Map<string, EngineSpace>;
  input: RescaleInput;
}
