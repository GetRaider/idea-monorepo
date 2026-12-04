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
  const blocks = expandEventOccurrences(input.events, dayStart, rangeEnd)
    .filter((occurrence) => !occurrence.event.allDay)
    .map((occurrence): DayBlock => {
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
  return {
    dayStart,
    blocks,
    engine: {
      blocks: blocks.map((block) => ({
        key: block.key,
        spaceId: block.spaceId,
        mode: block.mode,
        start: block.start,
        end: block.end,
      })),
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
  engine: RescaleInput;
}
