import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Optional,
} from "@nestjs/common";
import { and, eq, inArray } from "drizzle-orm";
import { randomUUID } from "crypto";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { RelationEntityType } from "@repo/api/todex";
import type {
  CreateDocFolderBody,
  DeleteDocFolderPreview,
  UpdateDocFolderBody,
} from "@repo/api/todex";

import { DRIZZLE_DB } from "../../db/tokens";
import { docFolders, docs, docDatabases, spaces } from "../../db/schema";
import type { DocFolderRow } from "../../db/schema";
import { mapDocFolder } from "../../db/mappers";
import { moveHostedDatabases } from "../docs/docs.service";
import { ContentIndexQueue } from "../content-index/content-index.queue";
import { RelationsService } from "../relations/relations.service";
import { WorkspaceService } from "../workspace/workspace.service";

type Db = Pick<NodePgDatabase, "select">;


@Injectable()
export class DocFoldersService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: NodePgDatabase,
    private readonly workspaceService: WorkspaceService,
    private readonly relations: RelationsService,
    @Optional() private readonly contentIndex?: ContentIndexQueue,
  ) {}

  async list(workspaceId: string, spaceId?: string) {
    const rows = await this.db
      .select()
      .from(docFolders)
      .where(
        spaceId
          ? and(
              eq(docFolders.workspaceId, workspaceId),
              eq(docFolders.spaceId, spaceId),
            )
          : eq(docFolders.workspaceId, workspaceId),
      );
    return rows.map(mapDocFolder);
  }

  async create(workspaceId: string, body: CreateDocFolderBody) {
    await this.requireSpace(workspaceId, body.spaceId);
    const parentId = body.parentId ?? null;
    if (parentId) {
      const parent = await this.requireInWorkspace(workspaceId, parentId);
      if (parent.spaceId !== body.spaceId) {
        throw new BadRequestException("Parent folder is not in this space");
      }
    }
    const now = new Date();
    const [created] = await this.db
      .insert(docFolders)
      .values({
        id: randomUUID(),
        workspaceId,
        spaceId: body.spaceId,
        parentId,
        name: body.name,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    if (!created) throw new ForbiddenException();
    await this.workspaceService.bumpUpdatedAt(workspaceId);
    return mapDocFolder(created);
  }

  async update(
    workspaceId: string,
    folderId: string,
    body: UpdateDocFolderBody,
  ) {
    const existing = await this.requireInWorkspace(workspaceId, folderId);
    const target = await this.moveTarget(workspaceId, existing, body);
    const updated = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(docFolders)
        .set({
          ...(body.name !== undefined ? { name: body.name } : {}),
          parentId: target.parentId,
          spaceId: target.spaceId,
          updatedAt: new Date(),
        })
        .where(eq(docFolders.id, existing.id))
        .returning();
      if (target.spaceId !== existing.spaceId) {
        const folderIds = await this.subtreeIds(tx, existing.id);
        await tx
          .update(docFolders)
          .set({ spaceId: target.spaceId })
          .where(inArray(docFolders.id, folderIds));
        const moved = await tx
          .update(docs)
          .set({ spaceId: target.spaceId })
          .where(inArray(docs.folderId, folderIds))
          .returning({ id: docs.id });
        await moveHostedDatabases(
          tx,
          moved.map((doc) => doc.id),
          target.spaceId,
        );
      }
      return row;
    });
    if (!updated) throw new ForbiddenException();
    await this.workspaceService.bumpUpdatedAt(workspaceId);
    return mapDocFolder(updated);
  }

  /** Where the folder ends up; refuses moving a folder into itself or a descendant. */
  private async moveTarget(
    workspaceId: string,
    existing: DocFolderRow,
    body: UpdateDocFolderBody,
  ) {
    if (body.parentId) {
      const parent = await this.requireInWorkspace(workspaceId, body.parentId);
      if (body.spaceId && body.spaceId !== parent.spaceId) {
        throw new BadRequestException("Parent folder is not in this space");
      }
      const subtree = await this.subtreeIds(this.db, existing.id);
      if (subtree.includes(parent.id)) {
        throw new BadRequestException(
          "A folder cannot move into itself or its subfolders",
        );
      }
      return { parentId: parent.id, spaceId: parent.spaceId };
    }
    const spaceId = body.spaceId ?? existing.spaceId;
    if (spaceId !== existing.spaceId) {
      await this.requireSpace(workspaceId, spaceId);
      return { parentId: null, spaceId };
    }
    return {
      parentId: body.parentId === null ? null : existing.parentId,
      spaceId,
    };
  }

  async deletePreview(
    workspaceId: string,
    folderId: string,
  ): Promise<DeleteDocFolderPreview> {
    const existing = await this.requireInWorkspace(workspaceId, folderId);
    const folderIds = await this.subtreeIds(this.db, existing.id);
    const docIds = await this.folderDocIds(this.db, folderIds);
    return { folders: folderIds.length - 1, docs: docIds.length };
  }

  /**
   * Deletes the folder, its subfolders and every doc inside them, including the
   * database docs those docs host. Relations and index entries go with them.
   */
  async remove(workspaceId: string, folderId: string) {
    const existing = await this.requireInWorkspace(workspaceId, folderId);
    const removedDocIds = await this.db.transaction(async (tx) => {
      const folderIds = await this.subtreeIds(tx, existing.id);
      const docIds = await this.folderDocIds(tx, folderIds);
      const hosted =
        docIds.length === 0
          ? []
          : await tx
              .select({ id: docs.id })
              .from(docs)
              .innerJoin(
                docDatabases,
                eq(docDatabases.id, docs.databaseId),
              )
              .where(inArray(docDatabases.hostDocId, docIds));
      const ids = [...docIds, ...hosted.map((row) => row.id)];
      // `entity_relations` has no foreign keys, so every delete path clears its own edges —
      // the docs that went with the folders, and the folders themselves.
      await this.relations.deleteTouching(tx, workspaceId, [
        { type: RelationEntityType.DOC, ids },
        { type: RelationEntityType.DOC_FOLDER, ids: folderIds },
      ]);
      if (docIds.length > 0) {
        await tx.delete(docs).where(inArray(docs.id, docIds));
      }
      await tx.delete(docFolders).where(eq(docFolders.id, existing.id));
      return ids;
    });
    await this.workspaceService.bumpUpdatedAt(workspaceId);
    for (const docId of removedDocIds) {
      await this.contentIndex?.enqueue({
        workspaceId,
        sourceType: "doc",
        sourceId: docId,
        removed: true,
      });
    }
  }

  async requireInWorkspace(workspaceId: string, folderId: string) {
    const [row] = await this.db
      .select()
      .from(docFolders)
      .where(eq(docFolders.id, folderId))
      .limit(1);
    if (!row || row.workspaceId !== workspaceId) throw new ForbiddenException();
    return row;
  }

  /** The folder and all its descendants. */
  private async subtreeIds(db: Db, folderId: string) {
    const ids = [folderId];
    let frontier = [folderId];
    while (frontier.length > 0) {
      const children = await db
        .select({ id: docFolders.id })
        .from(docFolders)
        .where(inArray(docFolders.parentId, frontier));
      frontier = children.map((child) => child.id);
      ids.push(...frontier);
    }
    return ids;
  }

  private async folderDocIds(db: Db, folderIds: string[]) {
    const rows = await db
      .select({ id: docs.id })
      .from(docs)
      .where(inArray(docs.folderId, folderIds));
    return rows.map((row) => row.id);
  }

  private async requireSpace(workspaceId: string, spaceId: string) {
    const [space] = await this.db
      .select({ id: spaces.id, isInbox: spaces.isInbox })
      .from(spaces)
      .where(and(eq(spaces.id, spaceId), eq(spaces.workspaceId, workspaceId)))
      .limit(1);
    if (!space) throw new ForbiddenException();
    if (space.isInbox) {
      throw new BadRequestException("Inbox cannot have a document folder");
    }
  }
}
