import type { CalendarEvent, Space } from "@repo/api/todex";

import { eventBlocks, type CalendarBlock } from "./calendar-blocks";

/** The next timed event that starts after `now` and before `until`, in one Space or in any. */
export function nextEvent({
  events,
  spaces,
  now,
  until,
  timeZone,
  spaceId,
}: NextEventInput): CalendarBlock | null {
  const upcoming = eventBlocks(events, spaces, now, until, timeZone)
    .filter(
      (block) =>
        !block.allDay &&
        block.start > now &&
        block.start < until &&
        (spaceId === undefined || block.spaceId === spaceId),
    )
    .sort((left, right) => left.start.getTime() - right.start.getTime());
  return upcoming[0] ?? null;
}

interface NextEventInput {
  events: CalendarEvent[];
  spaces: Space[];
  now: Date;
  until: Date;
  timeZone: string;
  spaceId?: string;
}
