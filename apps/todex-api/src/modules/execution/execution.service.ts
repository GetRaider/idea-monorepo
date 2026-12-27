import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  lt,
  max,
  or,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { randomUUID } from "crypto";
import {
  closeOpenIntervals,
  DocType,
  hasOpenInterval,
  sumIntervalSeconds,
  TaskStatus,
  TEXT_LIMITS,
} from "@repo/api/todex";

import { assertNoLiveLifecycleLock } from "../tasks/task-lifecycle";
import type {
  ExecutionActivityQuery,
  ExecutionCalendarQuery,
  ExecutionCurrent,
  ExecutionInterval,
  ExecutionQueueTask,
  ExecutionSubtask,
  ExecutionSuggestion,
  ExecutionTaskRef,
  UpdateExecutionSessionBody,
} from "@repo/api/todex";

import {
  mapExecutionQueueItem,
  mapExecutionSession,
  toIso,
} from "../../db/mappers";
import {
  spaceSections,
  spaceProgressStages,
  docTasks,
  docs,
  executionQueue,
  executionSessions,
  executionSessionTasks,
  spaces,
  taskScheduleSlots,
  tasks,
} from "../../db/schema";
import type {
  ExecutionSessionRow,
  ExecutionSessionTaskRow,
  TaskRow,
} from "../../db/schema";
import { DRIZZLE_DB } from "../../db/tokens";
import { sanitizeTaskHtml } from "../../helpers/sanitize-task-html.helper";
import { assertOneSpace, lockWorkspaceTasks } from "../calendar/calendar-scope";
import {
  allocateSessionSpans,
  buildExecutionActivity,
} from "./execution-activity";

const SESSION_LIMIT = 500;

const parentTasks = alias(tasks, "parent_tasks");

const parentRef = {
  id: parentTasks.id,
  taskKey: parentTasks.taskKey,
  summary: parentTasks.summary,
};

export function resolveSessionDuration(
  startedAt: Date,
  endedAt: Date,
  requested: number | undefined,
) {
  const wallSeconds = Math.max(
    0,
    Math.floor((endedAt.getTime() - startedAt.getTime()) / 1000),
  );
  if (requested == null) return wallSeconds;
  return Math.min(wallSeconds, Math.max(0, Math.floor(requested)));
}

@Injectable()
export class ExecutionService {
  constructor(@Inject(DRIZZLE_DB) private readonly db: NodePgDatabase) {}

  async state(workspaceId: string) {
    const [open, queue] = await Promise.all([
      this.openRow(this.db, workspaceId),
      this.queue(this.db, workspaceId),
    ]);
    if (!open) return { session: null, tasks: [], focusedTaskId: null, queue };
    const links = await this.sessionLinks(this.db, open.id, true);
    const tasks = await this.taskDetails(this.db, workspaceId, links);
    return {
      session: mapExecutionSession(open, taskRefs(links, tasks)),
      tasks,
      focusedTaskId: focusedTask(links),
      queue,
    };
  }

  async sessions(workspaceId: string) {
    const rows = await this.db
      .select()
      .from(executionSessions)
      .where(eq(executionSessions.workspaceId, workspaceId))
      .orderBy(desc(executionSessions.startedAt))
      .limit(SESSION_LIMIT);
    if (rows.length === 0) return [];
    const links = await this.db
      .select({
        link: executionSessionTasks,
        taskKey: tasks.taskKey,
        summary: tasks.summary,
      })
      .from(executionSessionTasks)
      .innerJoin(tasks, eq(tasks.id, executionSessionTasks.taskId))
      .where(
        inArray(
          executionSessionTasks.sessionId,
          rows.map((row) => row.id),
        ),
      )
      .orderBy(asc(executionSessionTasks.position));
    return rows.map((row) =>
      mapExecutionSession(
        row,
        links
          .filter((link) => link.link.sessionId === row.id)
          .map((link) => ({
            id: link.link.taskId,
            taskKey: link.taskKey,
            summary: link.summary,
          })),
      ),
    );
  }

  async execute(workspaceId: string, userId: string, taskIds: string[]) {
    const uniqueIds = [...new Set(taskIds)];
    if (uniqueIds.length !== taskIds.length) {
      throw new BadRequestException("Duplicate task");
    }
    if (taskIds.length === 0) {
      throw new BadRequestException("Select a task to start");
    }
    const now = new Date();
    await this.db.transaction(async (tx) => {
      const locked = await lockWorkspaceTasks(tx, workspaceId, taskIds);
      if (locked.length !== taskIds.length) {
        throw new NotFoundException("Task");
      }
      const spaceId = assertOneSpace(locked);
      await assertNoLiveLifecycleLock(tx, uniqueIds);
      const [open] = await tx
        .select({ id: executionSessions.id })
        .from(executionSessions)
        .where(
          and(
            eq(executionSessions.workspaceId, workspaceId),
            isNull(executionSessions.endedAt),
          ),
        )
        .for("update");
      if (open) {
        throw new BadRequestException("An execution is already running");
      }
      const sessionId = randomUUID();
      await tx.insert(executionSessions).values({
        id: sessionId,
        workspaceId,
        spaceId,
        title: await this.defaultSessionTitle(tx, spaceId, taskIds),
        startedAt: now,
        executorType: "human",
        createdAt: now,
        updatedAt: now,
      });
      await tx.insert(executionSessionTasks).values(
        taskIds.map((taskId, index) => ({
          id: randomUUID(),
          sessionId,
          taskId,
          position: index,
          intervals: [{ startedAt: now.toISOString(), endedAt: null }],
        })),
      );
      await tx
        .delete(executionQueue)
        .where(
          and(
            eq(executionQueue.workspaceId, workspaceId),
            inArray(executionQueue.taskId, taskIds),
          ),
        );
    });
    return this.state(workspaceId);
  }

  async focus(workspaceId: string, taskId: string) {
    const now = new Date();
    await this.db.transaction(async (tx) => {
      await assertNoLiveLifecycleLock(tx, [taskId]);
      const open = await this.openRow(tx, workspaceId);
      if (!open) throw new BadRequestException("No active execution");
      const links = await this.sessionLinks(tx, open.id, true);
      const target = links.find((link) => link.taskId === taskId);
      if (!target) throw new BadRequestException("Task is not in this session");
      if (
        hasOpenInterval(target.intervals) &&
        links.every(
          (link) => link.taskId === taskId || !hasOpenInterval(link.intervals),
        )
      ) {
        return;
      }
      // Focus no longer transfers time to a single task.
      if (links.some((link) => hasOpenInterval(link.intervals))) return;
      const eligible = await this.openTasks(tx, links);
      for (const link of eligible) {
        await tx
          .update(executionSessionTasks)
          .set({
            intervals: [
              ...closeOpenIntervals(link.intervals ?? [], now),
              { startedAt: now.toISOString(), endedAt: null },
            ],
          })
          .where(eq(executionSessionTasks.id, link.id));
      }
    });
    return this.state(workspaceId);
  }

  /** Starts time for one task and leaves the other tasks as they are. */
  async track(workspaceId: string, taskId: string) {
    const now = new Date();
    await this.db.transaction(async (tx) => {
      const open = await this.lockOpenRow(tx, workspaceId);
      await assertNoLiveLifecycleLock(tx, [taskId]);
      const links = await this.sessionLinks(tx, open.id, true);
      const target = links.find((link) => link.taskId === taskId);
      if (!target) throw new BadRequestException("Task is not in this session");
      if (hasOpenInterval(target.intervals)) return;
      const eligible = await this.openTasks(tx, [target]);
      if (eligible.length === 0) {
        throw new BadRequestException("This task is already finished");
      }
      await tx
        .update(executionSessionTasks)
        .set({
          intervals: [
            ...target.intervals,
            { startedAt: now.toISOString(), endedAt: null },
          ],
        })
        .where(eq(executionSessionTasks.id, target.id));
    });
    return this.state(workspaceId);
  }

  /** Its time starts at once unless the session is paused. */
  async addTask(workspaceId: string, taskId: string) {
    const now = new Date();
    await this.db.transaction(async (tx) => {
      const open = await this.lockOpenRow(tx, workspaceId);
      const [task] = await lockWorkspaceTasks(tx, workspaceId, [taskId]);
      if (!task) throw new NotFoundException("Task");
      if (task.spaceId !== open.spaceId) {
        throw new BadRequestException("A session runs tasks from one Space");
      }
      await assertNoLiveLifecycleLock(tx, [taskId]);
      const links = await this.sessionLinks(tx, open.id);
      if (links.some((link) => link.taskId === taskId)) {
        throw new BadRequestException("Task is already in this session");
      }
      const isTracking = links.some((link) => hasOpenInterval(link.intervals));
      const link: ExecutionSessionTaskRow = {
        id: randomUUID(),
        sessionId: open.id,
        taskId,
        position: Math.max(-1, ...links.map((item) => item.position)) + 1,
        active: true,
        intervals: isTracking
          ? [{ startedAt: now.toISOString(), endedAt: null }]
          : [],
      };
      if ((await this.openTasks(tx, [link])).length === 0) {
        throw new BadRequestException("This task is already finished");
      }
      await tx.insert(executionSessionTasks).values(link);
      await tx
        .delete(executionQueue)
        .where(
          and(
            eq(executionQueue.workspaceId, workspaceId),
            eq(executionQueue.taskId, taskId),
          ),
        );
    });
    return this.state(workspaceId);
  }

  async release(workspaceId: string, taskId: string) {
    const now = new Date();
    await this.db.transaction(async (tx) => {
      const open = await this.openRow(tx, workspaceId);
      if (!open) return;
      const links = await this.sessionLinks(tx, open.id, true);
      const target = links.find((link) => link.taskId === taskId);
      if (!target || !hasOpenInterval(target.intervals)) return;
      await this.closeTracking(tx, [target], now);
      // Remaining session tasks keep their open intervals.
    });
    return this.state(workspaceId);
  }

  async pause(workspaceId: string) {
    const now = new Date();
    await this.db.transaction(async (tx) => {
      const open = await this.openRow(tx, workspaceId);
      if (!open) throw new BadRequestException("No active execution");
      const links = await this.sessionLinks(tx, open.id, true);
      await this.closeTracking(tx, links, now);
    });
    return this.state(workspaceId);
  }

  async resume(workspaceId: string) {
    const now = new Date();
    await this.db.transaction(async (tx) => {
      const open = await this.openRow(tx, workspaceId);
      if (!open) throw new BadRequestException("No active execution");
      const links = await this.sessionLinks(tx, open.id, true);
      if (links.some((link) => hasOpenInterval(link.intervals))) return;
      const eligible = await this.openTasks(tx, links);
      if (eligible.length === 0)
        throw new BadRequestException("No unfinished task to resume");
      for (const link of lastTracked(eligible)) {
        await tx
          .update(executionSessionTasks)
          .set({
            intervals: [
              ...link.intervals,
              { startedAt: now.toISOString(), endedAt: null },
            ],
          })
          .where(eq(executionSessionTasks.id, link.id));
      }
    });
    return this.state(workspaceId);
  }

  async enqueue(workspaceId: string, taskId: string) {
    await this.requireTask(workspaceId, taskId);
    const [existing] = await this.db
      .select({ id: executionQueue.id })
      .from(executionQueue)
      .where(
        and(
          eq(executionQueue.workspaceId, workspaceId),
          eq(executionQueue.taskId, taskId),
        ),
      );
    if (existing) {
      throw new BadRequestException("Already in the execution queue");
    }
    const now = new Date();
    await this.db.transaction(async (tx) => {
      await assertNoLiveLifecycleLock(tx, [taskId]);
      const [highest] = await tx
        .select({ value: max(executionQueue.position) })
        .from(executionQueue)
        .where(eq(executionQueue.workspaceId, workspaceId));
      await tx.insert(executionQueue).values({
        id: randomUUID(),
        workspaceId,
        taskId,
        position: (highest?.value ?? -1) + 1,
        createdAt: now,
      });
    });
    return this.state(workspaceId);
  }

  async reorder(workspaceId: string, taskIds: string[]) {
    const queued = await this.queue(this.db, workspaceId);
    const queuedIds = queued.map((item) => item.taskId);
    if (!sameTaskIds(queuedIds, taskIds)) {
      throw new BadRequestException("Queue order does not match");
    }
    await this.db.transaction(async (tx) => {
      for (const [index, taskId] of taskIds.entries()) {
        await tx
          .update(executionQueue)
          .set({ position: index })
          .where(
            and(
              eq(executionQueue.workspaceId, workspaceId),
              eq(executionQueue.taskId, taskId),
            ),
          );
      }
    });
    return this.state(workspaceId);
  }

  async removeQueued(workspaceId: string, taskId: string) {
    const [removed] = await this.db
      .delete(executionQueue)
      .where(
        and(
          eq(executionQueue.workspaceId, workspaceId),
          eq(executionQueue.taskId, taskId),
        ),
      )
      .returning({ id: executionQueue.id });
    if (!removed) throw new NotFoundException("Execution queue item");
    return this.state(workspaceId);
  }

  async complete(workspaceId: string) {
    const now = new Date();
    await this.db.transaction(async (tx) => {
      const open = await this.openRow(tx, workspaceId);
      if (!open) throw new BadRequestException("No active execution");
      const links = await this.sessionLinks(tx, open.id, true);
      await this.finishSession(tx, open, now);
      await this.restoreQueue(
        tx,
        workspaceId,
        links.map((link) => link.taskId),
        now,
      );
    });
    return this.state(workspaceId);
  }

  async activity(workspaceId: string, query: ExecutionActivityQuery) {
    const from = new Date(`${query.from}T00:00:00.000Z`);
    from.setUTCDate(from.getUTCDate() - 1);
    const to = new Date(`${query.to}T00:00:00.000Z`);
    to.setUTCDate(to.getUTCDate() + 2);
    const rows = await this.db
      .select({
        sessionId: executionSessions.id,
        intervals: executionSessionTasks.intervals,
        spaceId: executionSessions.spaceId,
        spaceName: spaces.name,
        sectionId: tasks.sectionId,
        sectionName: spaceSections.name,
        isDefaultSection: spaceSections.isDefault,
      })
      .from(executionSessions)
      .innerJoin(
        executionSessionTasks,
        eq(executionSessionTasks.sessionId, executionSessions.id),
      )
      .innerJoin(tasks, eq(tasks.id, executionSessionTasks.taskId))
      .innerJoin(spaces, eq(spaces.id, executionSessions.spaceId))
      .innerJoin(spaceSections, eq(spaceSections.id, tasks.sectionId))
      .where(
        and(
          eq(executionSessions.workspaceId, workspaceId),
          lt(executionSessions.startedAt, to),
          or(
            isNull(executionSessions.endedAt),
            gt(executionSessions.endedAt, from),
          ),
        ),
      );
    try {
      return buildExecutionActivity({
        slices: rows,
        from: query.from,
        to: query.to,
        timeZone: query.timeZone,
        spaceId: query.spaceId ?? null,
        now: new Date(),
      });
    } catch {
      throw new BadRequestException("Invalid range");
    }
  }

  async calendar(workspaceId: string, query: ExecutionCalendarQuery) {
    const from = new Date(query.from);
    const to = new Date(query.to);
    const rows = await this.db
      .select({
        id: executionSessions.id,
        spaceId: executionSessions.spaceId,
        title: executionSessions.title,
        spaceName: spaces.name,
        color: spaces.color,
      })
      .from(executionSessions)
      .innerJoin(spaces, eq(spaces.id, executionSessions.spaceId))
      .where(
        and(
          eq(executionSessions.workspaceId, workspaceId),
          lt(executionSessions.startedAt, to),
          or(
            isNull(executionSessions.endedAt),
            gt(executionSessions.endedAt, from),
          ),
        ),
      );
    if (rows.length === 0) return { sessions: [] };
    const links = await this.db
      .select({
        sessionId: executionSessionTasks.sessionId,
        taskId: executionSessionTasks.taskId,
        position: executionSessionTasks.position,
        intervals: executionSessionTasks.intervals,
        taskKey: tasks.taskKey,
        summary: tasks.summary,
      })
      .from(executionSessionTasks)
      .innerJoin(tasks, eq(tasks.id, executionSessionTasks.taskId))
      .where(
        inArray(
          executionSessionTasks.sessionId,
          rows.map((row) => row.id),
        ),
      )
      .orderBy(asc(executionSessionTasks.position));
    const sessions = rows.flatMap((row) => {
      const sessionLinks = links.filter((link) => link.sessionId === row.id);
      const slices = mergeIntervals(
        sessionLinks.flatMap((link) => link.intervals ?? []),
      );
      if (!intervalsOverlapRange(slices, from, to)) return [];
      return [
        {
          id: row.id,
          spaceId: row.spaceId,
          spaceName: row.spaceName,
          color: row.color,
          title: row.title,
          tasks: sessionLinks.map((link) => ({
            id: link.taskId,
            taskKey: link.taskKey,
            summary: link.summary,
            position: link.position,
          })),
          slices,
        },
      ];
    });
    return { sessions };
  }

  async updateSession(
    workspaceId: string,
    userId: string,
    sessionId: string,
    body: UpdateExecutionSessionBody,
  ) {
    if (isTextOnlySessionUpdate(body)) {
      await this.db.transaction(async (tx) => {
        const row = await this.sessionRow(tx, workspaceId, sessionId);
        await tx
          .update(executionSessions)
          .set({
            ...(await this.sessionText(tx, row, body)),
            updatedAt: new Date(),
          })
          .where(eq(executionSessions.id, row.id));
      });
      return this.sessions(workspaceId);
    }
    if (!body.startedAt || !body.endedAt) {
      throw new BadRequestException("startedAt and endedAt are both required");
    }
    const started = new Date(body.startedAt);
    const ended = new Date(body.endedAt);
    const duration = Math.floor((ended.getTime() - started.getTime()) / 1000);
    if (duration <= 0 || duration > 60 * 60 * 24 * 14) {
      throw new BadRequestException("Ended time must be after the start");
    }
    await this.db.transaction(async (tx) => {
      const row = await this.sessionRow(tx, workspaceId, sessionId);
      if (!row.endedAt) {
        throw new BadRequestException("Stop the session before editing it");
      }
      const links = await this.sessionLinks(tx, row.id);
      const originalEndedAt = row.endedAt;
      const totalTaskSeconds = links.reduce(
        (sum, link) =>
          sum + sumIntervalSeconds(link.intervals ?? [], originalEndedAt),
        0,
      );
      const uniqueSeconds = uniqueIntervalSeconds(
        links.flatMap((link) => link.intervals ?? []),
        originalEndedAt,
      );
      if (
        totalTaskSeconds > uniqueSeconds &&
        originalEndedAt.getTime() > row.startedAt.getTime()
      ) {
        // Preserve parallel task-time overlap when adjusting a historical session.
        const oldStart = row.startedAt.getTime();
        const oldSpan = originalEndedAt.getTime() - oldStart;
        const newStart = started.getTime();
        const newSpan = ended.getTime() - newStart;
        const remap = (iso: string) => {
          const ratio = Math.max(
            0,
            Math.min(1, (Date.parse(iso) - oldStart) / oldSpan),
          );
          return newStart + Math.round(ratio * newSpan);
        };
        for (const link of links) {
          const intervals = (link.intervals ?? []).flatMap((interval) => {
            const from = remap(interval.startedAt);
            const to = remap(interval.endedAt ?? originalEndedAt.toISOString());
            return to > from
              ? [
                  {
                    startedAt: new Date(from).toISOString(),
                    endedAt: new Date(to).toISOString(),
                  },
                ]
              : [];
          });
          await tx
            .update(executionSessionTasks)
            .set({ intervals })
            .where(eq(executionSessionTasks.id, link.id));
        }
      } else {
        const spans = allocateSessionSpans(
          links.map((link) => sumIntervalSeconds(link.intervals ?? [], ended)),
          duration,
        );
        let cursor = started.getTime();
        for (const [index, link] of links.entries()) {
          const span = spans[index] ?? 0;
          const intervals =
            span === 0
              ? []
              : [
                  {
                    startedAt: new Date(cursor).toISOString(),
                    endedAt: new Date(cursor + span * 1000).toISOString(),
                  },
                ];
          cursor += span * 1000;
          await tx
            .update(executionSessionTasks)
            .set({ intervals })
            .where(eq(executionSessionTasks.id, link.id));
        }
      }
      await tx
        .update(executionSessions)
        .set({
          startedAt: started,
          endedAt: ended,
          durationSeconds: duration,
          ...(await this.sessionText(tx, row, body)),
          updatedAt: new Date(),
        })
        .where(eq(executionSessions.id, row.id));
    });
    return this.sessions(workspaceId);
  }

  async deleteSession(workspaceId: string, sessionId: string) {
    const row = await this.sessionRow(this.db, workspaceId, sessionId);
    if (!row.endedAt) {
      throw new BadRequestException("Stop the session before deleting it");
    }
    await this.db
      .delete(executionSessions)
      .where(eq(executionSessions.id, row.id));
    return { ok: true as const };
  }

  private async sessionRow(
    db: ExecutionDb,
    workspaceId: string,
    sessionId: string,
  ) {
    const [row] = await db
      .select()
      .from(executionSessions)
      .where(
        and(
          eq(executionSessions.id, sessionId),
          eq(executionSessions.workspaceId, workspaceId),
        ),
      );
    if (!row) throw new NotFoundException("Execution session");
    return row;
  }

  private async restoreQueue(
    tx: ExecutionDb,
    workspaceId: string,
    taskIds: string[],
    now: Date,
  ) {
    if (taskIds.length === 0) return;
    const existing = await tx
      .select({ taskId: executionQueue.taskId })
      .from(executionQueue)
      .where(
        and(
          eq(executionQueue.workspaceId, workspaceId),
          inArray(executionQueue.taskId, taskIds),
        ),
      );
    const queued = new Set(existing.map((item) => item.taskId));
    const live = await tx
      .select({ id: tasks.id })
      .from(tasks)
      .where(
        and(eq(tasks.workspaceId, workspaceId), inArray(tasks.id, taskIds)),
      );
    const liveIds = new Set(live.map((task) => task.id));
    const [highest] = await tx
      .select({ value: max(executionQueue.position) })
      .from(executionQueue)
      .where(eq(executionQueue.workspaceId, workspaceId));
    let position = (highest?.value ?? -1) + 1;
    for (const taskId of taskIds) {
      if (!liveIds.has(taskId) || queued.has(taskId)) continue;
      await tx.insert(executionQueue).values({
        id: randomUUID(),
        workspaceId,
        taskId,
        position,
        createdAt: now,
      });
      position += 1;
    }
  }

  private async requireTask(workspaceId: string, taskId: string) {
    const [task] = await this.db
      .select({ id: tasks.id })
      .from(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.workspaceId, workspaceId)));
    if (!task) throw new NotFoundException("Task");
  }

  private async openRow(db: ExecutionDb, workspaceId: string) {
    const [row] = await db
      .select()
      .from(executionSessions)
      .where(
        and(
          eq(executionSessions.workspaceId, workspaceId),
          isNull(executionSessions.endedAt),
        ),
      );
    return row ?? null;
  }

  /** Holds the session row, so two requests cannot both start the same time. */
  private async lockOpenRow(tx: ExecutionDb, workspaceId: string) {
    const [row] = await tx
      .select()
      .from(executionSessions)
      .where(
        and(
          eq(executionSessions.workspaceId, workspaceId),
          isNull(executionSessions.endedAt),
        ),
      )
      .for("update");
    if (!row) throw new BadRequestException("No active execution");
    return row;
  }

  private async sessionLinks(
    db: ExecutionDb,
    sessionId: string,
    activeOnly = false,
  ) {
    const links = await db
      .select()
      .from(executionSessionTasks)
      .where(eq(executionSessionTasks.sessionId, sessionId))
      .orderBy(asc(executionSessionTasks.position));
    return activeOnly ? links.filter((link) => link.active) : links;
  }

  private async openTasks(db: ExecutionDb, links: ExecutionSessionTaskRow[]) {
    if (links.length === 0) return [];
    const rows = await db
      .select({ id: tasks.id, status: tasks.status })
      .from(tasks)
      .where(
        inArray(
          tasks.id,
          links.map((link) => link.taskId),
        ),
      );
    const live = new Set(
      rows
        .filter(
          (row) =>
            row.status !== TaskStatus.DONE &&
            row.status !== TaskStatus.CANCELLED,
        )
        .map((row) => row.id),
    );
    return links.filter((link) => live.has(link.taskId));
  }

  private async closeTracking(
    db: ExecutionDb,
    links: ExecutionSessionTaskRow[],
    now: Date,
  ) {
    for (const link of links) {
      if (!hasOpenInterval(link.intervals ?? [])) continue;
      await db
        .update(executionSessionTasks)
        .set({ intervals: closeOpenIntervals(link.intervals ?? [], now) })
        .where(eq(executionSessionTasks.id, link.id));
    }
  }

  private async finishSession(
    db: ExecutionDb,
    row: ExecutionSessionRow,
    endedAt: Date,
  ) {
    const links = await this.sessionLinks(db, row.id);
    await this.closeTracking(db, links, endedAt);
    const closed = links.map((link) => ({
      ...link,
      intervals: closeOpenIntervals(link.intervals ?? [], endedAt),
    }));
    const duration = uniqueIntervalSeconds(
      closed.flatMap((link) => link.intervals),
      endedAt,
    );
    await db
      .update(executionSessions)
      .set({ endedAt, durationSeconds: duration, updatedAt: endedAt })
      .where(eq(executionSessions.id, row.id));
  }

  private async sessionText(
    db: ExecutionDb,
    session: { id: string; spaceId: string },
    body: Pick<UpdateExecutionSessionBody, "title" | "notes">,
  ) {
    return {
      ...(body.title !== undefined
        ? { title: await this.sessionTitle(db, session, body.title) }
        : {}),
      ...(body.notes !== undefined
        ? { notes: sanitizeTaskHtml(body.notes) }
        : {}),
    };
  }

  /** An empty title is not stored; the session falls back to its derived one. */
  private async sessionTitle(
    db: ExecutionDb,
    session: { id: string; spaceId: string },
    requested: string,
  ) {
    const trimmed = requested.trim();
    if (trimmed.length > 0) return trimmed;
    const links = await this.sessionLinks(db, session.id);
    return this.defaultSessionTitle(
      db,
      session.spaceId,
      links.map((link) => link.taskId),
    );
  }

  /** A session always has a title, derived once from the Space and the tasks that started it. */
  private async defaultSessionTitle(
    db: ExecutionDb,
    spaceId: string,
    taskIds: readonly string[],
  ) {
    const [space] = await db
      .select({ name: spaces.name })
      .from(spaces)
      .where(eq(spaces.id, spaceId))
      .limit(1);
    return formatExecutionSessionTitle(
      space?.name ?? null,
      await this.taskKeysInOrder(db, taskIds),
    );
  }

  private async taskKeysInOrder(db: ExecutionDb, taskIds: readonly string[]) {
    if (taskIds.length === 0) return [];
    const rows = await db
      .select({ id: tasks.id, taskKey: tasks.taskKey })
      .from(tasks)
      .where(inArray(tasks.id, [...taskIds]));
    const keyById = new Map(rows.map((row) => [row.id, row.taskKey]));
    return taskIds.flatMap((taskId) => {
      const taskKey = keyById.get(taskId);
      return taskKey ? [taskKey] : [];
    });
  }

  private async queue(db: ExecutionDb, workspaceId: string) {
    const rows = await db
      .select({
        item: executionQueue,
        task: tasks,
        spaceId: spaces.id,
        spaceName: spaces.name,
        sectionName: spaceSections.name,
        isDefaultSection: spaceSections.isDefault,
        stageName: spaceProgressStages.name,
        parent: parentRef,
      })
      .from(executionQueue)
      .innerJoin(tasks, eq(executionQueue.taskId, tasks.id))
      .innerJoin(spaces, eq(tasks.spaceId, spaces.id))
      .innerJoin(spaceSections, eq(tasks.sectionId, spaceSections.id))
      .leftJoin(
        spaceProgressStages,
        eq(tasks.progressStageId, spaceProgressStages.id),
      )
      .leftJoin(parentTasks, eq(tasks.parentTaskId, parentTasks.id))
      .where(eq(executionQueue.workspaceId, workspaceId))
      .orderBy(asc(executionQueue.position));
    const taskIds = rows.map((row) => row.task.id);
    const [actualTime, subtasks] = await Promise.all([
      this.actualTimeByTask(db, taskIds),
      this.subtasksByParent(db, taskIds),
    ]);
    return rows.map((row) =>
      mapExecutionQueueItem(
        row.item,
        queueTask(row, {
          actualTime: actualTime.get(row.task.id) ?? 0,
          subtasks: subtasks.get(row.task.id) ?? [],
        }),
      ),
    );
  }

  private async taskDetails(
    db: ExecutionDb,
    workspaceId: string,
    links: ExecutionSessionTaskRow[],
  ) {
    const details: ExecutionCurrent[] = [];
    for (const link of links) {
      const detail = await this.taskDetail(
        db,
        workspaceId,
        link.taskId,
        link.intervals ?? [],
      );
      if (detail) details.push(detail);
    }
    return details;
  }

  async preview(workspaceId: string, taskIds: string[]) {
    const uniqueIds = [...new Set(taskIds)];
    if (uniqueIds.length !== taskIds.length) {
      throw new BadRequestException("Duplicate task");
    }
    await this.db.transaction(async (tx) => {
      const locked = await lockWorkspaceTasks(tx, workspaceId, taskIds);
      if (locked.length !== taskIds.length) {
        throw new NotFoundException("Task");
      }
      assertOneSpace(locked);
    });
    const details: ExecutionCurrent[] = [];
    for (const taskId of taskIds) {
      const detail = await this.taskDetail(this.db, workspaceId, taskId, []);
      if (!detail) throw new NotFoundException("Task");
      details.push(detail);
    }
    return details;
  }

  async suggestions(workspaceId: string, includeDone = false) {
    const [queued, open] = await Promise.all([
      this.db
        .select({ taskId: executionQueue.taskId })
        .from(executionQueue)
        .where(eq(executionQueue.workspaceId, workspaceId)),
      this.openRow(this.db, workspaceId),
    ]);
    const hidden = new Set(queued.map((item) => item.taskId));
    if (open) {
      const links = await this.sessionLinks(this.db, open.id, true);
      for (const link of links) hidden.add(link.taskId);
    }
    const rows = await this.db
      .select({
        id: tasks.id,
        taskKey: tasks.taskKey,
        summary: tasks.summary,
        status: tasks.status,
        priority: tasks.priority,
        estimation: tasks.estimationMinutes,
        dueDate: tasks.dueDate,
        spaceId: spaces.id,
        spaceName: spaces.name,
        sectionName: spaceSections.name,
        isDefaultSection: spaceSections.isDefault,
        stageName: spaceProgressStages.name,
        parent: parentRef,
      })
      .from(tasks)
      .innerJoin(spaces, eq(tasks.spaceId, spaces.id))
      .innerJoin(spaceSections, eq(tasks.sectionId, spaceSections.id))
      .leftJoin(
        spaceProgressStages,
        eq(tasks.progressStageId, spaceProgressStages.id),
      )
      .leftJoin(parentTasks, eq(tasks.parentTaskId, parentTasks.id))
      .where(
        and(
          eq(tasks.workspaceId, workspaceId),
          inArray(
            tasks.status,
            includeDone
              ? ["todo", "in_progress", "done"]
              : ["todo", "in_progress"],
          ),
        ),
      )
      .orderBy(desc(tasks.updatedAt))
      .limit(500);
    // A subtask of a queued or running task is shown there, under its parent.
    const suggested = rows.filter(
      (row) =>
        !hidden.has(row.id) && !(row.parent && hidden.has(row.parent.id)),
    );
    const slots = await this.slotsByTask(suggested.map((row) => row.id));
    return suggested.map((row): ExecutionSuggestion => ({
      ...row,
      dueDate: toIso(row.dueDate),
      scheduleSlots: slots.get(row.id) ?? [],
    }));
  }

  private async taskDetail(
    db: ExecutionDb,
    workspaceId: string,
    taskId: string,
    intervals: ExecutionCurrent["intervals"],
  ): Promise<ExecutionCurrent | null> {
    const [row] = await db
      .select({
        task: tasks,
        spaceId: spaces.id,
        spaceName: spaces.name,
        sectionName: spaceSections.name,
        isDefaultSection: spaceSections.isDefault,
        stageName: spaceProgressStages.name,
        parent: parentRef,
      })
      .from(tasks)
      .innerJoin(spaces, eq(tasks.spaceId, spaces.id))
      .innerJoin(spaceSections, eq(tasks.sectionId, spaceSections.id))
      .leftJoin(
        spaceProgressStages,
        eq(tasks.progressStageId, spaceProgressStages.id),
      )
      .leftJoin(parentTasks, eq(tasks.parentTaskId, parentTasks.id))
      .where(and(eq(tasks.id, taskId), eq(tasks.workspaceId, workspaceId)));
    if (!row) return null;
    const [subtasks, goal, actualTime] = await Promise.all([
      this.subtasksByParent(db, [taskId]),
      db
        .select({ id: docs.id, title: docs.title })
        .from(docTasks)
        .innerJoin(docs, eq(docs.id, docTasks.docId))
        .where(and(eq(docTasks.taskId, taskId), eq(docs.type, DocType.GOAL)))
        .limit(1),
      this.actualTimeByTask(db, [taskId]),
    ]);
    return {
      ...queueTask(row, {
        actualTime: actualTime.get(taskId) ?? 0,
        subtasks: subtasks.get(taskId) ?? [],
      }),
      description: row.task.description,
      acceptanceCriteria: row.task.acceptanceCriteria ?? [],
      intervals,
      goal: goal[0] ?? null,
    };
  }

  private async subtasksByParent(db: ExecutionDb, taskIds: string[]) {
    const subtasks = new Map<string, ExecutionSubtask[]>();
    if (taskIds.length === 0) return subtasks;
    const rows = await db
      .select({
        parentTaskId: tasks.parentTaskId,
        id: tasks.id,
        taskKey: tasks.taskKey,
        summary: tasks.summary,
        status: tasks.status,
        priority: tasks.priority,
        estimation: tasks.estimationMinutes,
      })
      .from(tasks)
      .where(inArray(tasks.parentTaskId, taskIds))
      .orderBy(asc(tasks.position));
    for (const { parentTaskId, ...subtask } of rows) {
      if (!parentTaskId) continue;
      subtasks.set(parentTaskId, [
        ...(subtasks.get(parentTaskId) ?? []),
        subtask,
      ]);
    }
    return subtasks;
  }

  private async slotsByTask(taskIds: string[]) {
    const slots = new Map<string, ExecutionSuggestion["scheduleSlots"]>();
    if (taskIds.length === 0) return slots;
    const rows = await this.db
      .select()
      .from(taskScheduleSlots)
      .where(inArray(taskScheduleSlots.taskId, taskIds))
      .orderBy(asc(taskScheduleSlots.startAt));
    for (const row of rows) {
      const slot = {
        id: row.id,
        startAt: row.startAt.toISOString(),
        endAt: row.endAt.toISOString(),
        retiredAt: toIso(row.retiredAt),
      };
      slots.set(row.taskId, [...(slots.get(row.taskId) ?? []), slot]);
    }
    return slots;
  }

  private async actualTimeByTask(db: ExecutionDb, taskIds: string[]) {
    const totals = new Map<string, number>();
    if (taskIds.length === 0) return totals;
    const rows = await db
      .select({
        taskId: executionSessionTasks.taskId,
        intervals: executionSessionTasks.intervals,
      })
      .from(executionSessionTasks)
      .where(inArray(executionSessionTasks.taskId, taskIds));
    const now = new Date();
    for (const row of rows) {
      totals.set(
        row.taskId,
        (totals.get(row.taskId) ?? 0) +
          sumIntervalSeconds(row.intervals ?? [], now),
      );
    }
    return totals;
  }
}

function mergeIntervals(intervals: ExecutionInterval[]): ExecutionInterval[] {
  const sorted = intervals
    .map((interval) => ({
      start: Date.parse(interval.startedAt),
      end: interval.endedAt == null ? Infinity : Date.parse(interval.endedAt),
    }))
    .filter(
      (interval) =>
        Number.isFinite(interval.start) &&
        !Number.isNaN(interval.end) &&
        interval.end > interval.start,
    )
    .sort((left, right) => left.start - right.start);
  const merged: Array<{ start: number; end: number }> = [];
  for (const interval of sorted) {
    const last = merged[merged.length - 1];
    if (last && interval.start <= last.end)
      last.end = Math.max(last.end, interval.end);
    else merged.push({ ...interval });
  }
  return merged.map((interval) => ({
    startedAt: new Date(interval.start).toISOString(),
    endedAt:
      interval.end === Infinity ? null : new Date(interval.end).toISOString(),
  }));
}

function uniqueIntervalSeconds(intervals: ExecutionInterval[], now: Date) {
  return sumIntervalSeconds(mergeIntervals(intervals), now);
}

function queueTask(
  { task, ...place }: QueueTaskRow,
  details: Pick<ExecutionQueueTask, "actualTime" | "subtasks">,
): ExecutionQueueTask {
  return {
    id: task.id,
    taskKey: task.taskKey,
    summary: task.summary,
    status: task.status,
    priority: task.priority,
    estimation: task.estimationMinutes,
    dueDate: toIso(task.dueDate),
    spaceId: place.spaceId,
    spaceName: place.spaceName,
    sectionName: place.sectionName,
    isDefaultSection: place.isDefaultSection,
    stageName: place.stageName,
    parent: place.parent,
    ...details,
  };
}

function taskRefs(
  links: ExecutionSessionTaskRow[],
  details: ExecutionCurrent[],
): ExecutionTaskRef[] {
  return links.flatMap((link) => {
    const task = details.find((detail) => detail.id === link.taskId);
    if (!task) return [];
    return [{ id: task.id, taskKey: task.taskKey, summary: task.summary }];
  });
}

function focusedTask(links: ExecutionSessionTaskRow[]) {
  let latest: { taskId: string; startedAt: string } | null = null;
  for (const link of links) {
    for (const interval of link.intervals ?? []) {
      if (interval.endedAt == null) return link.taskId;
      if (!latest || interval.startedAt > latest.startedAt) {
        latest = { taskId: link.taskId, startedAt: interval.startedAt };
      }
    }
  }
  return latest?.taskId ?? links[0]?.taskId ?? null;
}

function sameTaskIds(queuedIds: string[], taskIds: string[]) {
  if (queuedIds.length !== taskIds.length) return false;
  if (new Set(taskIds).size !== taskIds.length) return false;
  const queued = new Set(queuedIds);
  return taskIds.every((taskId) => queued.has(taskId));
}

type ExecutionDb = Pick<
  NodePgDatabase,
  "select" | "insert" | "update" | "delete"
>;

/** The tasks whose time stopped last, so a pause keeps the chosen ones; all when none has time yet. */
function lastTracked<Link extends { intervals: ExecutionInterval[] }>(
  links: Link[],
) {
  const stoppedAt = links.map((link) =>
    Math.max(
      0,
      ...link.intervals.map((interval) =>
        interval.endedAt ? Date.parse(interval.endedAt) : 0,
      ),
    ),
  );
  const latest = Math.max(...stoppedAt);
  return links.filter((_link, index) => stoppedAt[index] === latest);
}

/** Title and notes can change while the session runs; its time cannot. */
export function isTextOnlySessionUpdate(body: UpdateExecutionSessionBody) {
  return (
    (body.title !== undefined || body.notes !== undefined) &&
    body.startedAt == null &&
    body.endedAt == null
  );
}

export function formatExecutionSessionTitle(
  spaceName: string | null,
  taskKeys: readonly string[],
) {
  const name = spaceName?.trim() || "Execution";
  const keys = taskKeys.map((taskKey) => taskKey.trim()).filter(Boolean);
  if (keys.length === 0) return clipSessionTitle(name);
  for (let count = keys.length; count >= 1; count -= 1) {
    const hidden = keys.length - count;
    const listed = keys.slice(0, count).join(", ");
    const body = hidden > 0 ? `${listed}, +${hidden}` : listed;
    const title = `${name} (${body})`;
    if (title.length <= TEXT_LIMITS.name) return title;
  }
  return clipSessionTitle(`${name} (+${keys.length})`);
}

function clipSessionTitle(title: string) {
  if (title.length <= TEXT_LIMITS.name) return title;
  return `${title.slice(0, TEXT_LIMITS.name - 1)}…`;
}

export function normalizeSessionTitle(title: string) {
  const trimmed = title.trim();
  return trimmed.length === 0 ? null : trimmed;
}

export function intervalsOverlapRange(
  intervals: ExecutionInterval[],
  from: Date,
  to: Date,
) {
  const fromMs = from.getTime();
  const toMs = to.getTime();
  return intervals.some((interval) => {
    const started = Date.parse(interval.startedAt);
    if (!Number.isFinite(started) || started >= toMs) return false;
    if (interval.endedAt == null) return true;
    const ended = Date.parse(interval.endedAt);
    return Number.isFinite(ended) && ended > fromMs;
  });
}

type QueueTaskRow = { task: TaskRow } & Pick<
  ExecutionQueueTask,
  | "spaceId"
  | "spaceName"
  | "sectionName"
  | "isDefaultSection"
  | "stageName"
  | "parent"
>;
