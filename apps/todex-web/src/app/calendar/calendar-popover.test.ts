import { describe, expect, it } from "vitest";
import type { CalendarEvent, Task } from "@repo/api/todex";

import type { CalendarBlock } from "./calendar-blocks";
import {
  closesOnOutsideClick,
  eventLinkBlock,
  eventLinkMove,
  eventLinkTime,
  nextFreeSlot,
  taskPopoverBlock,
} from "./calendar-popover";

const NOW = new Date(2026, 11, 22, 10, 5);
const visible = {
  from: new Date(2026, 11, 22),
  to: new Date(2026, 11, 25),
};

describe("closesOnOutsideClick", () => {
  it("outside click keeps a dirty popover", () => {
    expect(closesOnOutsideClick({ dirty: true, inside: false })).toBe(false);
  });

  it("outside click closes a clean popover", () => {
    expect(closesOnOutsideClick({ dirty: false, inside: false })).toBe(true);
    expect(closesOnOutsideClick({ dirty: false, inside: true })).toBe(false);
  });
});

describe("taskPopoverBlock", () => {
  const open = (task: Task) =>
    taskPopoverBlock({ task, boards: [], visible, now: NOW });

  it("prefers a slot the grid shows, then the next one, then the last", () => {
    const past = taskSlot("past", at(2026, 11, 1, 9));
    const shown = taskSlot("shown", at(2026, 11, 22, 8));
    const later = taskSlot("later", at(2027, 0, 5, 9));
    expect(open(task([past, later, shown])).slotId).toBe("shown");
    expect(open(task([later, past])).slotId).toBe("later");
    expect(open(task([past])).slotId).toBe("past");
  });

  it("suggests a time without a slot for an unscheduled task", () => {
    const retired = {
      ...taskSlot("retired", at(2026, 11, 22, 12)),
      retiredAt: at(2026, 11, 22, 9),
    };
    const block = open(task([retired]));
    expect(block).toMatchObject({ slotId: null, start: NOW });
    expect(block.end.getTime() - NOW.getTime()).toBe(45 * 60_000);
  });
});

describe("event links", () => {
  it("event link outside the range moves the grid", () => {
    const later = event({
      start: at(2027, 2, 22, 9),
      end: at(2027, 2, 22, 10),
    });
    const time = eventLinkTime(later, null, NOW);
    expect(eventLinkMove(time, visible)).toEqual(new Date(2027, 2, 22, 9));
  });

  it("stays when the grid already shows the event", () => {
    const today = event({
      start: at(2026, 11, 22, 9),
      end: at(2026, 11, 22, 10),
    });
    expect(eventLinkMove(eventLinkTime(today, null, NOW), visible)).toBeNull();
  });

  it("opens the linked occurrence, or the next one of a series", () => {
    const series = daily({ id: "series" });
    const occurrence = at(2026, 11, 24, 9);
    expect(eventLinkTime(series, occurrence, NOW).start.toISOString()).toBe(
      occurrence,
    );
    expect(eventLinkTime(series, null, NOW).start).toEqual(
      new Date(2026, 11, 22, 9),
    );
    expect(eventLinkTime(series, "nonsense", NOW).start).toEqual(
      new Date(2026, 11, 22, 9),
    );
  });

  it("finds the block of an occurrence", () => {
    const series = daily({ id: "series" });
    const block = linkBlock(series, new Date(2026, 11, 24, 9), [series]);
    expect(block).toMatchObject({
      eventId: "series",
      originalStart: at(2026, 11, 24, 9),
    });
  });

  it("opens nothing for a deleted event or occurrence", () => {
    const series = daily({ id: "series" });
    const start = new Date(2026, 11, 24, 9);
    const removed = event({
      id: "removed",
      seriesEventId: "series",
      originalStart: start.toISOString(),
      start: start.toISOString(),
      end: at(2026, 11, 24, 10),
      cancelled: true,
    });
    expect(linkBlock(series, start, [series, removed])).toBeNull();
    expect(linkBlock(removed, start, [series, removed])).toBeNull();
  });

  it("opens an occurrence moved away from its original date", () => {
    const series = daily({ id: "series" });
    const moved = event({
      id: "moved",
      seriesEventId: "series",
      originalStart: at(2026, 11, 10, 9),
      start: at(2026, 11, 23, 14),
      end: at(2026, 11, 23, 15),
    });
    expect(
      linkBlock(moved, new Date(moved.start), [series, moved]),
    ).toMatchObject({
      eventId: "moved",
      seriesEventId: "series",
      series: true,
    });
  });
});

describe("nextFreeSlot", () => {
  it("starts at the next quarter hour", () => {
    expect(nextFreeSlot([], NOW, 30)).toEqual({
      start: new Date(2026, 11, 22, 10, 15),
      end: new Date(2026, 11, 22, 10, 45),
    });
  });

  it("skips planned blocks and gaps that are too short", () => {
    const busy = [block(11, 0, 12, 10), block(10, 0, 10, 45)];
    expect(nextFreeSlot(busy, NOW, 30).start).toEqual(
      new Date(2026, 11, 22, 12, 15),
    );
  });

  it("ignores declined events", () => {
    const declined = { ...block(10, 0, 12, 0), rsvpStatus: "no" as const };
    expect(nextFreeSlot([declined], NOW, 30).start).toEqual(
      new Date(2026, 11, 22, 10, 15),
    );
  });

  it("stays within the day when nothing is free", () => {
    const late = new Date(2026, 11, 22, 23, 50);
    expect(nextFreeSlot([], late, 30).start).toEqual(
      new Date(2026, 11, 22, 23, 30),
    );
  });
});

function linkBlock(
  target: CalendarEvent,
  start: Date,
  events: CalendarEvent[],
) {
  return eventLinkBlock({
    event: target,
    start,
    events,
    boards: [],
    visible,
    timeZone: TIME_ZONE,
  });
}

function at(year: number, month: number, day: number, hour: number) {
  return new Date(year, month, day, hour).toISOString();
}

function daily(overrides: Partial<CalendarEvent>) {
  return event({
    recurrence: {
      frequency: "daily",
      interval: 1,
      timeZone: TIME_ZONE,
      end: { type: "never" },
    },
    ...overrides,
  });
}

function taskSlot(id: string, startAt: string) {
  const endAt = new Date(Date.parse(startAt) + 60 * 60_000).toISOString();
  return { id, startAt, endAt, retiredAt: null };
}

function task(scheduleSlots: Task["scheduleSlots"]) {
  return {
    id: "task",
    summary: "Task",
    estimation: 45,
    seriesId: null,
    scheduleSlots,
  } as Task;
}

function event(overrides: Partial<CalendarEvent>) {
  return {
    id: "event",
    title: "Event",
    start: at(2026, 11, 1, 9),
    end: at(2026, 11, 1, 10),
    allDay: false,
    recurrence: null,
    rawRrule: null,
    seriesEventId: null,
    originalStart: null,
    cancelled: false,
    organizerSelf: true,
    taskScope: [],
    participants: [],
    spaceId: null,
    ...overrides,
  } as CalendarEvent;
}

function block(
  startHour: number,
  startMinute: number,
  endHour: number,
  endMinute: number,
) {
  return {
    kind: "event",
    allDay: false,
    rsvpStatus: null,
    start: new Date(2026, 11, 22, startHour, startMinute),
    end: new Date(2026, 11, 22, endHour, endMinute),
  } as CalendarBlock;
}

const TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
