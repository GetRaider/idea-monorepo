import { ForbiddenException, Inject, Injectable } from "@nestjs/common";
import { randomUUID } from "crypto";
import { and, asc, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { templateContent } from "@repo/api/todex";
import type {
  CreateDocTemplateBody,
  DocTemplate,
  UpdateDocTemplateBody,
} from "@repo/api/todex";

import { docTemplates, spaces } from "../../db/schema";
import { DRIZZLE_DB } from "../../db/tokens";

@Injectable()
export class DocTemplatesService {
  constructor(@Inject(DRIZZLE_DB) private readonly db: NodePgDatabase) {}

  async list(workspaceId: string) {
    const rows = await this.db
      .select()
      .from(docTemplates)
      .where(eq(docTemplates.workspaceId, workspaceId))
      .orderBy(asc(docTemplates.name), asc(docTemplates.createdAt));
    return rows.map(mapDocTemplate);
  }

  async create(workspaceId: string, body: CreateDocTemplateBody) {
    if (body.spaceId) await this.requireSpace(workspaceId, body.spaceId);
    const [created] = await this.db
      .insert(docTemplates)
      .values({
        id: randomUUID(),
        workspaceId,
        spaceId: body.spaceId ?? null,
        name: body.name,
        description: body.description,
        content: templateContent(body.content),
      })
      .returning();
    if (!created) throw new ForbiddenException();
    return mapDocTemplate(created);
  }

  async update(
    workspaceId: string,
    templateId: string,
    body: UpdateDocTemplateBody,
  ) {
    const [updated] = await this.db
      .update(docTemplates)
      .set({
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.description !== undefined
          ? { description: body.description }
          : {}),
        ...(body.content !== undefined
          ? { content: templateContent(body.content) }
          : {}),
        updatedAt: new Date(),
      })
      .where(inWorkspace(workspaceId, templateId))
      .returning();
    if (!updated) throw new ForbiddenException();
    return mapDocTemplate(updated);
  }

  async remove(workspaceId: string, templateId: string) {
    const removed = await this.db
      .delete(docTemplates)
      .where(inWorkspace(workspaceId, templateId))
      .returning({ id: docTemplates.id });
    if (removed.length === 0) throw new ForbiddenException();
  }

  private async requireSpace(workspaceId: string, spaceId: string) {
    const [space] = await this.db
      .select({ id: spaces.id })
      .from(spaces)
      .where(and(eq(spaces.id, spaceId), eq(spaces.workspaceId, workspaceId)))
      .limit(1);
    if (!space) throw new ForbiddenException();
  }
}

function inWorkspace(workspaceId: string, templateId: string) {
  return and(
    eq(docTemplates.id, templateId),
    eq(docTemplates.workspaceId, workspaceId),
  );
}

function mapDocTemplate(row: typeof docTemplates.$inferSelect): DocTemplate {
  return {
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
