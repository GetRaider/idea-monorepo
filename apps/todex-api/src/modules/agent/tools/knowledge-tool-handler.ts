import { BadRequestException, Injectable, Optional } from "@nestjs/common";
import {
  DocType,
  KnowledgeCellValueSchema,
  KnowledgeFilterSchema,
  applyKnowledgeView,
  emptyGoalDocBody,
} from "@repo/api/todex";
import type {
  KnowledgeCellValue,
  KnowledgeDatabase,
  KnowledgeProperty,
} from "@repo/api/todex";
import { z } from "zod";

import type { MessageCitation } from "../../../db/schema";
import { DocsService } from "../../docs/docs.service";
import { proseFromText } from "../../docs/prose-from-text";
import { DocFoldersService } from "../../folders/doc-folders.service";
import { KnowledgeDatabasesService } from "../../knowledge-databases/knowledge-databases.service";
import {
  KnowledgeSearch,
  KnowledgeSearchError,
} from "../../mcp/knowledge-search";
import { RelationsService } from "../../relations/relations.service";
import { SpacesService } from "../../spaces/spaces.service";
import type { ToolHandler } from "./tool-handler";

const QUERY_LIMIT = 200;
const id = z.string().min(1);
const title = z.string().trim().min(1).max(200);
const content = z.string().max(20_000);
const folderName = z.string().trim().min(1).max(200);
const propertyValues = z.record(z.string().min(1), KnowledgeCellValueSchema);
const linkedTaskIds = z.array(z.string().trim().min(1).max(128)).max(100);

export const knowledgeToolSchemas = {
  list_knowledge: z
    .object({
      spaceId: id.optional(),
      folderId: id.optional(),
      depth: z.number().int().min(1).max(5).default(2),
    })
    .strict(),
  get_document: z.object({ docId: id }).strict(),
  query_database: z
    .object({
      databaseId: id,
      filters: z
        .array(
          z
            .object({
              property: z.string().min(1),
              operator: KnowledgeFilterSchema.shape.operator,
              value: KnowledgeCellValueSchema.optional(),
            })
            .strict(),
        )
        .max(20)
        .optional(),
      sorts: z
        .array(
          z
            .object({
              property: z.string().min(1),
              direction: z.enum(["asc", "desc"]),
            })
            .strict(),
        )
        .max(8)
        .optional(),
      text: z.string().trim().min(1).max(200).optional(),
      limit: z.number().int().min(1).max(QUERY_LIMIT).default(50),
    })
    .strict(),
  search_knowledge: z
    .object({ query: z.string().trim().min(1).max(500) })
    .strict(),
  create_folder: z
    .object({ name: title, spaceId: id, parentId: id.nullable().optional() })
    .strict(),
  move_folder: z
    .object({
      folderId: id,
      parentId: id.nullable().optional(),
      spaceId: id.optional(),
    })
    .strict()
    .refine(
      (body) => body.parentId !== undefined || body.spaceId !== undefined,
      {
        message: "Pass parentId or spaceId",
      },
    ),
  create_document: z
    .object({
      type: z.enum([DocType.COMMON, DocType.GOAL]).default(DocType.COMMON),
      title,
      spaceId: id.optional(),
      folderId: id.nullable().optional(),
      folderName: folderName.optional(),
      content: content.optional(),
      linkedTaskIds: linkedTaskIds.optional(),
    })
    .strict(),
  create_database_doc: z
    .object({
      databaseId: id,
      title,
      properties: propertyValues.optional(),
      content: content.optional(),
    })
    .strict(),
  update_document: z
    .object({
      docId: id,
      title: title.optional(),
      content: content.optional(),
      linkedTaskIds: linkedTaskIds.optional(),
    })
    .strict(),
  update_document_properties: z
    .object({ docId: id, properties: propertyValues })
    .strict(),
  move_document: z
    .object({
      docId: id,
      spaceId: id.optional(),
      folderId: id.nullable().optional(),
      folderName: folderName.optional(),
    })
    .strict(),
  delete_document: z.object({ docId: id }).strict(),
};

/** The Knowledge tools, shared by the agent and the MCP server. */
@Injectable()
export class KnowledgeToolHandler {
  constructor(
    private readonly docs: DocsService,
    private readonly folders: DocFoldersService,
    private readonly databases: KnowledgeDatabasesService,
    private readonly spaces: SpacesService,
    private readonly relations: RelationsService,
    @Optional() private readonly search?: KnowledgeSearch,
  ) {}

  handlers(): ToolHandler[] {
    const s = knowledgeToolSchemas;
    return [
      {
        name: "list_knowledge",
        access: "read",
        description:
          "List Knowledge folders and docs with their paths. Pass spaceId for a Space's root or folderId for one folder; with neither, every Space. depth is how many folder levels to open.",
        parameters: s.list_knowledge,
        handle: ({ workspaceId, args }) =>
          this.listKnowledge(workspaceId, s.list_knowledge.parse(args)),
      },
      {
        name: "get_document",
        access: "read",
        description:
          "Get one Knowledge doc or goal: its path, text, property values by name (database docs), databases it hosts and related items.",
        parameters: s.get_document,
        handle: ({ workspaceId, args }) =>
          this.getDocument(workspaceId, s.get_document.parse(args).docId),
      },
      {
        name: "query_database",
        access: "read",
        description: `List a database's docs filtered and sorted by property names (as the table would show them), up to ${QUERY_LIMIT}. text matches the title or any value.`,
        parameters: s.query_database,
        handle: ({ workspaceId, args }) =>
          this.queryDatabase(workspaceId, s.query_database.parse(args)),
      },
      {
        name: "search_knowledge",
        access: "read",
        description:
          "Search Knowledge docs by meaning, title or property value.",
        parameters: s.search_knowledge,
        handle: ({ workspaceId, args }) =>
          this.searchKnowledge(
            workspaceId,
            s.search_knowledge.parse(args).query,
          ),
      },
      {
        name: "create_folder",
        access: "write",
        description:
          "Create a Knowledge folder in a Space (not Inbox), optionally inside parentId.",
        parameters: s.create_folder,
        handle: ({ workspaceId, args }) =>
          this.folders.create(workspaceId, s.create_folder.parse(args)),
      },
      {
        name: "move_folder",
        access: "write",
        description:
          "Move a folder under parentId, or to another Space's root with spaceId. Its subfolders and docs move with it.",
        parameters: s.move_folder,
        handle: ({ workspaceId, args }) => {
          const { folderId, ...body } = s.move_folder.parse(args);
          return this.folders.update(workspaceId, folderId, body);
        },
      },
      {
        name: "create_document",
        access: "write",
        description:
          "Create a Knowledge doc (type common) or Planning goal (type goal). Without spaceId a doc lands in Inbox. content is plain text. File it with folderId or folderName.",
        parameters: s.create_document,
        handle: ({ workspaceId, args, sources }) =>
          this.createDocument(
            workspaceId,
            s.create_document.parse(args),
            sources,
          ),
      },
      {
        name: "create_database_doc",
        access: "write",
        description:
          "Add a doc to a database. properties maps property names (any case) to values.",
        parameters: s.create_database_doc,
        handle: ({ workspaceId, args, sources }) =>
          this.createDatabaseDoc(
            workspaceId,
            s.create_database_doc.parse(args),
            sources,
          ),
      },
      {
        name: "update_document",
        access: "write",
        description:
          "Update a doc's title or plain-text content (a goal's description), or a goal's linked tasks.",
        parameters: s.update_document,
        handle: ({ workspaceId, args, sources }) =>
          this.updateDocument(
            workspaceId,
            s.update_document.parse(args),
            sources,
          ),
      },
      {
        name: "update_document_properties",
        access: "write",
        description:
          "Set a database doc's property values by property name (any case). Rename it with update_document.",
        parameters: s.update_document_properties,
        handle: async ({ workspaceId, args }) => {
          const body = s.update_document_properties.parse(args);
          const doc = await this.docs.get(workspaceId, body.docId);
          if (!doc.databaseId) {
            throw new BadRequestException("Only database docs have properties");
          }
          const database = await this.databases.get(
            workspaceId,
            doc.databaseId,
          );
          await this.docs.update(workspaceId, body.docId, {
            properties: propertiesByName(database, body.properties),
          });
          return this.getDocument(workspaceId, body.docId);
        },
      },
      {
        name: "move_document",
        access: "write",
        description:
          "Move a doc to another Space (lands at its root unless a folder is given) or folder. folderId null takes it out of its folder. Its databases move with it.",
        parameters: s.move_document,
        handle: async ({ workspaceId, args }) => {
          const body = s.move_document.parse(args);
          const existing = await this.docs.get(workspaceId, body.docId);
          const spaceId = body.spaceId ?? existing.spaceId;
          let folderId = await this.resolveFolder(
            workspaceId,
            spaceId,
            body.folderId,
            body.folderName,
          );
          if (folderId === undefined && spaceId !== existing.spaceId)
            folderId = null;
          return this.docs.update(workspaceId, body.docId, {
            ...(body.spaceId !== undefined ? { spaceId: body.spaceId } : {}),
            ...(folderId !== undefined ? { folderId } : {}),
          });
        },
      },
      {
        name: "delete_document",
        access: "write",
        description: "Delete a doc. Databases it hosts and their docs go too.",
        parameters: s.delete_document,
        handle: async ({ workspaceId, args }) => {
          await this.docs.remove(
            workspaceId,
            s.delete_document.parse(args).docId,
          );
          return { ok: true };
        },
      },
    ];
  }

  private async listKnowledge(
    workspaceId: string,
    query: z.infer<typeof knowledgeToolSchemas.list_knowledge>,
  ) {
    const [spaces, folders, docs] = await Promise.all([
      this.spaces.list(workspaceId),
      this.folders.list(workspaceId),
      this.docs.list(workspaceId, {}),
    ]);
    const treeDocs = docs.filter(
      (doc) => doc.type === DocType.COMMON && doc.databaseId === null,
    );
    const spaceName = new Map(spaces.map((space) => [space.id, space.name]));
    const folderById = new Map(folders.map((folder) => [folder.id, folder]));
    const pathOf = (spaceId: string, folderId: string | null): string[] => {
      const names: string[] = [];
      let current = folderId ? folderById.get(folderId) : undefined;
      while (current && names.length < 50) {
        names.unshift(current.name);
        current = current.parentId
          ? folderById.get(current.parentId)
          : undefined;
      }
      return [spaceName.get(spaceId) ?? "Space", ...names];
    };
    const items: KnowledgeItem[] = [];
    const visit = (spaceId: string, parentId: string | null, depth: number) => {
      for (const folder of folders) {
        if (folder.spaceId !== spaceId || folder.parentId !== parentId)
          continue;
        items.push({
          kind: "folder",
          id: folder.id,
          name: folder.name,
          path: [...pathOf(spaceId, folder.parentId), folder.name].join(" / "),
        });
        if (depth > 1) visit(spaceId, folder.id, depth - 1);
      }
      for (const doc of treeDocs) {
        if (doc.spaceId !== spaceId || doc.folderId !== parentId) continue;
        items.push({
          kind: "doc",
          id: doc.id,
          name: doc.title,
          path: [...pathOf(spaceId, doc.folderId), doc.title].join(" / "),
          hostsDatabase: doc.hostsDatabase,
        });
      }
    };
    if (query.folderId) {
      const folder = await this.folders.requireInWorkspace(
        workspaceId,
        query.folderId,
      );
      visit(folder.spaceId, folder.id, query.depth);
    } else {
      const targets = query.spaceId
        ? spaces.filter((space) => space.id === query.spaceId)
        : spaces;
      for (const space of targets) visit(space.id, null, query.depth);
    }
    return items;
  }

  private async getDocument(workspaceId: string, docId: string) {
    const [doc, description, neighbors] = await Promise.all([
      this.docs.get(workspaceId, docId),
      this.docs.describe(workspaceId, docId),
      this.relations.hop(workspaceId, "doc", docId, 10),
    ]);
    const plain = plainText(doc.body);
    return {
      id: doc.id,
      type: doc.type,
      docKey: doc.docKey,
      title: doc.title,
      path: description.path,
      spaceId: doc.spaceId,
      folderId: doc.folderId,
      databaseId: doc.databaseId,
      properties: description.properties,
      databases: description.databases,
      plainText: plain.slice(0, 24_000),
      truncated: plain.length > 24_000,
      related: neighbors.map((neighbor) => ({
        type: neighbor.type,
        id: neighbor.id,
      })),
      updatedAt: doc.updatedAt,
    };
  }

  private async queryDatabase(
    workspaceId: string,
    query: z.infer<typeof knowledgeToolSchemas.query_database>,
  ) {
    const database = await this.databases.get(workspaceId, query.databaseId);
    const property = (name: string) => requireProperty(database, name);
    const view = {
      filters: (query.filters ?? []).map((filter) => ({
        propertyId: property(filter.property).id,
        operator: filter.operator,
        ...(filter.value !== undefined ? { value: filter.value } : {}),
      })),
      sorts: (query.sorts ?? []).map((sort) => ({
        propertyId: property(sort.property).id,
        direction: sort.direction,
      })),
    };
    const needle = query.text?.toLowerCase();
    const docs = applyKnowledgeView(database.docs, database.properties, view)
      .filter(
        (doc) =>
          !needle ||
          Object.values(doc.cells).some((value) =>
            cellText(value).toLowerCase().includes(needle),
          ),
      )
      .slice(0, query.limit);
    return {
      database: { id: database.id, name: database.name },
      properties: database.properties.map((item) => item.name),
      total: database.docs.length,
      docs: docs.map((doc) => ({
        id: doc.id,
        title: doc.title,
        properties: valuesByName(database, doc.cells),
      })),
    };
  }

  private async searchKnowledge(workspaceId: string, query: string) {
    const needle = query.toLowerCase();
    const docs = await this.docs.list(workspaceId, {});
    const matches = docs
      .filter((doc) => doc.type === DocType.COMMON)
      .filter(
        (doc) =>
          doc.title.toLowerCase().includes(needle) ||
          Object.values(doc.properties).some((value) =>
            cellText(value).toLowerCase().includes(needle),
          ),
      )
      .slice(0, 8)
      .map((doc) => ({
        title: doc.title,
        sourceId: doc.id,
        snippet: doc.title,
      }));
    let semantic: typeof matches = [];
    try {
      semantic = this.search
        ? await this.search.search(workspaceId, query)
        : [];
    } catch (error) {
      if (!(error instanceof KnowledgeSearchError) || matches.length === 0)
        throw error;
    }
    const seen = new Set(matches.map((hit) => hit.sourceId));
    return [...matches, ...semantic.filter((hit) => !seen.has(hit.sourceId))];
  }

  private async createDocument(
    workspaceId: string,
    body: z.infer<typeof knowledgeToolSchemas.create_document>,
    sources: MessageCitation[] | undefined,
  ) {
    const folderId = await this.resolveFolder(
      workspaceId,
      body.spaceId,
      body.folderId,
      body.folderName,
    );
    const text =
      body.content !== undefined || sources?.length
        ? textWithSources(body.content, sources)
        : undefined;
    if (body.type === DocType.GOAL) {
      if (!body.spaceId)
        throw new BadRequestException("A goal needs a spaceId");
      return this.docs.create(workspaceId, {
        type: DocType.GOAL,
        title: body.title,
        spaceId: body.spaceId,
        ...(folderId !== undefined ? { folderId } : {}),
        ...(body.linkedTaskIds ? { linkedTaskIds: body.linkedTaskIds } : {}),
        ...(text !== undefined
          ? { body: { ...emptyGoalDocBody(), why: proseFromText(text) } }
          : {}),
      });
    }
    if (body.linkedTaskIds) {
      throw new BadRequestException("Common docs cannot link tasks");
    }
    return this.docs.create(workspaceId, {
      type: DocType.COMMON,
      title: body.title,
      ...(body.spaceId ? { spaceId: body.spaceId } : {}),
      ...(folderId !== undefined ? { folderId } : {}),
      ...(text !== undefined ? { body: { content: proseFromText(text) } } : {}),
    });
  }

  private async createDatabaseDoc(
    workspaceId: string,
    body: z.infer<typeof knowledgeToolSchemas.create_database_doc>,
    sources: MessageCitation[] | undefined,
  ) {
    const database = await this.databases.get(workspaceId, body.databaseId);
    const properties = propertiesByName(database, body.properties ?? {});
    const before = new Set(database.docs.map((doc) => doc.id));
    const after = await this.databases.addDoc(workspaceId, body.databaseId);
    const created = after.docs.find((doc) => !before.has(doc.id));
    if (!created) throw new BadRequestException("Could not add the doc");
    const text =
      body.content !== undefined || sources?.length
        ? textWithSources(body.content, sources)
        : undefined;
    await this.docs.update(workspaceId, created.id, {
      title: body.title,
      ...(Object.keys(properties).length > 0 ? { properties } : {}),
      ...(text !== undefined ? { body: { content: proseFromText(text) } } : {}),
    });
    return this.getDocument(workspaceId, created.id);
  }

  private async updateDocument(
    workspaceId: string,
    body: z.infer<typeof knowledgeToolSchemas.update_document>,
    sources: MessageCitation[] | undefined,
  ) {
    if (
      body.title === undefined &&
      body.content === undefined &&
      body.linkedTaskIds === undefined
    ) {
      throw new BadRequestException("No changes");
    }
    const existing =
      body.content !== undefined
        ? await this.docs.get(workspaceId, body.docId)
        : null;
    const text =
      body.content !== undefined
        ? proseFromText(textWithSources(body.content, sources))
        : null;
    return this.docs.update(workspaceId, body.docId, {
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.linkedTaskIds !== undefined
        ? { linkedTaskIds: body.linkedTaskIds }
        : {}),
      ...(existing && text
        ? {
            body:
              existing.type === DocType.GOAL
                ? { why: text }
                : { content: text },
          }
        : {}),
    });
  }

  private async resolveFolder(
    workspaceId: string,
    spaceId: string | undefined,
    folderId: string | null | undefined,
    folderName: string | undefined,
  ): Promise<string | null | undefined> {
    if (folderId !== undefined && folderName !== undefined) {
      throw new BadRequestException("Pass folderId or folderName, not both");
    }
    if (folderName === undefined) return folderId;
    if (!spaceId)
      throw new BadRequestException("spaceId is required to choose a folder");
    const folders = await this.folders.list(workspaceId, spaceId);
    const matches = folders.filter(
      (folder) =>
        folder.name.localeCompare(folderName, undefined, {
          sensitivity: "accent",
        }) === 0,
    );
    if (matches.length === 1) return matches[0]!.id;
    if (matches.length > 1) {
      throw new BadRequestException(
        `Several folders are named "${folderName}": ${matches.map((folder) => folder.id).join(", ")}`,
      );
    }
    const names = folders.map((folder) => folder.name).join(", ") || "(none)";
    throw new BadRequestException(
      `No folder named "${folderName}". Folders: ${names}`,
    );
  }
}

/** Resolves property names (any case) to ids; the Name property is refused, use the title. */
export function propertiesByName(
  database: KnowledgeDatabase,
  values: Record<string, KnowledgeCellValue>,
) {
  const resolved: Record<string, KnowledgeCellValue> = {};
  for (const [name, value] of Object.entries(values)) {
    const property = requireProperty(database, name);
    if (property.type === "title") {
      throw new BadRequestException(
        `"${property.name}" is the doc title; set title instead`,
      );
    }
    resolved[property.id] = value;
  }
  return resolved;
}

function requireProperty(
  database: KnowledgeDatabase,
  name: string,
): KnowledgeProperty {
  const property = database.properties.find(
    (item) => item.name.toLowerCase() === name.trim().toLowerCase(),
  );
  if (!property) {
    throw new BadRequestException(
      `Unknown property "${name}". Valid properties: ${database.properties.map((item) => item.name).join(", ")}`,
    );
  }
  return property;
}

function valuesByName(
  database: KnowledgeDatabase,
  cells: Record<string, KnowledgeCellValue>,
) {
  return Object.fromEntries(
    database.properties
      .filter((property) => property.type !== "title")
      .map((property) => [property.name, cells[property.id] ?? null]),
  );
}

function cellText(value: KnowledgeCellValue | undefined) {
  if (value === null || value === undefined) return "";
  return Array.isArray(value) ? value.join(" ") : String(value);
}

function plainText(body: unknown): string {
  if (!body || typeof body !== "object") return "";
  const record = body as Record<string, unknown>;
  const parts: string[] = [];
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    const item = node as { text?: unknown; content?: unknown };
    if (typeof item.text === "string") parts.push(item.text);
    if (Array.isArray(item.content))
      for (const child of item.content) walk(child);
  };
  walk(record.content ?? record.why);
  return parts.join("");
}

function textWithSources(
  content: string | undefined,
  sources: MessageCitation[] | undefined,
) {
  const base = content ?? "";
  const fresh = (sources ?? []).filter(
    (source) => source.url && !base.includes(source.url),
  );
  if (fresh.length === 0) return base;
  const lines = fresh.map((source) => `${source.title} ${source.url}`.trim());
  return `${base}\n\nSources\n${lines.join("\n")}`.trim();
}

interface KnowledgeItem {
  kind: "folder" | "doc";
  id: string;
  name: string;
  path: string;
  hostsDatabase?: boolean;
}
