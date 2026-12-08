import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { randomUUID } from "crypto";
import type {
  CreateCalendarEventTemplateBody,
  UpdateCalendarEventTemplateBody,
} from "@repo/api/todex";

import { mapCalendarEventTemplate } from "../../db/mappers";
import {
  calendarEventTemplates,
  calendarEventTemplateTasks,
  spaces,
} from "../../db/schema";
import { DRIZZLE_DB } from "../../db/tokens";
import { assertTaskScope, lockWorkspaceTasks } from "./calendar-scope";

@Injectable()
export class CalendarTemplatesService {
  constructor(@Inject(DRIZZLE_DB) private readonly db: NodePgDatabase) {}

  async list(workspaceId: string) {
    const rows = await this.db
      .select()
      .from(calendarEventTemplates)
      .where(eq(calendarEventTemplates.workspaceId, workspaceId))
      .orderBy(desc(calendarEventTemplates.updatedAt));
    const scopes = await this.scopesOf(rows.map((row) => row.id));
    return rows.map((row) =>
      mapCalendarEventTemplate(row, scopes.get(row.id) ?? []),
    );
  }

  async create(workspaceId: string, body: CreateCalendarEventTemplateBody) {
    if (body.spaceId) await this.requireSpace(workspaceId, body.spaceId);
    const taskScope = body.taskScope ?? [];
    const now = new Date();
    const [created] = await this.db.transaction(async (tx) => {
      const locked = await lockWorkspaceTasks(tx, workspaceId, taskScope);
      assertTaskScope({
        spaceId: body.spaceId ?? null,
        taskIds: taskScope,
        tasks: locked,
      });
      const inserted = await tx
        .insert(calendarEventTemplates)
        .values({
          id: randomUUID(),
          workspaceId,
          title: body.title,
          durationMinutes: body.durationMinutes,
          description: body.description ?? "",
          spaceId: body.spaceId ?? null,
          createdAt: now,
          updatedAt: now,
        })
        .returning();
      const [row] = inserted;
      if (row) await writeTemplateScope(tx, row.id, taskScope);
      return inserted;
    });
    if (!created) throw new NotFoundException("Calendar template");
    return mapCalendarEventTemplate(created, taskScope);
  }

  async update(
    workspaceId: string,
    templateId: string,
    body: UpdateCalendarEventTemplateBody,
  ) {
    const existing = await this.require(workspaceId, templateId);
    if (body.spaceId) await this.requireSpace(workspaceId, body.spaceId);
    const nextSpaceId =
      body.spaceId === undefined ? existing.spaceId : body.spaceId;
    const nextScope = body.taskScope ?? (await this.scopeOf(templateId));
    const [updated] = await this.db.transaction(async (tx) => {
      const locked = await lockWorkspaceTasks(tx, workspaceId, nextScope);
      assertTaskScope({
        spaceId: nextSpaceId,
        taskIds: nextScope,
        tasks: locked,
      });
      await tx
        .select({ id: calendarEventTemplates.id })
        .from(calendarEventTemplates)
        .where(eq(calendarEventTemplates.id, templateId))
        .for("update");
      if (body.taskScope !== undefined) {
        await writeTemplateScope(tx, templateId, body.taskScope);
      }
      return tx
        .update(calendarEventTemplates)
        .set({
          ...(body.title !== undefined ? { title: body.title } : {}),
          ...(body.durationMinutes !== undefined
            ? { durationMinutes: body.durationMinutes }
            : {}),
          ...(body.description !== undefined
            ? { description: body.description }
            : {}),
          ...(body.spaceId !== undefined ? { spaceId: body.spaceId } : {}),
          updatedAt: new Date(),
        })
        .where(eq(calendarEventTemplates.id, templateId))
        .returning();
    });
    if (!updated) throw new NotFoundException("Calendar template");
    return mapCalendarEventTemplate(updated, nextScope);
  }

  async remove(workspaceId: string, templateId: string) {
    await this.require(workspaceId, templateId);
    await this.db
      .delete(calendarEventTemplates)
      .where(eq(calendarEventTemplates.id, templateId));
  }

  private async require(workspaceId: string, templateId: string) {
    const [row] = await this.db
      .select()
      .from(calendarEventTemplates)
      .where(
        and(
          eq(calendarEventTemplates.id, templateId),
          eq(calendarEventTemplates.workspaceId, workspaceId),
        ),
      );
    if (!row) throw new NotFoundException("Calendar template");
    return row;
  }

  /** A template's Task scope, in order. */
  private async scopeOf(templateId: string): Promise<string[]> {
    return (await this.scopesOf([templateId])).get(templateId) ?? [];
  }

  private async scopesOf(templateIds: string[]) {
    const scopes = new Map<string, string[]>();
    if (templateIds.length === 0) return scopes;
    const rows = await this.db
      .select({
        templateId: calendarEventTemplateTasks.templateId,
        taskId: calendarEventTemplateTasks.taskId,
      })
      .from(calendarEventTemplateTasks)
      .where(inArray(calendarEventTemplateTasks.templateId, templateIds))
      .orderBy(asc(calendarEventTemplateTasks.position));
    for (const row of rows) {
      const current = scopes.get(row.templateId) ?? [];
      current.push(row.taskId);
      scopes.set(row.templateId, current);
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

/** Replaces a template's scope; `position` keeps the order the client sent. */
async function writeTemplateScope(
  tx: NodePgDatabase,
  templateId: string,
  taskIds: string[],
) {
  await tx
    .delete(calendarEventTemplateTasks)
    .where(eq(calendarEventTemplateTasks.templateId, templateId));
  if (taskIds.length === 0) return;
  await tx.insert(calendarEventTemplateTasks).values(
    taskIds.map((taskId, position) => ({ templateId, taskId, position })),
  );
}
