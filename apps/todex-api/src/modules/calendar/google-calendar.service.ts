import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
} from "@nestjs/common";
import { httpClient } from "@repo/api/helpers";
import { and, asc, eq, gt, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import {
  formatGoogleTaskDescription,
  TaskStatus,
  type GooglePullResult,
} from "@repo/api/todex";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { randomUUID } from "crypto";

import { auth } from "../../auth";
import { accounts, users } from "../../db/auth-schema";
import { mapCalendarEvent } from "../../db/mappers";
import {
  calendarEvents,
  calendarEventTasks,
  googleCalendarIntegrations,
  spaces,
  taskScheduleSlots,
  tasks,
} from "../../db/schema";
import type { CalendarEventRow } from "../../db/schema";
import { DRIZZLE_DB } from "../../db/tokens";
import { MIN_TIMED_SLOT_MINUTES } from "../tasks/task-slots";
import { loadTaskLinks } from "./calendar-task-links";
import {
  googleCalendarRequest,
  googleColorId,
  googleEventBody,
  googleEventDetails,
  googleScopeTasks,
  googleInstanceId,
  googleTaskTimes,
  toGoogleRsvp,
  readGoogleEvent,
  readTaskMirror,
  sameTimes,
  type GoogleCalendarApiEvent,
  type GoogleEventDraft,
  type TaskMirror,
  type TaskSlotTimes,
} from "./google-calendar.map";
import {
  eventsOfNewTasks,
  loadUpcomingRepeats,
  planUpcomingRepeats,
  upcomingProperties,
} from "./google-upcoming-repeats";

const TASK_MIRROR_KIND = "task";
/** A manual sync re-mirrors tasks scheduled from a week ago onward. */
const TASK_SYNC_PAST_MS = 7 * 24 * 60 * 60 * 1000;

/** How often background pulls also bring the upcoming repeats up to date. */
const UPCOMING_REFRESH_MS = 15 * 60 * 1000;

const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events";

@Injectable()
export class GoogleCalendarService {
  private readonly logger = new Logger(GoogleCalendarService.name);
  /** Users with a background pull in flight on this instance. */
  private readonly pulling = new Set<string>();
  /** Users whose connect/sync mirror is still pushing to Google. */
  private readonly syncing = new Set<string>();
  /** Google account address per user, read once from the primary calendar. */
  private readonly googleEmails = new Map<string, string>();

  /** The last upcoming-repeats pass per user and workspace; the next one waits for it. */
  private readonly upcomingRuns = new Map<
    string,
    { startedAt: number; done: Promise<void> }
  >();

  constructor(@Inject(DRIZZLE_DB) private readonly db: NodePgDatabase) {}

  async status(userId: string) {
    const [integration] = await this.db
      .select()
      .from(googleCalendarIntegrations)
      .where(eq(googleCalendarIntegrations.userId, userId));
    const account = await this.googleAccount(userId);
    return {
      connected: Boolean(account?.refreshToken || account?.accessToken),
      enabled: integration?.enabled ?? false,
      calendarId: integration?.calendarId ?? "primary",
      lastSyncAt: integration?.lastSyncAt?.toISOString() ?? null,
      lastError: integration?.lastError ?? null,
      needsConsent: !hasCalendarScope(account?.scope ?? null),
    };
  }

  async disconnect(userId: string) {
    try {
      const token = await this.accessToken(userId);
      const response = await httpClient.post({
        url: "https://oauth2.googleapis.com/revoke",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token }).toString(),
      });
      if (response.status >= 400) {
        this.logger.warn(`Google revoke failed (${response.status})`);
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Google revoke failed";
      this.logger.warn(message);
    }
    await this.db
      .update(accounts)
      .set({
        accessToken: null,
        refreshToken: null,
        accessTokenExpiresAt: null,
        scope: null,
        updatedAt: new Date(),
      })
      .where(
        and(eq(accounts.userId, userId), eq(accounts.providerId, "google")),
      );
    await this.db
      .update(googleCalendarIntegrations)
      .set({ enabled: false, syncToken: null, updatedAt: new Date() })
      .where(eq(googleCalendarIntegrations.userId, userId));
    return this.status(userId);
  }

  async sync(userId: string, workspaceId: string) {
    if (this.syncing.has(userId)) return this.status(userId);
    const account = await this.googleAccount(userId);
    if (!account) throw new BadRequestException("Sign in with Google first");
    if (!hasCalendarScope(account.scope)) {
      throw new ForbiddenException("Reconnect Google to allow calendar access");
    }
    const integration = await this.ensureIntegration(userId);
    this.syncing.add(userId);
    let handedOff = false;
    try {
      const token = await this.accessToken(userId);
      const email = await this.selfEmail(userId, token);
      await this.pullChanges(
        token,
        integration.calendarId,
        integration.syncToken,
        userId,
        workspaceId,
      );
      handedOff = true;
      void this.mirrorToGoogle(
        token,
        integration.calendarId,
        email,
        workspaceId,
        userId,
      );
      return await this.status(userId);
    } catch (error) {
      if (!handedOff) this.syncing.delete(userId);
      const message =
        error instanceof Error ? error.message : "Google sync failed";
      await this.db
        .update(googleCalendarIntegrations)
        .set({ lastError: message, updatedAt: new Date() })
        .where(eq(googleCalendarIntegrations.userId, userId));
      if (
        error instanceof ForbiddenException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      this.logger.error(message);
      throw new BadRequestException(message);
    }
  }

  private async mirrorToGoogle(
    token: string,
    calendarId: string,
    email: string,
    workspaceId: string,
    userId: string,
  ) {
    try {
      await this.pushUnlinked(token, calendarId, email, workspaceId);
      await this.refreshOwnEvents(token, calendarId, email, workspaceId);
      await this.syncUpcoming(userId, workspaceId);
      await this.pushScheduledTasks(token, calendarId, workspaceId);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Google sync failed";
      this.logger.warn(message);
      await this.db
        .update(googleCalendarIntegrations)
        .set({ lastError: message, updatedAt: new Date() })
        .where(eq(googleCalendarIntegrations.userId, userId));
    } finally {
      this.syncing.delete(userId);
    }
  }

  /**
   * Background pull for polling clients: only Google's changes since the last sync
   * token. Now and then it also brings the upcoming repeats up to date. It never throws, and a pull already running for the
   * user answers the overlapping call with no changes.
   */
  async pull(userId: string, workspaceId: string): Promise<GooglePullResult> {
    if (this.pulling.has(userId)) return { changed: 0 };
    this.pulling.add(userId);
    try {
      const status = await this.status(userId);
      if (!status.enabled || status.needsConsent) return { changed: 0 };
      const account = await this.googleAccount(userId);
      if (!account || !hasCalendarScope(account.scope)) return { changed: 0 };
      const token = await this.accessToken(userId);
      const integration = await this.ensureIntegration(userId);
      const changed = await this.pullChanges(
        token,
        integration.calendarId,
        integration.syncToken,
        userId,
        workspaceId,
      );
      const lastRun = this.upcomingRuns.get(`${userId}:${workspaceId}`);
      if (!lastRun || lastRun.startedAt < Date.now() - UPCOMING_REFRESH_MS) {
        void this.syncUpcoming(userId, workspaceId);
      }
      return { changed };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Google pull failed";
      this.logger.warn(message);
      await this.db
        .update(googleCalendarIntegrations)
        .set({ lastError: message, updatedAt: new Date() })
        .where(eq(googleCalendarIntegrations.userId, userId));
      return { changed: 0 };
    } finally {
      this.pulling.delete(userId);
    }
  }

  /** Pushes several events in order; one failure fails the batch so the queue retries it. */
  async pushEvents(userId: string, workspaceId: string, eventIds: string[]) {
    for (const eventId of eventIds) {
      await this.pushEvent(userId, workspaceId, eventId);
    }
  }

  /** `notify` emails the guests about the change; by default Google sends nothing. */
  async pushEvent(
    userId: string,
    workspaceId: string,
    eventId: string,
    options: EventPush = {},
  ) {
    const status = await this.status(userId);
    if (!status.enabled || status.needsConsent) return;
    const [row] = await this.db
      .select()
      .from(calendarEvents)
      .where(
        and(
          eq(calendarEvents.id, eventId),
          eq(calendarEvents.workspaceId, workspaceId),
        ),
      );
    if (!row) return;
    try {
      const account = await this.googleAccount(userId);
      if (!account) return;
      const token = await this.accessToken(userId);
      const email = await this.selfEmail(userId, token);
      const integration = await this.ensureIntegration(userId);
      await this.pushRow(
        token,
        integration.calendarId,
        email,
        workspaceId,
        row,
        options,
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Google push failed";
      this.logger.warn(message);
      await this.db
        .update(googleCalendarIntegrations)
        .set({ lastError: message, updatedAt: new Date() })
        .where(eq(googleCalendarIntegrations.userId, userId));
    }
  }

  private async pullChanges(
    accessToken: string,
    calendarId: string,
    syncToken: string | null,
    userId: string,
    workspaceId: string,
  ) {
    const collected: GoogleCalendarApiEvent[] = [];
    let pageToken: string | undefined;
    let nextSyncToken: string | null = null;
    let timeZone = "UTC";
    do {
      const query: Record<string, string> = {
        singleEvents: "false",
        showDeleted: "true",
        maxResults: "250",
      };
      if (pageToken) query.pageToken = pageToken;
      else if (syncToken) query.syncToken = syncToken;
      const response = await googleCalendarRequest<{
        items?: GoogleCalendarApiEvent[];
        nextPageToken?: string;
        nextSyncToken?: string;
        timeZone?: string;
      }>({
        method: "get",
        accessToken,
        path: `/calendars/${encodeURIComponent(calendarId)}/events`,
        query,
      });
      if (response.status === 410 && syncToken) {
        return this.pullChanges(
          accessToken,
          calendarId,
          null,
          userId,
          workspaceId,
        );
      }
      if (response.status >= 400) {
        throw new BadRequestException(
          googleError(response.data, response.status),
        );
      }
      collected.push(...(response.data.items ?? []));
      pageToken = response.data.nextPageToken;
      timeZone = response.data.timeZone ?? timeZone;
      if (response.data.nextSyncToken)
        nextSyncToken = response.data.nextSyncToken;
    } while (pageToken);

    const drafts = collected
      // Task mirrors belong to tasks and never become events.
      .filter((item) => !isTaskMirror(item))
      .map(readGoogleEvent)
      .filter((draft): draft is GoogleEventDraft => draft != null);
    const masters = drafts.filter((draft) => !draft.recurringEventId);
    const exceptions = drafts.filter((draft) => draft.recurringEventId);
    for (const draft of masters) {
      await this.applyDraft(workspaceId, draft, null);
    }
    for (const draft of exceptions) {
      const master = await this.findByGoogleId(
        workspaceId,
        draft.recurringEventId!,
      );
      await this.applyDraft(workspaceId, draft, master?.id ?? null);
    }
    const movedTaskIds = await this.pullMovedMirrors(
      accessToken,
      calendarId,
      workspaceId,
      collected.filter(isTaskMirror),
      timeZone,
    );
    await this.db
      .update(googleCalendarIntegrations)
      .set({
        syncToken: nextSyncToken,
        lastSyncAt: new Date(),
        lastError: null,
        enabled: true,
        updatedAt: new Date(),
      })
      .where(eq(googleCalendarIntegrations.userId, userId));
    return drafts.length + movedTaskIds.length;
  }

  /** Syncs the tasks whose mirrors stand elsewhere than where Todex put them. */
  private async pullMovedMirrors(
    accessToken: string,
    calendarId: string,
    workspaceId: string,
    items: GoogleCalendarApiEvent[],
    timeZone: string,
  ) {
    const since = new Date(Date.now() - TASK_SYNC_PAST_MS);
    const taskIds = new Set(
      items
        .filter((item) => item.status !== "cancelled")
        .map((item) => readTaskMirror(item, timeZone))
        .filter((mirror): mirror is TaskMirror => mirror !== null)
        .filter((mirror) =>
          mirror.pushed
            ? !sameTimes(mirror, mirror.pushed)
            : mirror.endAt > since,
        )
        .map((mirror) => mirror.taskId),
    );
    const moved: string[] = [];
    for (const taskId of taskIds) {
      try {
        const changed = await this.syncTaskMirrors(
          accessToken,
          calendarId,
          workspaceId,
          taskId,
        );
        if (changed) moved.push(taskId);
      } catch (error) {
        this.logger.warn(
          `Skipped the moved task ${taskId}: ${error instanceof Error ? error.message : error}`,
        );
      }
    }
    return moved;
  }

  private async applyDraft(
    workspaceId: string,
    draft: GoogleEventDraft,
    seriesEventId: string | null,
  ) {
    if (draft.cancelled) {
      await this.db
        .delete(calendarEvents)
        .where(
          and(
            eq(calendarEvents.workspaceId, workspaceId),
            eq(calendarEvents.googleEventId, draft.googleEventId),
          ),
        );
      return;
    }
    const existing =
      (await this.findByGoogleId(workspaceId, draft.googleEventId)) ??
      (!draft.recurringEventId && draft.todexEventId
        ? await this.findById(workspaceId, draft.todexEventId)
        : undefined);
    if (
      existing?.googleEventId &&
      existing.updatedAt.getTime() > draft.updated.getTime() + 2000
    ) {
      return;
    }
    const taskScope = await this.resolveTaskScope(workspaceId, draft);
    const now = new Date();
    const values = {
      title: draft.title,
      startAt: draft.start,
      endAt: draft.end,
      allDay: draft.allDay,
      timeZone: draft.timeZone,
      recurrence: draft.recurringEventId ? null : draft.recurrence,
      rawRrule: draft.recurringEventId ? null : draft.rawRrule,
      description: draft.description,
      meetingUrl: draft.meetingUrl,
      participants: draft.participants,
      rsvpStatus: draft.rsvpStatus,
      googleEventId: draft.googleEventId,
      googleEtag: draft.etag,
      googleUpdatedAt: draft.updated,
      organizerSelf: draft.organizerSelf,
      seriesEventId,
      originalStartAt: draft.originalStart,
      cancelled: false,
      updatedAt: now,
    };
    if (existing) {
      await this.db
        .update(calendarEvents)
        .set(values)
        .where(eq(calendarEvents.id, existing.id));
      await this.writeScope(existing.id, taskScope);
      return;
    }
    const id = randomUUID();
    await this.db.insert(calendarEvents).values({
      id,
      workspaceId,
      createdAt: now,
      ...values,
    });
    await this.writeScope(id, taskScope);
  }

  /**
   * Syncs a task's own mirrors and, unless the caller is that event's save
   * already pushing it, the events whose scope lists the task.
   */
  async pushTask(
    userId: string,
    workspaceId: string,
    taskId: string,
    options: { withEvents?: boolean } = {},
  ) {
    try {
      const status = await this.status(userId);
      if (!status.enabled || status.needsConsent) return;
      const account = await this.googleAccount(userId);
      if (!account) return;
      const token = await this.accessToken(userId);
      const integration = await this.ensureIntegration(userId);
      await this.syncTaskMirrors(
        token,
        integration.calendarId,
        workspaceId,
        taskId,
      );
      // Events listing the task show its status and estimate, so they follow too.
      if (options.withEvents === false) return;
      const email = await this.selfEmail(userId, token);
      for (const row of await this.ownEventsWithTask(workspaceId, taskId)) {
        await this.pushRow(
          token,
          integration.calendarId,
          email,
          workspaceId,
          row,
        );
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Google task push failed";
      this.logger.warn(message);
    }
  }

  /**
   * One after the other, so a long series stays within Google's rate limit. The
   * upcoming repeats go first: a repeat that became a task hands over its event.
   */
  async pushTasks(userId: string, workspaceId: string, taskIds: string[]) {
    await this.syncUpcoming(userId, workspaceId);
    for (const taskId of taskIds) {
      await this.pushTask(userId, workspaceId, taskId);
    }
  }

  /** Keeps the repeats of the next days in Google. It never throws. */
  async syncUpcoming(userId: string, workspaceId: string) {
    const key = `${userId}:${workspaceId}`;
    const previous = this.upcomingRuns.get(key)?.done ?? Promise.resolve();
    const done = previous.then(() =>
      this.writeUpcoming(userId, workspaceId).catch((error: unknown) => {
        this.logger.warn(
          error instanceof Error ? error.message : "Google repeats push failed",
        );
      }),
    );
    this.upcomingRuns.set(key, { startedAt: Date.now(), done });
    await done;
  }

  private async writeUpcoming(userId: string, workspaceId: string) {
    const status = await this.status(userId);
    if (!status.enabled || status.needsConsent) return;
    const account = await this.googleAccount(userId);
    if (!account) return;
    const accessToken = await this.accessToken(userId);
    const { calendarId } = await this.ensureIntegration(userId);
    const wanted = await loadUpcomingRepeats(this.db, workspaceId);
    const { items, timeZone } = await this.listMirrors(
      accessToken,
      calendarId,
      { privateExtendedProperty: `todexUpcoming=${workspaceId}` },
    );
    const { writes, extra } = planUpcomingRepeats(wanted, items, timeZone);
    const eventsByTask = await eventsOfNewTasks(this.db, workspaceId, extra);
    for (const [taskId, events] of eventsByTask) {
      await this.syncTaskMirrors(
        accessToken,
        calendarId,
        workspaceId,
        taskId,
        events,
      );
    }
    const handedOver = new Set([...eventsByTask.values()].flat());
    for (const event of extra) {
      if (handedOver.has(event) || !event.id) continue;
      await this.removeGoogle(accessToken, calendarId, event.id);
    }
    const eventsPath = `/calendars/${encodeURIComponent(calendarId)}/events`;
    for (const { slot, eventId } of writes) {
      const response = await googleCalendarRequest<GoogleCalendarApiEvent>({
        method: eventId ? "patch" : "post",
        accessToken,
        path: eventId
          ? `${eventsPath}/${encodeURIComponent(eventId)}`
          : eventsPath,
        query: { sendUpdates: "none" },
        body: {
          summary: slot.summary,
          description: slot.description,
          colorId: slot.colorId,
          ...googleTaskTimes(slot, timeZone),
          extendedProperties: {
            private: {
              todexKind: TASK_MIRROR_KIND,
              todexUpcoming: workspaceId,
              ...upcomingProperties(slot),
            },
          },
        },
      });
      if (response.status >= 400) {
        throw new Error(googleError(response.data, response.status));
      }
    }
  }

  private async pushScheduledTasks(
    accessToken: string,
    calendarId: string,
    workspaceId: string,
  ) {
    const rows = await this.db
      .selectDistinct({ taskId: taskScheduleSlots.taskId })
      .from(taskScheduleSlots)
      .where(
        and(
          eq(taskScheduleSlots.workspaceId, workspaceId),
          isNull(taskScheduleSlots.retiredAt),
          gt(taskScheduleSlots.endAt, new Date(Date.now() - TASK_SYNC_PAST_MS)),
        ),
      );
    // Tasks that lost their times still have events in Google to take away.
    const taskIds = new Set([
      ...rows.map((row) => row.taskId),
      ...(await this.mirroredTaskIds(accessToken, calendarId, workspaceId)),
    ]);
    for (const taskId of taskIds) {
      await this.syncTaskMirrors(accessToken, calendarId, workspaceId, taskId);
    }
  }

  /** This workspace's tasks with a recent or coming "[Task]" event in Google. */
  private async mirroredTaskIds(
    accessToken: string,
    calendarId: string,
    workspaceId: string,
  ) {
    const { items } = await this.listMirrors(accessToken, calendarId, {
      privateExtendedProperty: `todexKind=${TASK_MIRROR_KIND}`,
      timeMin: new Date(Date.now() - TASK_SYNC_PAST_MS).toISOString(),
    });
    const mirroredIds = new Set(
      items.flatMap(
        (item) => item.extendedProperties?.private?.todexTaskId ?? [],
      ),
    );
    if (mirroredIds.size === 0) return [];
    const rows = await this.db
      .select({ id: tasks.id })
      .from(tasks)
      .where(
        and(
          eq(tasks.workspaceId, workspaceId),
          inArray(tasks.id, [...mirroredIds]),
        ),
      );
    return rows.map((row) => row.id);
  }

  /** Every page of Todex's own live events that match. */
  private async listMirrors(
    accessToken: string,
    calendarId: string,
    query: Record<string, string>,
  ) {
    const items: GoogleCalendarApiEvent[] = [];
    let timeZone = "UTC";
    let pageToken: string | undefined;
    do {
      const response = await googleCalendarRequest<{
        items?: GoogleCalendarApiEvent[];
        nextPageToken?: string;
        timeZone?: string;
      }>({
        method: "get",
        accessToken,
        path: `/calendars/${encodeURIComponent(calendarId)}/events`,
        query: {
          ...query,
          showDeleted: "false",
          maxResults: "250",
          ...(pageToken ? { pageToken } : {}),
        },
      });
      if (response.status >= 400) {
        throw new Error(googleError(response.data, response.status));
      }
      items.push(
        ...(response.data.items ?? []).filter(
          (item) => item.status !== "cancelled",
        ),
      );
      timeZone = response.data.timeZone ?? timeZone;
      pageToken = response.data.nextPageToken;
    } while (pageToken);
    return { items, timeZone };
  }

  /**
   * Mirrors a task's scheduled slots as "[Task] …" events. Mirrors are found by a
   * private property, so no ids are stored: extra slots are added and extra mirrors
   * deleted. A mirror moved in Google moves its slot first, unless the slot moved in
   * Todex too. `upcoming` are the events the task had as a repeat; it takes them
   * over. Returns whether a slot moved.
   */
  private async syncTaskMirrors(
    accessToken: string,
    calendarId: string,
    workspaceId: string,
    taskId: string,
    upcoming: GoogleCalendarApiEvent[] = [],
  ) {
    const [task] = await this.db
      .select({
        id: tasks.id,
        taskKey: tasks.taskKey,
        summary: tasks.summary,
        description: tasks.description,
        status: tasks.status,
        priority: tasks.priority,
        estimation: tasks.estimationMinutes,
        spaceId: tasks.spaceId,
        updatedAt: tasks.updatedAt,
      })
      .from(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.workspaceId, workspaceId)));
    const slots =
      task &&
      task.status !== TaskStatus.CANCELLED &&
      !(await this.linkedToEvent(workspaceId, taskId))
        ? await this.db
            .select({
              id: taskScheduleSlots.id,
              startAt: taskScheduleSlots.startAt,
              endAt: taskScheduleSlots.endAt,
            })
            .from(taskScheduleSlots)
            .where(
              and(
                eq(taskScheduleSlots.taskId, taskId),
                isNull(taskScheduleSlots.retiredAt),
              ),
            )
            .orderBy(asc(taskScheduleSlots.startAt))
        : [];
    const eventsPath = `/calendars/${encodeURIComponent(calendarId)}/events`;
    const { items, timeZone } = await this.listMirrors(
      accessToken,
      calendarId,
      { privateExtendedProperty: `todexTaskId=${taskId}` },
    );
    const mirrors = [
      ...items,
      ...upcoming.map((item) => ({
        ...item,
        extendedProperties: { private: { todexTaskId: taskId } },
      })),
    ]
      .map((item) => readTaskMirror(item, timeZone))
      .filter((mirror): mirror is TaskMirror => mirror !== null)
      .sort((left, right) => left.startAt.getTime() - right.startAt.getTime());
    const mirrorOf = pairMirrors(slots, mirrors);
    let moved = false;
    for (const [index, slot] of slots.entries()) {
      const mirror = mirrorOf.get(slot.id);
      if (!mirror || !task || !movedInGoogle(mirror, slot, task.updatedAt)) {
        continue;
      }
      slots[index] = { id: slot.id, ...atLeastMinimum(mirror) };
      await this.moveSlot(taskId, slots[index]);
      moved = true;
    }
    const space = task ? await this.spaceOf(workspaceId, task.spaceId) : null;
    const body = task
      ? {
          summary: `[Task] ${task.summary}`,
          description: formatGoogleTaskDescription({
            ...task,
            spaceName: space?.name ?? null,
          }),
          colorId: space ? googleColorId(space.color) : undefined,
        }
      : null;
    for (const slot of slots) {
      const mirror = mirrorOf.get(slot.id);
      const response = await googleCalendarRequest<GoogleCalendarApiEvent>({
        method: mirror ? "patch" : "post",
        accessToken,
        path: mirror
          ? `${eventsPath}/${encodeURIComponent(mirror.id)}`
          : eventsPath,
        query: { sendUpdates: "none" },
        body: {
          ...body,
          ...googleTaskTimes(slot, timeZone),
          extendedProperties: {
            private: {
              todexKind: TASK_MIRROR_KIND,
              todexTaskId: taskId,
              todexSlotId: slot.id,
              todexStart: slot.startAt.toISOString(),
              todexEnd: slot.endAt.toISOString(),
              // A patch keeps the properties it does not name.
              ...(upcoming.length > 0 ? { todexUpcoming: "" } : {}),
            },
          },
        },
      });
      if (response.status >= 400) {
        throw new Error(googleError(response.data, response.status));
      }
    }
    const kept = new Set([...mirrorOf.values()].map((mirror) => mirror.id));
    for (const mirror of mirrors) {
      if (kept.has(mirror.id)) continue;
      await this.removeGoogle(accessToken, calendarId, mirror.id);
    }
    return moved;
  }

  private async moveSlot(taskId: string, slot: TaskSlotTimes & { id: string }) {
    await this.db.transaction(async (tx) => {
      await tx
        .update(taskScheduleSlots)
        .set({ startAt: slot.startAt, endAt: slot.endAt })
        .where(eq(taskScheduleSlots.id, slot.id));
      await tx
        .update(tasks)
        .set({ version: sql`${tasks.version} + 1`, updatedAt: new Date() })
        .where(eq(tasks.id, taskId));
    });
  }

  private async pushUnlinked(
    accessToken: string,
    calendarId: string,
    email: string,
    workspaceId: string,
  ) {
    const rows = await this.db
      .select()
      .from(calendarEvents)
      .where(
        and(
          eq(calendarEvents.workspaceId, workspaceId),
          eq(calendarEvents.organizerSelf, true),
          eq(calendarEvents.cancelled, false),
        ),
      );
    const pending = rows.filter(
      (row) => !row.googleEventId && !row.seriesEventId,
    );
    for (const row of pending) {
      await this.pushRow(accessToken, calendarId, email, workspaceId, row);
    }
  }

  /**
   * Re-sends our own current events so Google gets what Todex writes now (RSVP,
   * props, task scope) without waiting for each one to be edited.
   */
  private async refreshOwnEvents(
    accessToken: string,
    calendarId: string,
    email: string,
    workspaceId: string,
  ) {
    const since = new Date(Date.now() - TASK_SYNC_PAST_MS);
    const rows = await this.db
      .select()
      .from(calendarEvents)
      .where(
        and(
          eq(calendarEvents.workspaceId, workspaceId),
          eq(calendarEvents.organizerSelf, true),
          eq(calendarEvents.cancelled, false),
          isNotNull(calendarEvents.googleEventId),
          isNull(calendarEvents.seriesEventId),
        ),
      );
    // Only events with a Space or tasks have something to refresh. Others may be
    // Google-only kinds (e.g. birthdays) that reject our edits.
    const scoped = await this.db
      .select({ seriesEventId: calendarEvents.seriesEventId })
      .from(calendarEvents)
      .innerJoin(
        calendarEventTasks,
        eq(calendarEventTasks.eventId, calendarEvents.id),
      )
      .where(
        and(
          eq(calendarEvents.workspaceId, workspaceId),
          isNotNull(calendarEvents.seriesEventId),
        ),
      );
    const withScopedExceptions = new Set(
      scoped.map((row) => row.seriesEventId),
    );
    const scopes = await this.scopesOf(rows.map((row) => row.id));
    const current = rows.filter(
      (row) =>
        (row.endAt > since || Boolean(row.recurrence || row.rawRrule)) &&
        (row.spaceId !== null ||
          (scopes.get(row.id)?.length ?? 0) > 0 ||
          withScopedExceptions.has(row.id)),
    );
    for (const row of current) {
      try {
        await this.pushRow(accessToken, calendarId, email, workspaceId, row);
      } catch (error) {
        this.logger.warn(
          `Skipped refreshing event ${row.id}: ${error instanceof Error ? error.message : error}`,
        );
      }
    }
  }

  private async pushRow(
    accessToken: string,
    calendarId: string,
    email: string,
    workspaceId: string,
    row: CalendarEventRow,
    options: EventPush = {},
  ) {
    const updates = sendUpdates(options);
    if (row.cancelled) {
      const targetId = await this.googleIdForRow(workspaceId, row);
      if (targetId) {
        await this.removeGoogle(accessToken, calendarId, targetId, updates);
      }
      return;
    }
    if (!row.organizerSelf) {
      await this.pushRsvp(accessToken, calendarId, email, row, options);
      return;
    }
    const event = mapCalendarEvent(row, await this.scopeOf(row.id));
    const scopeTasks = googleScopeTasks(
      await this.scopeTasks(workspaceId, event.taskScope),
      Boolean(event.recurrence || event.rawRrule),
    );
    const space = await this.spaceOf(workspaceId, event.spaceId);
    const body = googleEventBody(
      event,
      scopeTasks,
      email,
      googleEventDetails(event, space?.name ?? null),
      eventColorId(space, options),
    );
    const pathId = await this.googleIdForRow(workspaceId, row);
    const path = pathId
      ? `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(pathId)}`
      : `/calendars/${encodeURIComponent(calendarId)}/events`;
    const response = await googleCalendarRequest<GoogleCalendarApiEvent>({
      method: pathId ? "patch" : "post",
      accessToken,
      path,
      query: { sendUpdates: updates },
      body,
      etag: pathId ? row.googleEtag : null,
    });
    if (response.status === 412 && pathId) {
      await this.refreshFromGoogle(
        accessToken,
        calendarId,
        pathId,
        workspaceId,
      );
      return;
    }
    if (response.status >= 400) {
      throw new Error(googleError(response.data, response.status));
    }
    const draft = readGoogleEvent(response.data);
    if (!draft) return;
    await this.db
      .update(calendarEvents)
      .set({
        googleEventId: row.seriesEventId
          ? row.googleEventId
          : draft.googleEventId,
        googleEtag: draft.etag ?? response.etag,
        googleUpdatedAt: draft.updated,
        updatedAt: new Date(),
      })
      .where(eq(calendarEvents.id, row.id));
    if (row.seriesEventId && !row.googleEventId) {
      await this.db
        .update(calendarEvents)
        .set({ googleEventId: draft.googleEventId, googleEtag: draft.etag })
        .where(eq(calendarEvents.id, row.id));
    }
  }

  /**
   * An invited event only takes our own answer: Google rejects attendee lists that
   * drop other guests, so the current list is read and only our entry changes.
   */
  private async pushRsvp(
    accessToken: string,
    calendarId: string,
    email: string,
    row: CalendarEventRow,
    options: EventPush,
  ) {
    const targetId = await this.googleIdForRow(row.workspaceId, row);
    if (!targetId) return;
    const path = `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(targetId)}`;
    const current = await googleCalendarRequest<GoogleCalendarApiEvent>({
      method: "get",
      accessToken,
      path,
    });
    if (current.status >= 400) {
      throw new Error(googleError(current.data, current.status));
    }
    const responseStatus = toGoogleRsvp(row.rsvpStatus);
    const space = await this.spaceOf(row.workspaceId, row.spaceId);
    const attendees = (current.data.attendees ?? []).map((attendee) =>
      attendee.self || attendee.email?.toLowerCase() === email.toLowerCase()
        ? { ...attendee, responseStatus }
        : attendee,
    );
    const response = await googleCalendarRequest<GoogleCalendarApiEvent>({
      method: "patch",
      accessToken,
      path,
      query: { sendUpdates: "all" },
      body: {
        attendees,
        colorId: eventColorId(space, options),
      },
    });
    if (response.status >= 400) {
      throw new Error(googleError(response.data, response.status));
    }
    await this.db
      .update(calendarEvents)
      .set({
        googleEtag: response.data.etag ?? response.etag,
        googleUpdatedAt: response.data.updated
          ? new Date(response.data.updated)
          : new Date(),
        updatedAt: new Date(),
      })
      .where(eq(calendarEvents.id, row.id));
  }

  private async spaceOf(workspaceId: string, spaceId: string | null) {
    if (!spaceId) return null;
    const [space] = await this.db
      .select({ name: spaces.name, color: spaces.color })
      .from(spaces)
      .where(and(eq(spaces.id, spaceId), eq(spaces.workspaceId, workspaceId)));
    return space ?? null;
  }

  async removeEvent(
    userId: string,
    workspaceId: string,
    row: CalendarEventRow,
    options: GuestUpdates = {},
  ) {
    const status = await this.status(userId);
    if (!status.enabled || status.needsConsent || !row.organizerSelf) return;
    const account = await this.googleAccount(userId);
    if (!account) return;
    const token = await this.accessToken(userId);
    const integration = await this.ensureIntegration(userId);
    const targetId = await this.googleIdForRow(workspaceId, row);
    if (!targetId) return;
    await this.removeGoogle(
      token,
      integration.calendarId,
      targetId,
      sendUpdates(options),
    );
  }

  private async removeGoogle(
    accessToken: string,
    calendarId: string,
    googleEventId: string,
    updates: GoogleSendUpdates = "none",
  ) {
    const response = await googleCalendarRequest({
      method: "delete",
      accessToken,
      path: `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(googleEventId)}`,
      query: { sendUpdates: updates },
    });
    if (response.status === 404 || response.status === 410) return;
    if (response.status >= 400) {
      throw new Error(googleError(response.data, response.status));
    }
  }

  private async refreshFromGoogle(
    accessToken: string,
    calendarId: string,
    googleEventId: string,
    workspaceId: string,
  ) {
    const response = await googleCalendarRequest<GoogleCalendarApiEvent>({
      method: "get",
      accessToken,
      path: `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(googleEventId)}`,
    });
    const draft = readGoogleEvent(response.data);
    if (!draft) return;
    await this.applyDraft(workspaceId, draft, null);
  }

  private async googleIdForRow(
    workspaceId: string,
    row: CalendarEventRow,
  ): Promise<string | null> {
    if (!row.seriesEventId) return row.googleEventId;
    if (row.googleEventId) return row.googleEventId;
    const master = await this.findById(workspaceId, row.seriesEventId);
    if (!master?.googleEventId || !row.originalStartAt) return null;
    return googleInstanceId(
      master.googleEventId,
      row.originalStartAt,
      master.allDay,
      master.timeZone,
    );
  }

  private async resolveTaskScope(
    workspaceId: string,
    draft: GoogleEventDraft,
  ): Promise<string[]> {
    const linked = await this.tasksByIds(workspaceId, draft.taskIds);
    if (draft.scopeLines.length === 0) return linked.map((task) => task.id);
    const summaries = new Set(linked.map((task) => task.summary));
    const linesMatch =
      linked.length > 0 &&
      draft.scopeLines.length === linked.length &&
      draft.scopeLines.every((line) => summaries.has(line));
    if (linesMatch) return linked.map((task) => task.id);
    const bySummary = await this.db
      .select({ id: tasks.id, summary: tasks.summary })
      .from(tasks)
      .where(
        and(
          eq(tasks.workspaceId, workspaceId),
          inArray(tasks.summary, draft.scopeLines),
        ),
      );
    const ids: string[] = [];
    for (const line of draft.scopeLines) {
      const match = bySummary.find(
        (task) => task.summary === line && !ids.includes(task.id),
      );
      if (match) ids.push(match.id);
    }
    return ids.length > 0 ? ids : linked.map((task) => task.id);
  }

  private async scopeTasks(workspaceId: string, ids: string[]) {
    if (ids.length === 0) return [];
    const rows = await this.db
      .select({
        id: tasks.id,
        summary: tasks.summary,
        status: tasks.status,
        priority: tasks.priority,
        estimation: tasks.estimationMinutes,
        recurrence: tasks.recurrence,
      })
      .from(tasks)
      .where(and(eq(tasks.workspaceId, workspaceId), inArray(tasks.id, ids)));
    return ids.flatMap((id) => rows.filter((row) => row.id === id));
  }

  private async ownEventsWithTask(workspaceId: string, taskId: string) {
    return this.db
      .select()
      .from(calendarEvents)
      .where(
        and(
          eq(calendarEvents.workspaceId, workspaceId),
          eq(calendarEvents.organizerSelf, true),
          eq(calendarEvents.cancelled, false),
          isNotNull(calendarEvents.googleEventId),
          sql`exists (select 1 from ${calendarEventTasks} where ${calendarEventTasks.eventId} = ${calendarEvents.id} and ${calendarEventTasks.taskId} = ${taskId})`,
        ),
      );
  }

  /** A task on a live event's scope is shown inside that event, not as its own mirror. */
  /** A task on an event lives in that event's description, not its own entry. */
  private async linkedToEvent(workspaceId: string, taskId: string) {
    const links = await loadTaskLinks(this.db, workspaceId);
    return links.some((link) => link.taskId === taskId);
  }

  /** An event's task scope lives in `calendar_event_tasks`. */
  private async writeScope(eventId: string, taskIds: string[]) {
    await this.db
      .delete(calendarEventTasks)
      .where(eq(calendarEventTasks.eventId, eventId));
    if (taskIds.length === 0) return;
    await this.db
      .insert(calendarEventTasks)
      .values(
        taskIds.map((taskId, position) => ({ eventId, taskId, position })),
      );
  }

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

  private async tasksByIds(workspaceId: string, ids: string[]) {
    if (ids.length === 0) return [];
    return this.db
      .select({ id: tasks.id, summary: tasks.summary })
      .from(tasks)
      .where(and(eq(tasks.workspaceId, workspaceId), inArray(tasks.id, ids)));
  }

  private async findByGoogleId(workspaceId: string, googleEventId: string) {
    const [row] = await this.db
      .select()
      .from(calendarEvents)
      .where(
        and(
          eq(calendarEvents.workspaceId, workspaceId),
          eq(calendarEvents.googleEventId, googleEventId),
        ),
      );
    return row;
  }

  private async findById(workspaceId: string, eventId: string) {
    const [row] = await this.db
      .select()
      .from(calendarEvents)
      .where(
        and(
          eq(calendarEvents.workspaceId, workspaceId),
          eq(calendarEvents.id, eventId),
        ),
      );
    return row;
  }

  private async ensureIntegration(userId: string) {
    const [existing] = await this.db
      .select()
      .from(googleCalendarIntegrations)
      .where(eq(googleCalendarIntegrations.userId, userId));
    if (existing) {
      if (!existing.enabled) {
        await this.db
          .update(googleCalendarIntegrations)
          .set({ enabled: true, updatedAt: new Date() })
          .where(eq(googleCalendarIntegrations.userId, userId));
      }
      return existing;
    }
    const now = new Date();
    const [created] = await this.db
      .insert(googleCalendarIntegrations)
      .values({
        userId,
        enabled: true,
        calendarId: "primary",
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    if (!created)
      throw new BadRequestException("Could not store Google Calendar");
    return created;
  }

  private async googleAccount(userId: string) {
    const [account] = await this.db
      .select()
      .from(accounts)
      .where(
        and(eq(accounts.userId, userId), eq(accounts.providerId, "google")),
      );
    return account;
  }

  /**
   * The Google account's own address, which is the primary calendar's id. Events list
   * it as an attendee so Google offers Yes/No/Maybe; the Todex login email may differ.
   */
  private async selfEmail(userId: string, accessToken: string) {
    const cached = this.googleEmails.get(userId);
    if (cached) return cached;
    const response = await googleCalendarRequest<{ id?: string }>({
      method: "get",
      accessToken,
      path: "/calendars/primary",
    });
    const email =
      response.status < 400 && response.data.id?.includes("@")
        ? response.data.id
        : await this.userEmail(userId);
    this.googleEmails.set(userId, email);
    return email;
  }

  private async userEmail(userId: string) {
    const [user] = await this.db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, userId));
    if (!user?.email) throw new BadRequestException("Missing account email");
    return user.email;
  }

  private async accessToken(userId: string) {
    const account = await this.googleAccount(userId);
    if (!account) {
      throw new ForbiddenException("Reconnect Google to allow calendar access");
    }
    try {
      const tokens: unknown = await auth.api.getAccessToken({
        body: { accountId: account.id, userId },
      });
      return readAccessToken(tokens);
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      throw new ForbiddenException("Reconnect Google to allow calendar access");
    }
  }
}

function readAccessToken(tokens: unknown): string {
  if (!tokens || typeof tokens !== "object" || !("accessToken" in tokens)) {
    throw new ForbiddenException("Reconnect Google to allow calendar access");
  }
  const accessToken = tokens.accessToken;
  if (typeof accessToken !== "string" || accessToken.length === 0) {
    throw new ForbiddenException("Reconnect Google to allow calendar access");
  }
  return accessToken;
}

function hasCalendarScope(scope: string | null): boolean {
  return Boolean(
    scope?.includes(CALENDAR_SCOPE) || scope?.includes("calendar"),
  );
}

function googleError(data: unknown, status: number): string {
  if (data && typeof data === "object" && "error" in data) {
    const error = (data as { error?: { message?: string } | string }).error;
    if (typeof error === "string") return error;
    if (error?.message) return error.message;
  }
  return `Google Calendar request failed (${status})`;
}

function isTaskMirror(item: GoogleCalendarApiEvent) {
  return item.extendedProperties?.private?.todexKind === TASK_MIRROR_KIND;
}

/** Pairs by slot id, then the mirrors without a known slot in start order. */
function pairMirrors(slots: { id: string }[], mirrors: TaskMirror[]) {
  const pairs = new Map<string, TaskMirror>();
  for (const mirror of mirrors) {
    const slot = slots.find((item) => item.id === mirror.slotId);
    if (slot && !pairs.has(slot.id)) pairs.set(slot.id, mirror);
  }
  const paired = new Set([...pairs.values()].map((mirror) => mirror.id));
  const free = mirrors.filter((mirror) => !paired.has(mirror.id));
  for (const slot of slots) {
    const mirror = pairs.has(slot.id) ? undefined : free.shift();
    if (mirror) pairs.set(slot.id, mirror);
  }
  return pairs;
}

function movedInGoogle(
  mirror: TaskMirror,
  slot: TaskSlotTimes & { id: string },
  taskUpdatedAt: Date,
) {
  if (sameTimes(mirror, slot)) return false;
  if (!mirror.pushed) return mirror.updated > taskUpdatedAt;
  // A new slot id is a new schedule, so what the mirror says is out of date.
  return (
    mirror.slotId === slot.id &&
    !sameTimes(mirror, mirror.pushed) &&
    sameTimes(slot, mirror.pushed)
  );
}

function atLeastMinimum({ startAt, endAt }: TaskSlotTimes): TaskSlotTimes {
  const minimumEnd = startAt.getTime() + MIN_TIMED_SLOT_MINUTES * 60_000;
  return { startAt, endAt: new Date(Math.max(endAt.getTime(), minimumEnd)) };
}

/** An event without a Space keeps the color it has in Google, unless it just left one. */
function eventColorId(space: { color: string } | null, options: EventPush) {
  if (space) return googleColorId(space.color);
  return options.leftSpace ? null : undefined;
}

function sendUpdates(options: GuestUpdates): GoogleSendUpdates {
  return options.notify ? "all" : "none";
}

type GoogleSendUpdates = "all" | "none";

export interface GuestUpdates {
  /** Email the guests about this change. */
  notify?: boolean;
}

interface EventPush extends GuestUpdates {
  /** The change took the event out of its Space. */
  leftSpace?: boolean;
}
