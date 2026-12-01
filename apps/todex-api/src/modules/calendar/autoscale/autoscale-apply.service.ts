import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { randomUUID } from "crypto";
import { and, eq, inArray } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type {
  RescaleApplyRequest,
  RescaleBlock,
  RescalePreview,
  RescaleUndoRequest,
} from "@repo/api/todex";

import {
  autoscalePieces,
  calendarEvents,
  dayOverrides,
} from "../../../db/schema";
import { DRIZZLE_DB } from "../../../db/tokens";
import { GoogleCalendarService } from "../google-calendar.service";
import { AutoscaleService } from "./autoscale.service";
import { CalendarPushQueue } from "./calendar-push.queue";

const MINUTE = 60_000;
/**
 * The instant columns of `calendar_events`, which jsonb keeps as ISO strings. `satisfies` ties
 * the list to the row type, so a renamed or added column is a compile error rather than a string
 * written into a Date column at undo time.
 */
const TIMESTAMP_COLUMNS = [
  "startAt",
  "endAt",
  "originalStartAt",
  "googleUpdatedAt",
  "createdAt",
  "updatedAt",
] as const satisfies readonly (keyof EventRow)[];

/**
 * Writes a previewed rescale in one transaction and keeps what it replaced,
 * so the last apply on a date can be undone exactly.
 */
@Injectable()
export class AutoscaleApplyService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: NodePgDatabase,
    private readonly autoscale: AutoscaleService,
    private readonly pushQueue: CalendarPushQueue,
    private readonly googleCalendar: GoogleCalendarService,
  ) {}

  async apply(
    workspaceId: string,
    userId: string,
    request: RescaleApplyRequest,
  ): Promise<RescalePreview> {
    const { planHash, ...target } = request;
    const preview = await this.autoscale.preview(workspaceId, target);
    if (preview.planHash !== planHash) {
      throw new ConflictException(
        "The day changed since the preview. Preview the rescale again.",
      );
    }
    if (preview.deficit) {
      throw new BadRequestException(
        "The day doesn't fit, so nothing was applied.",
      );
    }
    if (preview.changes.length === 0) return preview;

    const appliedAt = new Date();
    const dayStart = new Date(preview.dayStart).getTime();
    const at = (minute: number) => new Date(dayStart + minute * MINUTE);
    const blocks = new Map(preview.blocks.map((block) => [block.key, block]));
    const changed = new Set<string>();

    await this.db.transaction(async (tx) => {
      const rowIds = [
        ...new Set(
          preview.changes.map(
            (change) => requireBlock(blocks, change.key).eventId,
          ),
        ),
      ];
      const before = await tx
        .select()
        .from(calendarEvents)
        .where(
          and(
            eq(calendarEvents.workspaceId, workspaceId),
            inArray(calendarEvents.id, rowIds),
          ),
        )
        .for("update");
      const rows = new Map(before.map((row) => [row.id, row]));
      const created: string[] = [];

      /** Puts one occurrence at `interval`, or cancels it when `interval` is null. */
      const place = async (
        block: RescaleBlock,
        interval: { start: number; end: number } | null,
      ) => {
        const row = rows.get(block.eventId);
        if (!row)
          throw new ConflictException("An event changed; preview again.");
        // The engine pins these; refuse rather than write them if it ever doesn't.
        if (!row.organizerSelf || block.start < 0) {
          throw new ConflictException("A locked event can't be rescaled.");
        }
        const times = interval
          ? { startAt: at(interval.start), endAt: at(interval.end) }
          : {};
        const isVirtual =
          block.seriesEventId !== null && block.eventId === block.seriesEventId;
        if (isVirtual) {
          const id = randomUUID();
          const duration = row.endAt.getTime() - row.startAt.getTime();
          const originalStart = new Date(block.originalStart ?? row.startAt);
          await tx.insert(calendarEvents).values({
            ...copyableFields(row),
            id,
            workspaceId,
            seriesEventId: row.id,
            recurrence: null,
            rawRrule: null,
            originalStartAt: originalStart,
            startAt: times.startAt ?? originalStart,
            endAt: times.endAt ?? new Date(originalStart.getTime() + duration),
            cancelled: interval === null,
            autoscaleMode: null,
            createdAt: appliedAt,
            updatedAt: appliedAt,
          });
          created.push(id);
          changed.add(id);
          return;
        }
        await tx
          .update(calendarEvents)
          .set({
            ...times,
            ...(interval === null ? { cancelled: true } : {}),
            updatedAt: appliedAt,
          })
          .where(eq(calendarEvents.id, row.id));
        changed.add(row.id);
      };

      for (const change of preview.changes) {
        const block = requireBlock(blocks, change.key);
        if (change.kind === "dropped") {
          await place(block, null);
          continue;
        }
        if (change.kind !== "split") {
          await place(block, change.to);
          continue;
        }
        const [first, ...rest] = change.to;
        if (!first) continue;
        await place(block, first);
        const source = rows.get(block.eventId);
        if (!source) continue;
        for (const piece of rest) {
          const id = randomUUID();
          await tx.insert(calendarEvents).values({
            ...copyableFields(source),
            id,
            workspaceId,
            seriesEventId: null,
            recurrence: null,
            rawRrule: null,
            originalStartAt: null,
            startAt: at(piece.start),
            endAt: at(piece.end),
            cancelled: false,
            autoscaleMode: null,
            createdAt: appliedAt,
            updatedAt: appliedAt,
          });
          await tx.insert(autoscalePieces).values({
            eventId: id,
            workspaceId,
            sourceEventId: source.id,
            date: preview.date,
          });
          created.push(id);
          changed.add(id);
        }
      }

      const appliedDiff: AppliedDiff = { before, created };
      await tx
        .insert(dayOverrides)
        .values({
          workspaceId,
          date: preview.date,
          startMinute: preview.window.start,
          endMinute: preview.window.end,
          appliedDiff,
          appliedAt,
        })
        .onConflictDoUpdate({
          target: [dayOverrides.workspaceId, dayOverrides.date],
          set: { appliedDiff, appliedAt },
        });
    });

    await this.pushQueue.enqueue({
      jobId: `autoscale-${workspaceId}-${preview.date}-${appliedAt.getTime()}`,
      userId,
      workspaceId,
      eventIds: [...changed],
    });
    return preview;
  }

  /** Restores the rows the last apply on the date changed and deletes what it created. */
  async undo(workspaceId: string, userId: string, request: RescaleUndoRequest) {
    const [override] = await this.db
      .select()
      .from(dayOverrides)
      .where(
        and(
          eq(dayOverrides.workspaceId, workspaceId),
          eq(dayOverrides.date, request.date),
        ),
      );
    if (!override?.appliedDiff) {
      throw new NotFoundException("Nothing to undo on this day");
    }
    const diff = override.appliedDiff as AppliedDiff;
    const before = diff.before.map(restoreDates);
    const removed = diff.created.length
      ? await this.db
          .select()
          .from(calendarEvents)
          .where(
            and(
              eq(calendarEvents.workspaceId, workspaceId),
              inArray(calendarEvents.id, diff.created),
            ),
          )
      : [];

    await this.db.transaction(async (tx) => {
      if (diff.created.length) {
        await tx
          .delete(calendarEvents)
          .where(
            and(
              eq(calendarEvents.workspaceId, workspaceId),
              inArray(calendarEvents.id, diff.created),
            ),
          );
      }
      for (const row of before) {
        const { id, ...values } = row;
        await tx
          .update(calendarEvents)
          .set(values)
          .where(
            and(
              eq(calendarEvents.id, id),
              eq(calendarEvents.workspaceId, workspaceId),
            ),
          );
      }
      await tx
        .update(dayOverrides)
        .set({ appliedDiff: null, appliedAt: null })
        .where(
          and(
            eq(dayOverrides.workspaceId, workspaceId),
            eq(dayOverrides.date, request.date),
          ),
        );
    });

    // Split pieces are their own Google events. A removed exception isn't:
    // deleting it in Google would delete the occurrence, so its series is pushed instead.
    for (const row of removed) {
      if (row.seriesEventId === null) {
        await this.googleCalendar.removeEvent(userId, workspaceId, row);
      }
    }
    await this.pushQueue.enqueue({
      jobId: `autoscale-undo-${workspaceId}-${request.date}-${Date.now()}`,
      userId,
      workspaceId,
      eventIds: before.map((row) => row.id),
    });
  }
}

function requireBlock(blocks: Map<string, RescaleBlock>, key: string) {
  const block = blocks.get(key);
  if (!block) throw new ConflictException("An event changed; preview again.");
  return block;
}

/** The fields a new exception or piece takes from the row it comes from. */
function copyableFields(row: EventRow) {
  return {
    title: row.title,
    allDay: row.allDay,
    timeZone: row.timeZone,
    description: row.description,
    spaceId: row.spaceId,
    participants: row.participants,
    rsvpStatus: row.rsvpStatus,
    organizerSelf: row.organizerSelf,
    bufferBeforeMinutes: row.bufferBeforeMinutes,
    bufferAfterMinutes: row.bufferAfterMinutes,
  };
}

/** jsonb keeps dates as ISO strings; turn them back into Dates. */
function restoreDates(row: EventRow): EventRow {
  const restored = { ...row } as Record<string, unknown>;
  for (const column of TIMESTAMP_COLUMNS) {
    const value = restored[column];
    restored[column] = typeof value === "string" ? new Date(value) : value;
  }
  return restored as EventRow;
}

type EventRow = typeof calendarEvents.$inferSelect;

interface AppliedDiff {
  /** The rows as they were before the apply. */
  before: EventRow[];
  /** Exceptions and split pieces the apply created. */
  created: string[];
}
