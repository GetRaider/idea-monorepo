import { createHash } from "crypto";
import { and, eq, inArray } from "drizzle-orm";
import { formatEstimation } from "@repo/api/todex";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

import { spaces, tasks } from "../../db/schema";
import { RecurrenceService } from "../tasks/recurrence.service";
import { loadTaskLinks } from "./calendar-task-links";
import {
  googleColorId,
  googleEventTimes,
  sameTimes,
  type GoogleCalendarApiEvent,
  type TaskSlotTimes,
} from "./google-calendar.map";

/** How far ahead repeats go to Google. Todex itself previews 30 days. */
const UPCOMING_DAYS = 14;

/** Repeats of the next days that are not tasks yet, one entry per slot. */
export async function loadUpcomingRepeats(
  db: NodePgDatabase,
  workspaceId: string,
): Promise<UpcomingSlot[]> {
  const recurrence = new RecurrenceService(db);
  await recurrence.materializeDue(workspaceId);
  const now = new Date();
  const previews = await recurrence.previews(
    workspaceId,
    now,
    new Date(now.getTime() + UPCOMING_DAYS * 24 * 60 * 60_000),
  );
  if (previews.length === 0) return [];
  // A repeating event that lists the task already shows its coming dates.
  const linkedSeries = new Set(
    (await loadTaskLinks(db, workspaceId))
      .filter((link) => link.recurring)
      .map((link) => link.taskSeriesId),
  );
  const spaceRows = await db
    .select({ id: spaces.id, name: spaces.name, color: spaces.color })
    .from(spaces)
    .where(eq(spaces.workspaceId, workspaceId));
  const spaceById = new Map(spaceRows.map((space) => [space.id, space]));
  return previews
    .filter((preview) => !linkedSeries.has(preview.seriesId))
    .flatMap((preview) =>
      preview.slots.map((slot, index) => ({
        occurrence: occurrenceId(preview.seriesId, preview.occurrenceKey),
        slot: String(index),
        summary: `[Task] ${preview.title}`,
        description: [
          "An upcoming repeat. It becomes a task in Todex when the current one is done or its time comes.",
          "",
          `Space: ${spaceById.get(preview.spaceId)?.name ?? ""}`,
          `Estimate: ${formatEstimation(preview.estimation)}`,
        ].join("\n"),
        colorId: googleColorId(spaceById.get(preview.spaceId)?.color ?? ""),
        startAt: new Date(slot.startAt),
        endAt: new Date(slot.endAt),
      })),
    );
}

/** What to write and take away so Google holds exactly the wanted slots. */
export function planUpcomingRepeats(
  wanted: UpcomingSlot[],
  events: GoogleCalendarApiEvent[],
  timeZone: string,
): UpcomingPlan {
  const eventBySlot = new Map<string, GoogleCalendarApiEvent>();
  const extra: GoogleCalendarApiEvent[] = [];
  const wantedKeys = new Set(wanted.map(slotKey));
  for (const event of events) {
    const saved = event.extendedProperties?.private;
    const key = slotKey({
      occurrence: saved?.todexOccurrence ?? "",
      slot: saved?.todexSlot ?? "",
    });
    if (wantedKeys.has(key) && !eventBySlot.has(key)) {
      eventBySlot.set(key, event);
    } else {
      extra.push(event);
    }
  }
  const writes = wanted.flatMap((slot) => {
    const event = eventBySlot.get(slotKey(slot));
    const times = event && googleEventTimes(event, timeZone);
    const isCurrent =
      event?.extendedProperties?.private?.todexDigest === slotDigest(slot) &&
      times &&
      sameTimes(times, slot);
    return isCurrent ? [] : [{ slot, eventId: event?.id ?? null }];
  });
  return { writes, extra };
}

/** Groups the events whose repeat has become a task by that task. */
export async function eventsOfNewTasks(
  db: NodePgDatabase,
  workspaceId: string,
  events: GoogleCalendarApiEvent[],
) {
  const eventsByTask = new Map<string, GoogleCalendarApiEvent[]>();
  const seriesIds = events.flatMap(
    (event) =>
      event.extendedProperties?.private?.todexOccurrence?.split("|")[0] ?? [],
  );
  if (seriesIds.length === 0) return eventsByTask;
  const rows = await db
    .select({
      id: tasks.id,
      seriesId: tasks.seriesId,
      occurrenceKey: tasks.occurrenceKey,
    })
    .from(tasks)
    .where(
      and(
        eq(tasks.workspaceId, workspaceId),
        inArray(tasks.seriesId, [...new Set(seriesIds)]),
      ),
    );
  for (const row of rows) {
    if (!row.seriesId || !row.occurrenceKey) continue;
    const occurrence = occurrenceId(row.seriesId, row.occurrenceKey);
    const own = events.filter(
      (event) =>
        event.extendedProperties?.private?.todexOccurrence === occurrence,
    );
    if (own.length > 0) eventsByTask.set(row.id, own);
  }
  return eventsByTask;
}

/** The private properties an upcoming event is found and compared by. */
export function upcomingProperties(slot: UpcomingSlot) {
  return {
    todexOccurrence: slot.occurrence,
    todexSlot: slot.slot,
    todexDigest: slotDigest(slot),
  };
}

function slotDigest(slot: UpcomingSlot) {
  return createHash("sha256")
    .update(
      JSON.stringify([
        slot.summary,
        slot.description,
        slot.colorId,
        slot.startAt.toISOString(),
        slot.endAt.toISOString(),
      ]),
    )
    .digest("hex");
}

function slotKey({
  occurrence,
  slot,
}: Pick<UpcomingSlot, "occurrence" | "slot">) {
  return `${occurrence}#${slot}`;
}

function occurrenceId(seriesId: string, occurrenceKey: string) {
  return `${seriesId}|${occurrenceKey}`;
}

export interface UpcomingSlot extends TaskSlotTimes {
  /** Series and occurrence key: the task made from it later carries both. */
  occurrence: string;
  slot: string;
  summary: string;
  description: string;
  colorId: string | undefined;
}

interface UpcomingPlan {
  /** A null event id is a new event. */
  writes: { slot: UpcomingSlot; eventId: string | null }[];
  extra: GoogleCalendarApiEvent[];
}
