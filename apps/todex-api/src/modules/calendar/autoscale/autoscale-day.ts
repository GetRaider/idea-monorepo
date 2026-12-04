import {
  expandEventOccurrences,
  formatWallDate,
  localDayStart,
  resolveAutoscaleMode,
  type AllocationTier,
  type AutoscaleLock,
  type AutoscaleMode,
  type AutoscaleModeSource,
  type CalendarEvent,
  type RescaleChange,
} from "@repo/api/todex";

import type { RescaleInput } from "./autoscale-engine";

const MINUTE = 60_000;

/**
 * Builds the engine input for one local date: every timed occurrence that
 * touches the calendar day (or its end, when that passes midnight), in minutes from
 * local midnight, with its effective autoscale mode.
 */
export function buildDayInput(input: {
  date: string;
  timeZone: string;
  bounds: { startMinute: number; endMinute: number };
  now: Date;
  events: CalendarEvent[];
  locks: AutoscaleLock[];
  /** The day's anchor events (Wake Up, Sleep): always Locked. */
  anchorEventIds?: string[];
  spaces: {
    spaceId: string;
    tier: AllocationTier | null;
    allocation: {
      minutes: number;
      minMinutes: number;
      maxMinutes: number;
    } | null;
  }[];
}): DayInput {
  const dayStart = localDayStart(input.date, input.timeZone);
  const anchors = new Set(input.anchorEventIds ?? []);
  const minutesOf = (instant: Date) =>
    Math.round((instant.getTime() - dayStart.getTime()) / MINUTE);
  const rangeEnd = new Date(
    dayStart.getTime() + dayRangeMinutes(input.bounds) * MINUTE,
  );
  const occurrences = expandEventOccurrences(
    input.events,
    dayStart,
    rangeEnd,
  )
    .filter((occurrence) => !occurrence.event.allDay)
    // Stable order whatever order the rows came in, so the plan hash is too.
    .sort(
      (left, right) =>
        left.start.getTime() - right.start.getTime() ||
        left.key.localeCompare(right.key),
    );
  const blocks = occurrences.map((occurrence): DayBlock => {
      const start = minutesOf(occurrence.start);
      const seriesId = occurrence.master?.id ?? null;
      const resolved = resolveAutoscaleMode({
        event: modeSource(occurrence.event),
        master:
          occurrence.event.seriesEventId && occurrence.master
            ? modeSource(occurrence.master)
            : null,
        date: formatWallDate(
          new Date(occurrence.originalStart ?? occurrence.start),
          input.timeZone,
        ),
        locks: input.locks.filter((lock) => lock.eventId === seriesId),
      });
      return {
        key: occurrence.key,
        eventId: occurrence.event.id,
        seriesEventId: seriesId,
        originalStart: occurrence.originalStart,
        title: occurrence.event.title,
        spaceId: occurrence.event.spaceId,
        // Something that began the day before, or an anchor of the day, stays where it is.
        mode:
          start < 0 || anchors.has(seriesId ?? occurrence.event.id)
            ? "locked"
            : resolved.mode,
        start,
        end: minutesOf(occurrence.end),
      };
    });
  const buffers = new Map<string, { before: number; after: number }>();
  for (const occurrence of occurrences) {
    const before = occurrence.event.bufferBeforeMinutes ?? 0;
    const after = occurrence.event.bufferAfterMinutes ?? 0;
    if (before > 0 || after > 0) buffers.set(occurrence.key, { before, after });
  }
  return {
    dayStart,
    blocks,
    buffers,
    engine: {
      blocks: blocks.map((block) => {
        const buffer = buffers.get(block.key);
        if (!buffer) {
          return {
            key: block.key,
            spaceId: block.spaceId,
            mode: block.mode,
            start: block.start,
            end: block.end,
          };
        }
        // Travel can't shrink, so a buffered Flexible event keeps its length.
        return {
          key: block.key,
          spaceId: block.spaceId,
          mode: block.mode === "flexible" ? "fixed_length" : block.mode,
          start: block.start - buffer.before,
          end: block.end + buffer.after,
          buffer: buffer.before + buffer.after,
        };
      }),
      spaces: input.spaces.map((space) => ({
        spaceId: space.spaceId,
        tier: space.tier,
        allocated: space.allocation?.minutes ?? 0,
        min: space.allocation?.minMinutes ?? 0,
        max: space.allocation?.maxMinutes ?? 0,
      })),
      window: { start: input.bounds.startMinute, end: input.bounds.endMinute },
      now: Math.floor((input.now.getTime() - dayStart.getTime()) / MINUTE),
    },
  };
}

/**
 * How far past local midnight the day's blocks reach: the whole calendar day,
 * or further when the day ends after midnight. Blocks after an earlier end
 * still belong to the day, so the rescale can move or drop them.
 */
export function dayRangeMinutes(bounds: { endMinute: number }) {
  return Math.max(bounds.endMinute, 24 * 60);
}

/** Engine changes cover buffers; the events themselves sit inside them. */
export function toEventChanges(
  changes: RescaleChange[],
  buffers: Map<string, { before: number; after: number }>,
): RescaleChange[] {
  return changes.map((change) => {
    const buffer = buffers.get(change.key);
    if (!buffer) return change;
    const inner = (interval: { start: number; end: number }) => ({
      start: interval.start + buffer.before,
      end: interval.end - buffer.after,
    });
    if (change.kind === "dropped") return { ...change, from: inner(change.from) };
    if (change.kind === "split") {
      return { ...change, from: inner(change.from), to: change.to.map(inner) };
    }
    return { ...change, from: inner(change.from), to: inner(change.to) };
  });
}

function modeSource(event: CalendarEvent): AutoscaleModeSource {
  return {
    spaceId: event.spaceId,
    organizerSelf: event.organizerSelf,
    autoscaleMode: event.autoscaleMode ?? null,
  };
}

export interface DayBlock {
  /** Same key as the calendar grid's block for this occurrence. */
  key: string;
  /** The row that holds the occurrence (a moved occurrence, the series master or a one-off). */
  eventId: string;
  seriesEventId: string | null;
  originalStart: string | null;
  title: string;
  spaceId: string | null;
  mode: AutoscaleMode;
  /** Minutes from local midnight of the date. */
  start: number;
  end: number;
}

export interface DayInput {
  dayStart: Date;
  blocks: DayBlock[];
  /** Travel minutes around buffered blocks, by key. */
  buffers: Map<string, { before: number; after: number }>;
  engine: RescaleInput;
}
