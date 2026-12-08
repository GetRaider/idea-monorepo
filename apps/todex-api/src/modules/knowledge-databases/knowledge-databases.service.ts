import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from "@nestjs/common";
import { and, asc, eq, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { DocType } from "@repo/api/todex";
import type {
  CreateKnowledgeDatabase,
  CreateKnowledgeProperty,
  KnowledgeCellValue,
  KnowledgeDatabase,
  KnowledgePropertyType,
  RenameKnowledgeDatabase,
  UpdateKnowledgeProperty,
  UpdateKnowledgeView,
} from "@repo/api/todex";

import {
  docs,
  knowledgeDatabaseProperties,
  knowledgeDatabases,
  knowledgeDatabaseViews,
} from "../../db/schema";
import { DRIZZLE_DB } from "../../db/tokens";
import { ContentIndexQueue } from "../content-index/content-index.queue";
import { DocsService } from "../docs/docs.service";
import { validateKnowledgeCell } from "./knowledge-cell";

const MAX_DATABASE_DOCS = 5000;

function validateOptions(options: string[]) {
  if (
    new Set(options.map((item) => item.toLowerCase())).size !== options.length
  ) {
    throw new BadRequestException("Property options must be unique");
  }
}

function hasValue(value: KnowledgeCellValue | undefined) {
  return (
    value !== undefined &&
    value !== null &&
    value !== "" &&
    (!Array.isArray(value) || value.length > 0)
  );
}

@Injectable()
export class KnowledgeDatabasesService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: NodePgDatabase,
    private readonly docsService: DocsService,
    @Optional() private readonly contentIndex?: ContentIndexQueue,
  ) {}

  private async requireDatabase(workspaceId: string, databaseId: string) {
    const [database] = await this.db
      .select()
      .from(knowledgeDatabases)
      .where(
        and(
          eq(knowledgeDatabases.id, databaseId),
          eq(knowledgeDatabases.workspaceId, workspaceId),
        ),
      )
      .limit(1);
    if (!database) throw new NotFoundException("Knowledge database not found");
    return database;
  }

  async get(
    workspaceId: string,
    databaseId: string,
  ): Promise<KnowledgeDatabase> {
    const database = await this.requireDatabase(workspaceId, databaseId);
    const [properties, rows, views] = await Promise.all([
      this.db
        .select()
        .from(knowledgeDatabaseProperties)
        .where(eq(knowledgeDatabaseProperties.databaseId, databaseId))
        .orderBy(asc(knowledgeDatabaseProperties.position)),
      this.db
        .select({
          id: docs.id,
          title: docs.title,
          properties: docs.properties,
          position: docs.position,
          updatedAt: docs.updatedAt,
        })
        .from(docs)
        .where(eq(docs.databaseId, databaseId))
        .orderBy(asc(docs.position)),
      this.db
        .select()
        .from(knowledgeDatabaseViews)
        .where(eq(knowledgeDatabaseViews.databaseId, databaseId)),
    ]);
    const view = views[0];
    if (!view) throw new NotFoundException("Database view not found");
    const titleProperty = properties.find((p) => p.type === "title");
    return {
      id: database.id,
      workspaceId: database.workspaceId,
      spaceId: database.spaceId,
      hostDocId: database.hostDocId,
      name: database.name,
      properties: properties.map((p) => ({
        id: p.id,
        databaseId: p.databaseId,
        name: p.name,
        type: p.type,
        options: p.options,
        position: p.position,
      })),
      docs: rows.map((row) => ({
        id: row.id,
        databaseId,
        title: row.title,
        cells: titleProperty
          ? { ...row.properties, [titleProperty.id]: row.title }
          : row.properties,
        position: row.position,
        updatedAt: row.updatedAt.toISOString(),
      })),
      view: {
        id: view.id,
        databaseId: view.databaseId,
        name: view.name,
        kind: view.kind,
        sorts: view.sorts,
        filters: view.filters,
      },
    };
  }

  async create(workspaceId: string, body: CreateKnowledgeDatabase) {
    const [host] = await this.db
      .select({
        id: docs.id,
        spaceId: docs.spaceId,
        type: docs.type,
        databaseId: docs.databaseId,
      })
      .from(docs)
      .where(
        and(eq(docs.id, body.hostDocId), eq(docs.workspaceId, workspaceId)),
      )
      .limit(1);
    if (!host) throw new NotFoundException("Host doc not found");
    if (host.type !== DocType.COMMON) {
      throw new BadRequestException("Only Knowledge docs can hold a database");
    }
    if (host.databaseId) {
      throw new BadRequestException("A database doc cannot hold a database");
    }
    const id = randomUUID();
    await this.db.transaction(async (tx) => {
      await tx.insert(knowledgeDatabases).values({
        id,
        workspaceId,
        spaceId: host.spaceId,
        hostDocId: host.id,
        name: body.name,
      });
      await tx.insert(knowledgeDatabaseProperties).values({
        id: randomUUID(),
        databaseId: id,
        name: "Name",
        type: "title",
        options: [],
        position: 0,
      });
      await tx.insert(knowledgeDatabaseViews).values({
        id: randomUUID(),
        databaseId: id,
        name: "Table",
        kind: "table",
        sorts: [],
        filters: [],
      });
    });
    await this.reindexHostDoc(workspaceId, host.id);
    return this.get(workspaceId, id);
  }

  async rename(
    workspaceId: string,
    databaseId: string,
    body: RenameKnowledgeDatabase,
  ) {
    const database = await this.requireDatabase(workspaceId, databaseId);
    await this.db
      .update(knowledgeDatabases)
      .set({ name: body.name, updatedAt: new Date() })
      .where(eq(knowledgeDatabases.id, databaseId));
    await this.reindexHostDoc(workspaceId, database.hostDocId);
    return this.get(workspaceId, databaseId);
  }

  async addProperty(
    workspaceId: string,
    databaseId: string,
    body: CreateKnowledgeProperty,
  ) {
    const database = await this.requireDatabase(workspaceId, databaseId);
    validateOptions(body.options);
    await this.db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${databaseId}))`,
      );
      const props = await tx
        .select()
        .from(knowledgeDatabaseProperties)
        .where(eq(knowledgeDatabaseProperties.databaseId, databaseId));
      if (props.length >= 50)
        throw new BadRequestException("Maximum 50 properties");
      if (props.some((p) => p.name.toLowerCase() === body.name.toLowerCase())) {
        throw new BadRequestException("Property name already exists");
      }
      await tx.insert(knowledgeDatabaseProperties).values({
        id: randomUUID(),
        databaseId,
        name: body.name,
        type: body.type,
        options: body.options,
        position: Math.max(-1, ...props.map((p) => p.position)) + 1,
      });
    });
    await this.reindexHostDoc(workspaceId, database.hostDocId);
    return this.get(workspaceId, databaseId);
  }

  async updateProperty(
    workspaceId: string,
    databaseId: string,
    propertyId: string,
    body: UpdateKnowledgeProperty,
  ) {
    const database = await this.requireDatabase(workspaceId, databaseId);
    await this.db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${databaseId}))`,
      );
      const [property] = await tx
        .select()
        .from(knowledgeDatabaseProperties)
        .where(
          and(
            eq(knowledgeDatabaseProperties.id, propertyId),
            eq(knowledgeDatabaseProperties.databaseId, databaseId),
          ),
        )
        .limit(1);
      if (!property) throw new NotFoundException("Property not found");
      if (property.type === "title" && body.type) {
        throw new BadRequestException("Title property type cannot be changed");
      }
      const nextType: KnowledgePropertyType = body.type ?? property.type;
      const nextOptions = body.options ?? property.options;
      validateOptions(nextOptions);
      if (body.name && body.name !== property.name) {
        const other = await tx
          .select()
          .from(knowledgeDatabaseProperties)
          .where(eq(knowledgeDatabaseProperties.databaseId, databaseId));
        if (
          other.some(
            (p) =>
              p.id !== propertyId &&
              p.name.toLowerCase() === body.name!.toLowerCase(),
          )
        ) {
          throw new BadRequestException("Property name already exists");
        }
      }
      if (property.type !== "title") {
        const rows = await tx
          .select({ properties: docs.properties })
          .from(docs)
          .where(eq(docs.databaseId, databaseId));
        if (
          nextType !== property.type &&
          rows.some((row) => hasValue(row.properties[propertyId]))
        ) {
          throw new BadRequestException(
            "Clear existing cell values before changing the property type",
          );
        }
        for (const row of rows) {
          const value = row.properties[propertyId];
          if (value !== undefined && value !== null) {
            validateKnowledgeCell(
              { type: nextType, options: nextOptions },
              value,
            );
          }
        }
      }
      await tx
        .update(knowledgeDatabaseProperties)
        .set({
          ...(body.name ? { name: body.name } : {}),
          type: nextType,
          options: nextOptions,
        })
        .where(eq(knowledgeDatabaseProperties.id, propertyId));
    });
    await this.reindexHostDoc(workspaceId, database.hostDocId);
    return this.get(workspaceId, databaseId);
  }

  async deleteProperty(
    workspaceId: string,
    databaseId: string,
    propertyId: string,
  ) {
    const database = await this.requireDatabase(workspaceId, databaseId);
    await this.db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${databaseId}))`,
      );
      const [property] = await tx
        .select()
        .from(knowledgeDatabaseProperties)
        .where(
          and(
            eq(knowledgeDatabaseProperties.id, propertyId),
            eq(knowledgeDatabaseProperties.databaseId, databaseId),
          ),
        )
        .limit(1);
      if (!property) throw new NotFoundException("Property not found");
      if (property.type === "title")
        throw new BadRequestException("Cannot remove title property");
      await tx
        .delete(knowledgeDatabaseProperties)
        .where(eq(knowledgeDatabaseProperties.id, propertyId));
      await tx
        .update(docs)
        .set({ properties: sql`${docs.properties} - ${propertyId}::text` })
        .where(eq(docs.databaseId, databaseId));
      const views = await tx
        .select()
        .from(knowledgeDatabaseViews)
        .where(eq(knowledgeDatabaseViews.databaseId, databaseId));
      for (const view of views) {
        await tx
          .update(knowledgeDatabaseViews)
          .set({
            sorts: view.sorts.filter((s) => s.propertyId !== propertyId),
            filters: view.filters.filter((f) => f.propertyId !== propertyId),
          })
          .where(eq(knowledgeDatabaseViews.id, view.id));
      }
    });
    await this.reindexHostDoc(workspaceId, database.hostDocId);
    return this.get(workspaceId, databaseId);
  }

  /** Deletes the database and its docs; each doc's relations and index entry go with it. */
  async remove(workspaceId: string, databaseId: string) {
    const database = await this.requireDatabase(workspaceId, databaseId);
    const rows = await this.db
      .select({ id: docs.id })
      .from(docs)
      .where(eq(docs.databaseId, databaseId));
    for (const row of rows) await this.docsService.remove(workspaceId, row.id);
    await this.db
      .delete(knowledgeDatabases)
      .where(eq(knowledgeDatabases.id, databaseId));
    await this.reindexHostDoc(workspaceId, database.hostDocId);
  }

  async addDoc(workspaceId: string, databaseId: string) {
    const database = await this.requireDatabase(workspaceId, databaseId);
    const [stats] = await this.db
      .select({
        count: sql<number>`count(*)::int`,
        maxPosition: sql<number>`coalesce(max(${docs.position}), -1)::int`,
      })
      .from(docs)
      .where(eq(docs.databaseId, databaseId));
    if ((stats?.count ?? 0) >= MAX_DATABASE_DOCS) {
      throw new BadRequestException(
        `Maximum ${MAX_DATABASE_DOCS} docs per database`,
      );
    }
    await this.docsService.create(
      workspaceId,
      {
        type: DocType.COMMON,
        title: "Untitled",
        spaceId: database.spaceId,
      },
      { databaseId, position: (stats?.maxPosition ?? -1) + 1 },
    );
    await this.reindexHostDoc(workspaceId, database.hostDocId);
    return this.get(workspaceId, databaseId);
  }

  async updateView(
    workspaceId: string,
    databaseId: string,
    body: UpdateKnowledgeView,
  ) {
    const database = await this.get(workspaceId, databaseId);
    const propertyIds = new Set(database.properties.map((p) => p.id));
    for (const sort of body.sorts ?? []) {
      if (!propertyIds.has(sort.propertyId))
        throw new BadRequestException("Unknown sort property");
    }
    for (const filter of body.filters ?? []) {
      if (!propertyIds.has(filter.propertyId))
        throw new BadRequestException("Unknown filter property");
      if (
        filter.operator !== "is_empty" &&
        filter.operator !== "not_empty" &&
        filter.value === undefined
      ) {
        throw new BadRequestException("Filter value is required");
      }
      if (
        filter.operator === "greater_than" ||
        filter.operator === "less_than"
      ) {
        const property = database.properties.find(
          (p) => p.id === filter.propertyId,
        );
        if (property?.type !== "date" && property?.type !== "number") {
          throw new BadRequestException(
            "Comparison requires number or date property",
          );
        }
      }
    }
    await this.db
      .update(knowledgeDatabaseViews)
      .set({
        ...(body.sorts ? { sorts: body.sorts } : {}),
        ...(body.filters ? { filters: body.filters } : {}),
      })
      .where(eq(knowledgeDatabaseViews.id, database.view.id));
    return this.get(workspaceId, databaseId);
  }

  private async reindexHostDoc(workspaceId: string, hostDocId: string) {
    await this.contentIndex?.enqueue({
      workspaceId,
      sourceType: "doc",
      sourceId: hostDocId,
    });
  }
}
