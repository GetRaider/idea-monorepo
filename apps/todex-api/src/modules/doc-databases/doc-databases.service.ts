import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from "@nestjs/common";
import { and, asc, eq, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type {
  CreateDocDatabase,
  RenameDocDatabase,
  CreateDocDatabaseProperty,
  DocDatabaseCellValue,
  DocDatabasePropertyType,
  PatchDocDatabaseCell,
  UpdateDocDatabaseProperty,
  UpdateDocDatabaseView,
  UpdateDocDatabasePage,
} from "@repo/api/todex";
import {
  docDatabases,
  docDatabaseProperties,
  docDatabaseRows,
  docDatabaseViews,
  docs,
  spaces,
} from "../../db/schema";
import { DRIZZLE_DB } from "../../db/tokens";
import { ContentIndexQueue } from "../content-index/content-index.queue";

type PropertyRow = typeof docDatabaseProperties.$inferSelect;

export function validateDocDatabaseCell(
  property: Pick<PropertyRow, "type" | "options">,
  value: DocDatabaseCellValue,
): DocDatabaseCellValue {
  if (value === null) return null;
  switch (property.type) {
    case "title":
    case "text":
      if (typeof value === "string") return value;
      break;
    case "number":
      if (typeof value === "number" && Number.isFinite(value)) return value;
      break;
    case "checkbox":
      if (typeof value === "boolean") return value;
      break;
    case "date":
      if (
        typeof value === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(value) &&
        !Number.isNaN(Date.parse(value)) &&
        new Date(value).toISOString().slice(0, 10) === value
      )
        return value;
      break;
    case "select":
      if (typeof value === "string" && property.options.includes(value))
        return value;
      break;
    case "multi_select":
      if (
        Array.isArray(value) &&
        value.every(
          (v) => typeof v === "string" && property.options.includes(v),
        ) &&
        new Set(value).size === value.length
      )
        return value;
      break;
  }
  throw new BadRequestException(
    "Cell value does not match its property type or options",
  );
}

function validateOptions(options: string[]) {
  if (
    new Set(options.map((item) => item.toLowerCase())).size !== options.length
  ) {
    throw new BadRequestException("Property options must be unique");
  }
}

@Injectable()
export class DocDatabasesService {
  constructor(
    @Inject(DRIZZLE_DB) private readonly db: NodePgDatabase,
    @Optional() private readonly contentIndex?: ContentIndexQueue,
  ) {}

  private async requireDatabase(workspaceId: string, databaseId: string) {
    const [database] = await this.db
      .select()
      .from(docDatabases)
      .where(
        and(
          eq(docDatabases.id, databaseId),
          eq(docDatabases.workspaceId, workspaceId),
        ),
      )
      .limit(1);
    if (!database) throw new NotFoundException("Knowledge database not found");
    return database;
  }

  private async requireProperty(databaseId: string, propertyId: string) {
    const [property] = await this.db
      .select()
      .from(docDatabaseProperties)
      .where(
        and(
          eq(docDatabaseProperties.databaseId, databaseId),
          eq(docDatabaseProperties.id, propertyId),
        ),
      )
      .limit(1);
    if (!property) throw new NotFoundException("Property not found");
    return property;
  }

  async get(workspaceId: string, databaseId: string) {
    const database = await this.requireDatabase(workspaceId, databaseId);
    const [properties, rows, views] = await Promise.all([
      this.db
        .select()
        .from(docDatabaseProperties)
        .where(eq(docDatabaseProperties.databaseId, databaseId))
        .orderBy(asc(docDatabaseProperties.position)),
      this.db
        .select()
        .from(docDatabaseRows)
        .where(eq(docDatabaseRows.databaseId, databaseId))
        .orderBy(asc(docDatabaseRows.position)),
      this.db
        .select()
        .from(docDatabaseViews)
        .where(eq(docDatabaseViews.databaseId, databaseId)),
    ]);
    const view = views[0];
    if (!view) throw new NotFoundException("Database view not found");
    return {
      id: database.id,
      workspaceId: database.workspaceId,
      spaceId: database.spaceId,
      name: database.name,
      properties: properties.map((p) => ({
        id: p.id,
        databaseId: p.databaseId,
        name: p.name,
        type: p.type,
        options: p.options,
        position: p.position,
      })),
      rows: rows.map((row) => ({
        id: row.id,
        databaseId: row.databaseId,
        cells: row.cells,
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

  async create(workspaceId: string, body: CreateDocDatabase) {
    const [space] = await this.db
      .select({ id: spaces.id })
      .from(spaces)
      .where(
        and(eq(spaces.id, body.spaceId), eq(spaces.workspaceId, workspaceId)),
      )
      .limit(1);
    if (!space) throw new ForbiddenException("Space is outside this workspace");
    const id = randomUUID();
    await this.db.transaction(async (tx) => {
      await tx.insert(docDatabases).values({
        id,
        workspaceId,
        spaceId: body.spaceId,
        name: body.name,
      });
      await tx.insert(docDatabaseProperties).values({
        id: randomUUID(),
        databaseId: id,
        name: "Name",
        type: "title",
        options: [],
        position: 0,
      });
      await tx.insert(docDatabaseViews).values({
        id: randomUUID(),
        databaseId: id,
        name: "Table",
        kind: "table",
        sorts: [],
        filters: [],
      });
    });
    return this.get(workspaceId, id);
  }

  async rename(
    workspaceId: string,
    databaseId: string,
    body: RenameDocDatabase,
  ) {
    await this.requireDatabase(workspaceId, databaseId);
    await this.db
      .update(docDatabases)
      .set({ name: body.name, updatedAt: new Date() })
      .where(
        and(
          eq(docDatabases.id, databaseId),
          eq(docDatabases.workspaceId, workspaceId),
        ),
      );
    await this.reindexEmbeddingDocs(workspaceId, databaseId);
    return this.get(workspaceId, databaseId);
  }

  async addProperty(
    workspaceId: string,
    databaseId: string,
    body: CreateDocDatabaseProperty,
  ) {
    await this.requireDatabase(workspaceId, databaseId);
    validateOptions(body.options);
    const propertyId = randomUUID();
    await this.db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${databaseId}))`,
      );
      const props = await tx
        .select()
        .from(docDatabaseProperties)
        .where(eq(docDatabaseProperties.databaseId, databaseId));
      if (props.length >= 50)
        throw new BadRequestException("Maximum 50 properties");
      if (props.some((p) => p.name.toLowerCase() === body.name.toLowerCase())) {
        throw new BadRequestException("Property name already exists");
      }
      await tx.insert(docDatabaseProperties).values({
        id: propertyId,
        databaseId,
        name: body.name,
        type: body.type,
        options: body.options,
        position: Math.max(-1, ...props.map((p) => p.position)) + 1,
      });
    });
    await this.reindexEmbeddingDocs(workspaceId, databaseId);
    return this.get(workspaceId, databaseId);
  }

  async updateProperty(
    workspaceId: string,
    databaseId: string,
    propertyId: string,
    body: UpdateDocDatabaseProperty,
  ) {
    await this.requireDatabase(workspaceId, databaseId);
    await this.db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${databaseId}))`,
      );
      const [property] = await tx
        .select()
        .from(docDatabaseProperties)
        .where(
          and(
            eq(docDatabaseProperties.id, propertyId),
            eq(docDatabaseProperties.databaseId, databaseId),
          ),
        )
        .limit(1);
      if (!property) throw new NotFoundException("Property not found");
      if (property.type === "title" && body.type) {
        throw new BadRequestException("Title property type cannot be changed");
      }
      const nextType: DocDatabasePropertyType = body.type ?? property.type;
      const nextOptions = body.options ?? property.options;
      validateOptions(nextOptions);
      if (body.name && body.name !== property.name) {
        const other = await tx
          .select()
          .from(docDatabaseProperties)
          .where(eq(docDatabaseProperties.databaseId, databaseId));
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
      if (nextType !== property.type) {
        const rows = await tx
          .select()
          .from(docDatabaseRows)
          .where(eq(docDatabaseRows.databaseId, databaseId));
        if (
          rows.some((row) => {
            const value = row.cells[propertyId];
            return (
              value !== undefined &&
              value !== null &&
              value !== "" &&
              (!Array.isArray(value) || value.length > 0)
            );
          })
        )
          throw new BadRequestException(
            "Clear existing cell values before changing the property type",
          );
      }
      const rows = await tx
        .select()
        .from(docDatabaseRows)
        .where(eq(docDatabaseRows.databaseId, databaseId));
      for (const row of rows) {
        const value = row.cells[propertyId];
        if (value !== undefined && value !== null) {
          validateDocDatabaseCell(
            { type: nextType, options: nextOptions },
            value,
          );
        }
      }
      await tx
        .update(docDatabaseProperties)
        .set({
          ...(body.name ? { name: body.name } : {}),
          type: nextType,
          options: nextOptions,
        })
        .where(eq(docDatabaseProperties.id, propertyId));
    });
    await this.reindexEmbeddingDocs(workspaceId, databaseId);
    return this.get(workspaceId, databaseId);
  }

  async deleteProperty(
    workspaceId: string,
    databaseId: string,
    propertyId: string,
  ) {
    await this.requireDatabase(workspaceId, databaseId);
    await this.db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${databaseId}))`,
      );
      const [property] = await tx
        .select()
        .from(docDatabaseProperties)
        .where(
          and(
            eq(docDatabaseProperties.id, propertyId),
            eq(docDatabaseProperties.databaseId, databaseId),
          ),
        )
        .limit(1);
      if (!property) throw new NotFoundException("Property not found");
      if (property.type === "title")
        throw new BadRequestException("Cannot remove title property");
      await tx
        .delete(docDatabaseProperties)
        .where(eq(docDatabaseProperties.id, propertyId));
      const rows = await tx
        .select()
        .from(docDatabaseRows)
        .where(eq(docDatabaseRows.databaseId, databaseId));
      for (const row of rows) {
        if (!(propertyId in row.cells)) continue;
        const cells = { ...row.cells };
        delete cells[propertyId];
        await tx
          .update(docDatabaseRows)
          .set({ cells })
          .where(eq(docDatabaseRows.id, row.id));
      }
      const views = await tx
        .select()
        .from(docDatabaseViews)
        .where(eq(docDatabaseViews.databaseId, databaseId));
      for (const view of views) {
        await tx
          .update(docDatabaseViews)
          .set({
            sorts: view.sorts.filter((s) => s.propertyId !== propertyId),
            filters: view.filters.filter((f) => f.propertyId !== propertyId),
          })
          .where(eq(docDatabaseViews.id, view.id));
      }
    });
    await this.reindexEmbeddingDocs(workspaceId, databaseId);
    return this.get(workspaceId, databaseId);
  }

  async addRow(workspaceId: string, databaseId: string) {
    await this.requireDatabase(workspaceId, databaseId);
    await this.db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(hashtext(${databaseId}))`,
      );
      const rows = await tx
        .select({ position: docDatabaseRows.position })
        .from(docDatabaseRows)
        .where(eq(docDatabaseRows.databaseId, databaseId));
      if (rows.length >= 5000)
        throw new BadRequestException("Maximum 5000 rows");
      await tx.insert(docDatabaseRows).values({
        id: randomUUID(),
        databaseId,
        cells: {},
        position: Math.max(-1, ...rows.map((row) => row.position)) + 1,
      });
    });
    await this.reindexEmbeddingDocs(workspaceId, databaseId);
    return this.get(workspaceId, databaseId);
  }

  // A row is a page; load content separately so grid loads stay lightweight.
  async getRowPage(workspaceId: string, databaseId: string, rowId: string) {
    const db = await this.requireDatabase(workspaceId, databaseId);
    const [row] = await this.db
      .select()
      .from(docDatabaseRows)
      .where(
        and(
          eq(docDatabaseRows.id, rowId),
          eq(docDatabaseRows.databaseId, databaseId),
        ),
      )
      .limit(1);
    if (!row) throw new NotFoundException("Database page not found");
    const properties = await this.db
      .select()
      .from(docDatabaseProperties)
      .where(eq(docDatabaseProperties.databaseId, databaseId))
      .orderBy(asc(docDatabaseProperties.position));
    return {
      databaseId,
      spaceId: db.spaceId,
      row: {
        id: row.id,
        databaseId: row.databaseId,
        cells: row.cells,
        position: row.position,
        updatedAt: row.updatedAt.toISOString(),
      },
      properties: properties.map((p) => ({
        id: p.id,
        databaseId: p.databaseId,
        name: p.name,
        type: p.type,
        options: p.options,
        position: p.position,
      })),
      content: row.content,
      icon: row.icon,
      cover: row.cover,
      version: row.version,
    };
  }

  async updateRowPage(
    workspaceId: string,
    databaseId: string,
    rowId: string,
    body: UpdateDocDatabasePage,
  ) {
    await this.requireDatabase(workspaceId, databaseId);
    const updated = await this.db
      .update(docDatabaseRows)
      .set({
        ...(body.content !== undefined ? { content: body.content } : {}),
        ...(body.icon !== undefined ? { icon: body.icon } : {}),
        ...(body.cover !== undefined ? { cover: body.cover } : {}),
        version: sql`${docDatabaseRows.version} + 1`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(docDatabaseRows.databaseId, databaseId),
          eq(docDatabaseRows.id, rowId),
          eq(docDatabaseRows.version, body.expectedVersion),
        ),
      )
      .returning({ id: docDatabaseRows.id });
    if (updated.length === 0) {
      const [existing] = await this.db
        .select({ id: docDatabaseRows.id })
        .from(docDatabaseRows)
        .where(
          and(
            eq(docDatabaseRows.databaseId, databaseId),
            eq(docDatabaseRows.id, rowId),
          ),
        )
        .limit(1);
      if (!existing) throw new NotFoundException("Database page not found");
      throw new ConflictException(
        "This page changed elsewhere. Reload to resolve the conflict.",
      );
    }
    await this.reindexEmbeddingDocs(workspaceId, databaseId);
    return this.getRowPage(workspaceId, databaseId, rowId);
  }

  async patchCell(
    workspaceId: string,
    databaseId: string,
    rowId: string,
    body: PatchDocDatabaseCell,
  ) {
    await this.requireDatabase(workspaceId, databaseId);
    const property = await this.requireProperty(databaseId, body.propertyId);
    const value = validateDocDatabaseCell(property, body.value);
    await this.db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(docDatabaseRows)
        .where(
          and(
            eq(docDatabaseRows.id, rowId),
            eq(docDatabaseRows.databaseId, databaseId),
          ),
        )
        .limit(1)
        .for("update");
      if (!row) throw new NotFoundException("Database row not found");
      await tx
        .update(docDatabaseRows)
        .set({
          cells: { ...row.cells, [body.propertyId]: value },
          updatedAt: new Date(),
        })
        .where(eq(docDatabaseRows.id, rowId));
    });
    await this.reindexEmbeddingDocs(workspaceId, databaseId);
    return this.get(workspaceId, databaseId);
  }

  async removeRow(workspaceId: string, databaseId: string, rowId: string) {
    await this.requireDatabase(workspaceId, databaseId);
    const removed = await this.db
      .delete(docDatabaseRows)
      .where(
        and(
          eq(docDatabaseRows.id, rowId),
          eq(docDatabaseRows.databaseId, databaseId),
        ),
      )
      .returning({ id: docDatabaseRows.id });
    if (removed.length === 0)
      throw new NotFoundException("Database row not found");
    await this.reindexEmbeddingDocs(workspaceId, databaseId);
    return this.get(workspaceId, databaseId);
  }

  async updateView(
    workspaceId: string,
    databaseId: string,
    body: UpdateDocDatabaseView,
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
      .update(docDatabaseViews)
      .set({
        ...(body.sorts ? { sorts: body.sorts } : {}),
        ...(body.filters ? { filters: body.filters } : {}),
      })
      .where(eq(docDatabaseViews.id, database.view.id));
    await this.reindexEmbeddingDocs(workspaceId, databaseId);
    return this.get(workspaceId, databaseId);
  }
  private async reindexEmbeddingDocs(workspaceId: string, databaseId: string) {
    if (!this.contentIndex) return;
    // A database block may be nested inside columns or toggles; search recursively.
    const referencing = await this.db
      .select({ id: docs.id })
      .from(docs)
      .where(
        and(
          eq(docs.workspaceId, workspaceId),
          docReferencesDatabase(databaseId),
        ),
      );
    for (const doc of referencing) {
      await this.contentIndex.enqueue({
        workspaceId,
        sourceType: "doc",
        sourceId: doc.id,
      });
    }
  }
}

/**
 * Matches docs whose body embeds the database at any depth. The id must be cast:
 * Postgres cannot infer the type of an untyped parameter inside jsonb_build_object.
 */
export function docReferencesDatabase(databaseId: string) {
  return sql`jsonb_path_exists(${docs.body},
    '$.** ? (@.type == "databaseView" && @.attrs.databaseId == $databaseId)'::jsonpath,
    jsonb_build_object('databaseId', ${databaseId}::text))`;
}
