import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  and,
  asc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  or,
} from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { randomUUID } from "crypto";
import { RelationEntityType } from "@repo/api/todex";
import type {
  CreateCalendarEventBody,
  DeleteCalendarEventQuery,
  ListCalendarEventsQuery,
  UpdateCalendarEventBody,
} from "@repo/api/todex";

import { mapCalendarEvent } from "../../db/mappers";
import { calendarEvents, calendarEventTasks, spaces } from "../../db/schema";
import type { CalendarEventRow } from "../../db/schema";
import { DRIZZLE_DB } from "../../db/tokens";
import { RelationsService } from "../relations/relations.service";
import {
  assertTaskScope,
  assertTimedEventRange,
  lockWorkspaceTasks,
} from "./calendar-scope";
import { GoogleCalendarService } from "./google-calendar.service";

@Injectable()
export class CalendarEventsService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: NodePgDatabase,
    private readonly googleCalendar: GoogleCalendarService,
    private readonly relations: RelationsService,
  ) {}

  async list(workspaceId: string, query: ListCalendarEventsQuery) {
    const from = new Date(query.from);
    const to = new Date(query.to);
    const rows = await this.db
      .select()
      .from(calendarEvents)
      .where(
        and(
          eq(calendarEvents.workspaceId, workspaceId),
          or(
            and(
              isNull(calendarEvents.seriesEventId),
              or(
                isNotNull(calendarEvents.recurrence),
                isNotNull(calendarEvents.rawRrule),
              ),
              lt(calendarEvents.startAt, to),
            ),
            and(lt(calendarEvents.startAt, to), gt(calendarEvents.endAt, from)),
            and(
              isNotNull(calendarEvents.originalStartAt),
              gte(calendarEvents.originalStartAt, from),
              lt(calendarEvents.originalStartAt, to),
            ),
          ),
          ...(query.spaceId?.length
            ? [inArray(calendarEvents.spaceId, query.spaceId)]
            : []),
        ),
      );
    const scopes = await this.scopesOf(rows.map((row) => row.id));
    return rows.map((row) => mapCalendarEvent(row, scopes.get(row.id) ?? []));
  }

  async get(workspaceId: string, eventId: string) {
    const row = await this.require(workspaceId, eventId);
    return mapCalendarEvent(row, await this.scopeOf(row.id));
  }

  async create(
    workspaceId: string,
    userId: string,
    body: CreateCalendarEventBody,
  ) {
    if (body.spaceId) await this.requireSpace(workspaceId, body.spaceId);
    const allDay = body.allDay ?? false;
    const start = new Date(body.start);
    const end = new Date(body.end);
    assertTimedEventRange({ allDay, start, end });
    const taskScope = body.taskScope ?? [];
    const now = new Date();
    const id = randomUUID();
    await this.db.transaction(async (tx) => {
      const locked = await lockWorkspaceTasks(tx, workspaceId, taskScope);
      assertTaskScope({
        spaceId: body.spaceId ?? null,
        taskIds: taskScope,
        tasks: locked,
      });
      await tx.insert(calendarEvents).values({
        id,
        workspaceId,
        title: body.title,
        startAt: start,
        endAt: end,
        allDay,
        timeZone: body.timeZone,
        recurrence: body.recurrence ?? null,
        description: body.description ?? "",
        spaceId: body.spaceId ?? null,
        participants: body.participants ?? [],
        rsvpStatus: body.rsvpStatus ?? null,
        organizerSelf: true,
        createdAt: now,
        updatedAt: now,
      });
      await writeEventScope(tx, id, taskScope);
    });
    await this.googleCalendar.pushEvent(userId, workspaceId, id);
    return this.get(workspaceId, id);
  }

  async update(
    workspaceId: string,
    userId: string,
    eventId: string,
    body: UpdateCalendarEventBody,
  ) {
    const existing = await this.require(workspaceId, eventId);
    this.assertWritable(existing, body);
    if (body.spaceId) await this.requireSpace(workspaceId, body.spaceId);
    const nextAllDay = body.allDay ?? existing.allDay;
    const nextStart = body.start ? new Date(body.start) : existing.startAt;
    const nextEnd = body.end ? new Date(body.end) : existing.endAt;
    const rangeTouched =
      body.start !== undefined ||
      body.end !== undefined ||
      body.allDay !== undefined;
    if (rangeTouched) {
      assertTimedEventRange({
        allDay: nextAllDay,
        start: nextStart,
        end: nextEnd,
      });
    }
    const nextSpaceId =
      body.spaceId === undefined ? existing.spaceId : body.spaceId;
    const nextScope = body.taskScope ?? (await this.scopeOf(existing.id));
    if (
      body.scope === "instance" &&
      isSeriesMaster(existing) &&
      body.originalStart
    ) {
      const exception = await this.db.transaction(async (tx) => {
        const locked = await lockWorkspaceTasks(tx, workspaceId, nextScope);
        assertTaskScope({
          spaceId: nextSpaceId,
          taskIds: nextScope,
          tasks: locked,
        });
        await tx
          .select({ id: calendarEvents.id })
          .from(calendarEvents)
          .where(eq(calendarEvents.id, existing.id))
          .for("update");
        const row = await this.upsertException(tx, workspaceId, existing, body);
        await writeEventScope(tx, row.id, nextScope);
        return row;
      });
      await this.googleCalendar.pushEvent(userId, workspaceId, existing.id);
      await this.googleCalendar.pushEvent(userId, workspaceId, exception.id);
      return mapCalendarEvent(exception, nextScope);
    }
    const now = new Date();
    await this.db.transaction(async (tx) => {
      const locked = await lockWorkspaceTasks(tx, workspaceId, nextScope);
      assertTaskScope({
        spaceId: nextSpaceId,
        taskIds: nextScope,
        tasks: locked,
      });
      await tx
        .select({ id: calendarEvents.id })
        .from(calendarEvents)
        .where(eq(calendarEvents.id, existing.id))
        .for("update");
      await tx
        .update(calendarEvents)
        .set({
          ...(body.title !== undefined ? { title: body.title } : {}),
          ...(body.start !== undefined
            ? { startAt: new Date(body.start) }
            : {}),
          ...(body.end !== undefined ? { endAt: new Date(body.end) } : {}),
          ...(body.allDay !== undefined ? { allDay: body.allDay } : {}),
          ...(body.timeZone !== undefined ? { timeZone: body.timeZone } : {}),
          ...(body.recurrence !== undefined
            ? { recurrence: body.recurrence, rawRrule: null }
            : {}),
          ...(body.description !== undefined
            ? { description: body.description }
            : {}),
          ...(body.taskScope !== undefined
            ? { taskScope: body.taskScope }
            : {}),
          ...(body.participants !== undefined
            ? { participants: body.participants }
            : {}),
          ...(body.rsvpStatus !== undefined
            ? { rsvpStatus: body.rsvpStatus }
            : {}),
          ...(body.spaceId !== undefined ? { spaceId: body.spaceId } : {}),
          updatedAt: now,
        })
        .where(eq(calendarEvents.id, existing.id));
      if (body.taskScope !== undefined) {
        await writeEventScope(tx, existing.id, body.taskScope);
      }
    });
    await this.googleCalendar.pushEvent(userId, workspaceId, existing.id);
    return this.get(workspaceId, existing.id);
  }

  async remove(
    workspaceId: string,
    userId: string,
    eventId: string,
    query: DeleteCalendarEventQuery,
  ) {
    const existing = await this.require(workspaceId, eventId);
    if (query.scope === "instance" && isSeriesMaster(existing)) {
      if (!query.originalStart) {
        throw new BadRequestException("originalStart is required");
      }
      if (!existing.organizerSelf) {
        throw new BadRequestException("This event can only be RSVP'd");
      }
      const exception = await this.upsertException(
        this.db,
        workspaceId,
        existing,
        {
          originalStart: query.originalStart,
          title: existing.title,
        },
      );
      await this.db
        .update(calendarEvents)
        .set({ cancelled: true, updatedAt: new Date() })
        .where(eq(calendarEvents.id, exception.id));
      const [cancelled] = await this.db
        .select()
        .from(calendarEvents)
        .where(eq(calendarEvents.id, exception.id));
      if (cancelled) {
        await this.googleCalendar.pushEvent(userId, workspaceId, cancelled.id);
      }
      return;
    }
    await this.googleCalendar.removeEvent(userId, workspaceId, existing);
    await this.db.transaction(async (tx) => {
      await this.relations.deleteTouching(tx, workspaceId, [
        { type: RelationEntityType.EVENT, ids: [existing.id] },
      ]);
      await tx.delete(calendarEvents).where(eq(calendarEvents.id, existing.id));
    });
  }

  private async upsertException(
    db: Pick<NodePgDatabase, "select" | "insert" | "update">,
    workspaceId: string,
    master: CalendarEventRow,
    body: UpdateCalendarEventBody,
  ) {
    const originalStart = new Date(body.originalStart ?? master.startAt);
    const rows = await db
      .select()
      .from(calendarEvents)
      .where(
        and(
          eq(calendarEvents.workspaceId, workspaceId),
          eq(calendarEvents.seriesEventId, master.id),
        ),
      );
    const existing = rows.find(
      (row) => row.originalStartAt?.getTime() === originalStart.getTime(),
    );
    const duration = master.endAt.getTime() - master.startAt.getTime();
    const start = body.start ? new Date(body.start) : originalStart;
    const end = body.end
      ? new Date(body.end)
      : new Date(start.getTime() + duration);
    const now = new Date();
    const values = {
      title: body.title ?? existing?.title ?? master.title,
      startAt: start,
      endAt: end,
      allDay: body.allDay ?? existing?.allDay ?? master.allDay,
      timeZone: body.timeZone ?? existing?.timeZone ?? master.timeZone,
      description:
        body.description ?? existing?.description ?? master.description,
      spaceId:
        body.spaceId === undefined
          ? (existing?.spaceId ?? master.spaceId)
          : body.spaceId,
      participants:
        body.participants ?? existing?.participants ?? master.participants,
      rsvpStatus:
        body.rsvpStatus === undefined
          ? (existing?.rsvpStatus ?? master.rsvpStatus)
          : body.rsvpStatus,
      originalStartAt: originalStart,
      updatedAt: now,
    };
    if (existing) {
      await db
        .update(calendarEvents)
        .set(values)
        .where(eq(calendarEvents.id, existing.id));
      const [updated] = await db
        .select()
        .from(calendarEvents)
        .where(eq(calendarEvents.id, existing.id));
      if (!updated) throw new NotFoundException("Calendar event");
      return updated;
    }
    const id = randomUUID();
    const [created] = await db
      .insert(calendarEvents)
      .values({
        id,
        workspaceId,
        seriesEventId: master.id,
        recurrence: null,
        rawRrule: null,
        organizerSelf: master.organizerSelf,
        cancelled: false,
        createdAt: now,
        ...values,
      })
      .returning();
    if (!created) throw new NotFoundException("Calendar event");
    return created;
  }

  private assertWritable(
    existing: CalendarEventRow,
    body: UpdateCalendarEventBody,
  ) {
    if (existing.organizerSelf) return;
    const locked = [
      body.title,
      body.start,
      body.end,
      body.allDay,
      body.timeZone,
      body.recurrence,
      body.description,
      body.taskScope,
      body.participants,
    ];
    if (locked.some((value) => value !== undefined)) {
      throw new BadRequestException("This event can only be RSVP'd");
    }
  }

  private async require(workspaceId: string, eventId: string) {
    const [row] = await this.db
      .select()
      .from(calendarEvents)
      .where(
        and(
          eq(calendarEvents.id, eventId),
          eq(calendarEvents.workspaceId, workspaceId),
        ),
      );
    if (!row) throw new NotFoundException("Calendar event");
    return row;
  }

  /** An event's Task scope, in the order it was sent. */
  private async scopeOf(eventId: string): Promise<string[]> {
    return (await this.scopesOf([eventId])).get(eventId) ?? [];
  }

  private async scopesOf(eventIds: string[]) {
    const scopes = new Map<string, string[]>();
    if (eventIds.length === 0) return scopes;
    const rows = await this.db
      .select({
        eventId: calendarEventTasks.eventId,
        taskId: calendarEventTasks.taskId,
      })
      .from(calendarEventTasks)
      .where(inArray(calendarEventTasks.eventId, eventIds))
      .orderBy(asc(calendarEventTasks.position));
    for (const row of rows) {
      const current = scopes.get(row.eventId) ?? [];
      current.push(row.taskId);
      scopes.set(row.eventId, current);
    }
    return scopes;
  }

  private async requireSpace(workspaceId: string, spaceId: string) {
    const [space] = await this.db
      .select({ id: spaces.id })
      .from(spaces)
      .where(and(eq(spaces.id, spaceId), eq(spaces.workspaceId, workspaceId)))
      .limit(1);
    if (!space) throw new NotFoundException("Space");
  }
}

function isSeriesMaster(row: CalendarEventRow): boolean {
  return !row.seriesEventId && (row.recurrence != null || row.rawRrule != null);
}

/** Replaces an event's scope; `position` keeps the order the client sent. */
async function writeEventScope(
  tx: Pick<NodePgDatabase, "delete" | "insert">,
  eventId: string,
  taskIds: string[],
) {
  await tx
    .delete(calendarEventTasks)
    .where(eq(calendarEventTasks.eventId, eventId));
  if (taskIds.length === 0) return;
  await tx
    .insert(calendarEventTasks)
    .values(taskIds.map((taskId, position) => ({ eventId, taskId, position })));
}
