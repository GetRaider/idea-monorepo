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
  sql,
} from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { randomUUID } from "crypto";
import {
  RelationEntityType,
  applyScopeEdit,
  expandRecurrenceStarts,
  formatWallDate,
  zonedLocalDateTime,
} from "@repo/api/todex";
import type {
  AutoscaleMode,
  CalendarTaskLink,
  CreateCalendarEventBody,
  DeleteCalendarEventQuery,
  ListCalendarEventsQuery,
  UpdateCalendarEventBody,
} from "@repo/api/todex";

import { mapCalendarEvent } from "../../db/mappers";
import {
  calendarEvents,
  calendarEventTasks,
  spaces,
  tasks,
} from "../../db/schema";
import type { CalendarEventRow } from "../../db/schema";
import { DRIZZLE_DB } from "../../db/tokens";
import { RelationsService } from "../relations/relations.service";
import {
  alignTaskSlots,
  assertTaskScope,
  assertTimedEventRange,
  lockWorkspaceTasks,
  scopeSlotWindow,
} from "./calendar-scope";
import { GoogleCalendarService } from "./google-calendar.service";
import { loadTaskLinks } from "./calendar-task-links";

@Injectable()
export class CalendarEventsService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: NodePgDatabase,
    private readonly googleCalendar: GoogleCalendarService,
    private readonly relations: RelationsService,
  ) {}

  /** Every task linked to a live event's scope, across all dates, oldest first. */
  async taskLinks(workspaceId: string): Promise<CalendarTaskLink[]> {
    return loadTaskLinks(this.db, workspaceId);
  }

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
        autoscaleMode: body.autoscaleMode ?? null,
        bufferBeforeMinutes: body.bufferBeforeMinutes ?? 0,
        bufferAfterMinutes: body.bufferAfterMinutes ?? 0,
        organizerSelf: true,
        createdAt: now,
        updatedAt: now,
      });
      await writeEventScope(tx, id, taskScope);
    });
    await this.googleCalendar.pushEvent(userId, workspaceId, id);
    await this.syncScopedTasks(workspaceId, userId, id, []);
    return this.get(workspaceId, id);
  }

  /**
   * Edited occurrences keep their own task scope, so a series-wide scope change
   * reaches them too: what it added or removed, from the chosen day (or today,
   * for all events) on. Past occurrences keep their tasks.
   */
  private async spreadScopeEdit(
    userId: string,
    workspaceId: string,
    master: CalendarEventRow,
    body: UpdateCalendarEventBody,
    guests: { notify: boolean },
    /** The master's scope as it was before this update wrote the new one. */
    before: string[],
  ) {
    const after = body.taskScope ?? before;
    const timeZone = master.recurrence?.timeZone ?? master.timeZone;
    const today = zonedLocalDateTime(
      formatWallDate(new Date(), timeZone),
      "00:00",
      timeZone,
    );
    const from =
      body.scope === "following" && body.originalStart
        ? new Date(body.originalStart)
        : today;
    const exceptions = await this.db
      .select()
      .from(calendarEvents)
      .where(
        and(
          eq(calendarEvents.workspaceId, workspaceId),
          eq(calendarEvents.seriesEventId, master.id),
          eq(calendarEvents.cancelled, false),
          gte(calendarEvents.originalStartAt, from),
        ),
      );
    const scopes = await this.scopesOf(exceptions.map((row) => row.id));
    for (const exception of exceptions) {
      const current = scopes.get(exception.id) ?? [];
      const next = applyScopeEdit(current, before, after);
      if (next.join(",") === current.join(",")) continue;
      await this.db.transaction(async (tx) => {
        await writeEventScope(tx, exception.id, next);
        await tx
          .update(calendarEvents)
          .set({ updatedAt: new Date() })
          .where(eq(calendarEvents.id, exception.id));
      });
      // Task times follow the series (its own sync ran); only Google updates here.
      await this.googleCalendar.pushEvent(
        userId,
        workspaceId,
        exception.id,
        guests,
      );
    }
  }

  /** Moves every linked open task onto its event's time; later events win. */
  async alignLinkedTasks(workspaceId: string) {
    const rows = await this.db
      .select()
      .from(calendarEvents)
      .where(
        and(
          eq(calendarEvents.workspaceId, workspaceId),
          eq(calendarEvents.cancelled, false),
          sql`exists (select 1 from ${calendarEventTasks} where ${calendarEventTasks.eventId} = ${calendarEvents.id})`,
        ),
      )
      .orderBy(asc(calendarEvents.startAt));
    const now = new Date();
    const scopes = await this.scopesOf(rows.map((row) => row.id));
    for (const row of rows) {
      const window = scopeSlotWindow(row, now);
      if (!window) continue;
      const movable = await this.movableScopeTasks(
        workspaceId,
        scopes.get(row.id) ?? [],
        Boolean(row.recurrence || row.rawRrule),
      );
      if (movable.length > 0) {
        await alignTaskSlots(this.db, workspaceId, movable, window, now);
      }
    }
  }

  /**
   * Open tasks that should take the event's time. A repeating task on a
   * repeating event already follows it through its own series.
   */
  private async movableScopeTasks(
    workspaceId: string,
    taskIds: string[],
    eventRepeats: boolean,
  ) {
    if (taskIds.length === 0) return [];
    const rows = await this.db
      .select({
        id: tasks.id,
        status: tasks.status,
        recurrence: tasks.recurrence,
      })
      .from(tasks)
      .where(
        and(eq(tasks.workspaceId, workspaceId), inArray(tasks.id, taskIds)),
      );
    return rows
      .filter(
        (row) =>
          row.status !== "done" &&
          row.status !== "cancelled" &&
          !(eventRepeats && row.recurrence),
      )
      .map((row) => row.id);
  }

  /**
   * Linked tasks follow their event: their schedule moves to its time, and their own
   * Google mirrors go (or come back, for tasks taken off the scope).
   */
  private async syncScopedTasks(
    workspaceId: string,
    userId: string,
    eventId: string,
    previousScope: string[],
  ) {
    const row = await this.require(workspaceId, eventId);
    const scope = row.cancelled ? [] : await this.scopeOf(row.id);
    const now = new Date();
    const window = scopeSlotWindow(row, now);
    const movable = await this.movableScopeTasks(
      workspaceId,
      scope,
      Boolean(row.recurrence || row.rawRrule),
    );
    if (window && movable.length > 0) {
      await alignTaskSlots(this.db, workspaceId, movable, window, now);
    }
    for (const taskId of new Set([...previousScope, ...scope])) {
      await this.googleCalendar.pushTask(userId, workspaceId, taskId, {
        withEvents: false,
      });
    }
    this.refreshUpcoming(userId, workspaceId, [...previousScope, ...scope]);
  }

  /** A repeating event that lists a task also stands for that task's coming dates. */
  private refreshUpcoming(
    userId: string,
    workspaceId: string,
    taskIds: string[],
  ) {
    if (taskIds.length === 0) return;
    void this.googleCalendar.syncUpcoming(userId, workspaceId);
  }

  async update(
    workspaceId: string,
    userId: string,
    eventId: string,
    body: UpdateCalendarEventBody,
  ) {
    const existing = await this.require(workspaceId, eventId);
    this.assertWritable(existing, body);
    const guests = {
      notify: body.notifyGuests === true,
      ...(body.spaceId === null && existing.spaceId !== null
        ? { leftSpace: true }
        : {}),
    };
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
    const existingScope = await this.scopeOf(existing.id);
    const nextScope = body.taskScope ?? existingScope;
    if (
      body.scope === "following" &&
      isSeriesMaster(existing) &&
      body.originalStart &&
      new Date(body.originalStart).getTime() > existing.startAt.getTime()
    ) {
      return this.splitSeries(workspaceId, userId, existing, body);
    }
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
        return this.upsertException(tx, workspaceId, existing, body, nextScope);
      });
      await this.googleCalendar.pushEvent(
        userId,
        workspaceId,
        existing.id,
        guests,
      );
      await this.googleCalendar.pushEvent(
        userId,
        workspaceId,
        exception.id,
        guests,
      );
      await this.syncScopedTasks(
        workspaceId,
        userId,
        exception.id,
        existingScope,
      );
      return mapCalendarEvent(exception, await this.scopeOf(exception.id));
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
          ...(body.participants !== undefined
            ? { participants: body.participants }
            : {}),
          ...(body.rsvpStatus !== undefined
            ? { rsvpStatus: body.rsvpStatus }
            : {}),
          ...(body.spaceId !== undefined ? { spaceId: body.spaceId } : {}),
          ...(body.bufferBeforeMinutes !== undefined
            ? { bufferBeforeMinutes: body.bufferBeforeMinutes }
            : {}),
          ...(body.bufferAfterMinutes !== undefined
            ? { bufferAfterMinutes: body.bufferAfterMinutes }
            : {}),
          ...modeChange(
            body,
            existing.seriesEventId !== null &&
              movedFrom(existing, nextStart, nextEnd),
          ),
          updatedAt: now,
        })
        .where(eq(calendarEvents.id, existing.id));
      if (body.taskScope !== undefined) {
        await writeEventScope(tx, existing.id, body.taskScope);
      }
    });
    await this.googleCalendar.pushEvent(
      userId,
      workspaceId,
      existing.id,
      guests,
    );
    await this.syncScopedTasks(workspaceId, userId, existing.id, existingScope);
    if (body.taskScope !== undefined && isSeriesMaster(existing)) {
      await this.spreadScopeEdit(
        userId,
        workspaceId,
        existing,
        body,
        guests,
        existingScope,
      );
    }
    return this.get(workspaceId, existing.id);
  }

  async remove(
    workspaceId: string,
    userId: string,
    eventId: string,
    query: DeleteCalendarEventQuery,
  ) {
    const existing = await this.require(workspaceId, eventId);
    const existingScope = await this.scopeOf(existing.id);
    const guests = { notify: query.notifyGuests === true };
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
        existingScope,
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
        await this.googleCalendar.pushEvent(
          userId,
          workspaceId,
          cancelled.id,
          guests,
        );
      }
      return;
    }
    await this.googleCalendar.removeEvent(
      userId,
      workspaceId,
      existing,
      guests,
    );
    await this.db.transaction(async (tx) => {
      await this.relations.deleteTouching(tx, workspaceId, [
        { type: RelationEntityType.EVENT, ids: [existing.id] },
      ]);
      await tx.delete(calendarEvents).where(eq(calendarEvents.id, existing.id));
    });
    // Its tasks are on their own again, so they get their Google mirrors back.
    for (const taskId of existingScope) {
      await this.googleCalendar.pushTask(userId, workspaceId, taskId);
    }
    this.refreshUpcoming(userId, workspaceId, existingScope);
  }

  /**
   * "This and following": the series ends the day before `originalStart` and a
   * new series starts there with the change. Edited occurrences from that day
   * on belonged to the old series and are removed.
   */
  private async splitSeries(
    workspaceId: string,
    userId: string,
    master: CalendarEventRow,
    body: UpdateCalendarEventBody,
  ) {
    const rule = master.recurrence;
    if (!rule) {
      throw new BadRequestException(
        "This repeating event can only be changed as a whole",
      );
    }
    const splitAt = new Date(body.originalStart ?? master.startAt);
    const firstDay = formatWallDate(splitAt, rule.timeZone);
    const lastDay = new Date(`${firstDay}T00:00:00.000Z`);
    lastDay.setUTCDate(lastDay.getUTCDate() - 1);
    let end = rule.end;
    if (rule.end.type === "count") {
      const before = expandRecurrenceStarts({
        start: master.startAt,
        rule,
        rangeStart: master.startAt,
        rangeEnd: splitAt,
      }).length;
      const count = rule.end.count - before;
      if (count < 1) throw new BadRequestException("The series has ended");
      end = { type: "count", count };
    }
    const duration = master.endAt.getTime() - master.startAt.getTime();
    const start = body.start ? new Date(body.start) : splitAt;
    const finish = body.end
      ? new Date(body.end)
      : new Date(start.getTime() + duration);
    const allDay = body.allDay ?? master.allDay;
    assertTimedEventRange({ allDay, start, end: finish });
    const spaceId = body.spaceId === undefined ? master.spaceId : body.spaceId;
    if (body.spaceId) await this.requireSpace(workspaceId, body.spaceId);
    const masterScope = await this.scopeOf(master.id);
    const taskScope = body.taskScope ?? masterScope;
    const now = new Date();
    const id = randomUUID();
    await this.db.transaction(async (tx) => {
      const locked = await lockWorkspaceTasks(tx, workspaceId, taskScope);
      assertTaskScope({ spaceId, taskIds: taskScope, tasks: locked });
      await tx
        .update(calendarEvents)
        .set({
          recurrence: {
            ...rule,
            end: { type: "until", until: lastDay.toISOString().slice(0, 10) },
          },
          updatedAt: now,
        })
        .where(eq(calendarEvents.id, master.id));
      await tx
        .delete(calendarEvents)
        .where(
          and(
            eq(calendarEvents.seriesEventId, master.id),
            gte(calendarEvents.originalStartAt, splitAt),
          ),
        );
      await tx.insert(calendarEvents).values({
        id,
        workspaceId,
        title: body.title ?? master.title,
        startAt: start,
        endAt: finish,
        allDay,
        timeZone: body.timeZone ?? master.timeZone,
        recurrence: { ...(body.recurrence ?? rule), end },
        description: body.description ?? master.description,
        spaceId,
        participants: body.participants ?? master.participants,
        rsvpStatus:
          body.rsvpStatus === undefined ? master.rsvpStatus : body.rsvpStatus,
        autoscaleMode:
          body.autoscaleMode === undefined
            ? master.autoscaleMode
            : body.autoscaleMode,
        bufferBeforeMinutes:
          body.bufferBeforeMinutes ?? master.bufferBeforeMinutes,
        bufferAfterMinutes:
          body.bufferAfterMinutes ?? master.bufferAfterMinutes,
        organizerSelf: true,
        createdAt: now,
        updatedAt: now,
      });
      await writeEventScope(tx, id, taskScope);
    });
    const guests = { notify: body.notifyGuests === true };
    await this.googleCalendar.pushEvent(userId, workspaceId, master.id, guests);
    await this.googleCalendar.pushEvent(userId, workspaceId, id, guests);
    await this.syncScopedTasks(workspaceId, userId, id, masterScope);
    return this.get(workspaceId, id);
  }

  private async upsertException(
    db: Pick<NodePgDatabase, "select" | "insert" | "update" | "delete">,
    workspaceId: string,
    master: CalendarEventRow,
    body: UpdateCalendarEventBody,
    /** The scope the exception takes; an exception keeps its own. */
    scope: string[],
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
    const current = existing ?? {
      startAt: originalStart,
      endAt: new Date(originalStart.getTime() + duration),
    };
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
      autoscaleMode: existing?.autoscaleMode ?? null,
      bufferBeforeMinutes:
        body.bufferBeforeMinutes ??
        existing?.bufferBeforeMinutes ??
        master.bufferBeforeMinutes,
      bufferAfterMinutes:
        body.bufferAfterMinutes ??
        existing?.bufferAfterMinutes ??
        master.bufferAfterMinutes,
      ...modeChange(body, movedFrom(current, start, end)),
      updatedAt: now,
    };
    if (existing) {
      await db
        .update(calendarEvents)
        .set(values)
        .where(eq(calendarEvents.id, existing.id));
      await writeEventScope(db, existing.id, scope);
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
    await writeEventScope(db, created.id, scope);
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

  /** An event's task scope, in the order it was sent. */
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

  private async requireSpace(workspaceId: string, spaceId: string) {
    const [space] = await this.db
      .select({ id: spaces.id })
      .from(spaces)
      .where(and(eq(spaces.id, spaceId), eq(spaces.workspaceId, workspaceId)))
      .limit(1);
    if (!space) throw new NotFoundException("Space");
  }
}

/** A hand-moved occurrence locks itself, unless the edit sets a mode of its own. */
function modeChange(
  body: UpdateCalendarEventBody,
  moved: boolean,
): { autoscaleMode?: AutoscaleMode | null } {
  if (body.autoscaleMode !== undefined)
    return { autoscaleMode: body.autoscaleMode };
  return moved ? { autoscaleMode: "locked" } : {};
}

function movedFrom(
  current: { startAt: Date; endAt: Date },
  start: Date,
  end: Date,
) {
  return (
    current.startAt.getTime() !== start.getTime() ||
    current.endAt.getTime() !== end.getTime()
  );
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
