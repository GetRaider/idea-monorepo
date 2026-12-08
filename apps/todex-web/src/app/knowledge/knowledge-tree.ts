import type { DocFolder, DocSummary, Space } from "@repo/api/todex";

import { isTreeDoc } from "./tree-doc";

export const INBOX_DOC_LIMIT = 10;

/**
 * Flattens one Space's tree below `parentId` (null = the Space root) into rows:
 * folders first, then docs, each A–Z; children follow an expanded folder.
 */
export function buildTreeRows({
  folders,
  docs,
  spaceId,
  parentId,
  expanded,
}: BuildTreeRowsInput): TreeRow[] {
  const spaceFolders = folders.filter((folder) => folder.spaceId === spaceId);
  const spaceDocs = docs.filter(
    (doc) => doc.spaceId === spaceId && isTreeDoc(doc),
  );
  const foldersByParent = groupBy(spaceFolders, (folder) => folder.parentId);
  const docsByFolder = groupBy(spaceDocs, (doc) => doc.folderId);
  const rows: TreeRow[] = [];

  const visit = (folderId: string | null, depth: number) => {
    const childFolders = sortByName(
      foldersByParent.get(folderId) ?? [],
      (folder) => folder.name,
    );
    for (const folder of childFolders) {
      const hasChildren =
        (foldersByParent.get(folder.id)?.length ?? 0) > 0 ||
        (docsByFolder.get(folder.id)?.length ?? 0) > 0;
      const isExpanded = hasChildren && expanded.has(folder.id);
      rows.push({
        kind: "folder",
        id: folder.id,
        name: folder.name,
        updatedAt: folder.updatedAt,
        depth,
        hasChildren,
        expanded: isExpanded,
        research: null,
      });
      if (isExpanded) visit(folder.id, depth + 1);
    }
    const childDocs = sortByName(
      docsByFolder.get(folderId) ?? [],
      (doc) => doc.title,
    );
    for (const doc of childDocs) {
      rows.push({
        kind: "doc",
        id: doc.id,
        name: doc.title,
        updatedAt: doc.updatedAt,
        depth,
        hostsDatabase: doc.hostsDatabase,
        research: doc.research,
      });
    }
  };

  visit(parentId, 0);
  return rows;
}

/** Inbox holds docs only: the most recently updated ones, newest first. */
export function inboxRows(docs: DocSummary[], inboxId: string): TreeRow[] {
  return docs
    .filter((doc) => doc.spaceId === inboxId && isTreeDoc(doc))
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
    .slice(0, INBOX_DOC_LIMIT)
    .map((doc) => ({
      kind: "doc",
      id: doc.id,
      name: doc.title,
      updatedAt: doc.updatedAt,
      depth: 0,
      hostsDatabase: doc.hostsDatabase,
      research: doc.research,
    }));
}

/** The folder and its ancestors, root first. */
export function folderPath(folders: DocFolder[], folderId: string) {
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  const path: DocFolder[] = [];
  const seen = new Set<string>();
  let current = byId.get(folderId);
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    path.unshift(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return path;
}

/** Docs and folders whose name matches, across Spaces, each with its "Space / Folder / …" path. */
export function searchTree({
  folders,
  docs,
  spaces,
  query,
}: SearchTreeInput): SearchResult[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const spaceNames = new Map(spaces.map((space) => [space.id, space.name]));
  const pathOf = (spaceId: string, folderId: string | null) =>
    [
      spaceNames.get(spaceId) ?? "Space",
      ...(folderId ? folderPath(folders, folderId).map((f) => f.name) : []),
    ].join(" / ");
  const results: SearchResult[] = [];
  for (const folder of folders) {
    if (!folder.name.toLowerCase().includes(needle)) continue;
    results.push({
      kind: "folder",
      id: folder.id,
      name: folder.name,
      path: pathOf(folder.spaceId, folder.parentId),
      updatedAt: folder.updatedAt,
      hostsDatabase: false,
      research: null,
    });
  }
  for (const doc of docs) {
    if (!isTreeDoc(doc)) continue;
    const matches =
      doc.title.toLowerCase().includes(needle) ||
      doc.docKey.toLowerCase().includes(needle);
    if (!matches) continue;
    results.push({
      kind: "doc",
      id: doc.id,
      name: doc.title,
      path: pathOf(doc.spaceId, doc.folderId),
      updatedAt: doc.updatedAt,
      hostsDatabase: doc.hostsDatabase,
      research: doc.research,
    });
  }
  return sortByName(results, (result) => result.name);
}

/**
 * Where an item can move: each Space root and its folders. A folder cannot go
 * into itself or a descendant; Inbox takes docs only.
 */
export function moveDestinations({
  spaces,
  folders,
  item,
}: MoveDestinationsInput): MoveDestination[] {
  const blocked =
    item.kind === "folder" ? new Set(subtreeIds(folders, item.id)) : new Set();
  const destinations: MoveDestination[] = [];
  for (const space of spaces) {
    if (space.isInbox && item.kind === "folder") continue;
    destinations.push({
      spaceId: space.id,
      folderId: null,
      label: space.name,
      depth: 0,
    });
    if (space.isInbox) continue;
    const walk = (parentId: string | null, depth: number) => {
      const children = sortByName(
        folders.filter(
          (folder) =>
            folder.spaceId === space.id &&
            folder.parentId === parentId &&
            !blocked.has(folder.id),
        ),
        (folder) => folder.name,
      );
      for (const folder of children) {
        destinations.push({
          spaceId: space.id,
          folderId: folder.id,
          label: folder.name,
          depth,
        });
        walk(folder.id, depth + 1);
      }
    };
    walk(null, 1);
  }
  return destinations;
}

/** Whether dragging `item` onto `folderId` is a real move. */
export function canDropInto(
  folders: DocFolder[],
  item: { kind: "folder" | "doc"; id: string },
  folderId: string,
) {
  if (item.kind === "doc") return true;
  return !subtreeIds(folders, item.id).includes(folderId);
}

export function subtreeIds(folders: DocFolder[], folderId: string) {
  const ids = [folderId];
  for (let index = 0; index < ids.length; index += 1) {
    for (const folder of folders) {
      if (folder.parentId === ids[index]) ids.push(folder.id);
    }
  }
  return ids;
}

function groupBy<T>(items: T[], key: (item: T) => string | null) {
  const groups = new Map<string | null, T[]>();
  for (const item of items) {
    const group = groups.get(key(item)) ?? [];
    group.push(item);
    groups.set(key(item), group);
  }
  return groups;
}

function sortByName<T>(items: T[], name: (item: T) => string) {
  return [...items].sort((left, right) =>
    name(left).localeCompare(name(right), undefined, { sensitivity: "base" }),
  );
}

export type TreeRow =
  | {
      kind: "folder";
      id: string;
      name: string;
      updatedAt: string;
      depth: number;
      hasChildren: boolean;
      expanded: boolean;
      research: null;
    }
  | {
      kind: "doc";
      id: string;
      name: string;
      updatedAt: string;
      depth: number;
      hostsDatabase: boolean;
      research: DocSummary["research"];
    };

export interface SearchResult {
  kind: "folder" | "doc";
  id: string;
  name: string;
  path: string;
  updatedAt: string;
  hostsDatabase: boolean;
  research: DocSummary["research"];
}

export interface MoveDestination {
  spaceId: string;
  folderId: string | null;
  label: string;
  depth: number;
}

interface SearchTreeInput {
  folders: DocFolder[];
  docs: DocSummary[];
  spaces: Space[];
  query: string;
}

interface MoveDestinationsInput {
  spaces: Space[];
  folders: DocFolder[];
  item: { kind: "folder" | "doc"; id: string };
}

interface BuildTreeRowsInput {
  folders: DocFolder[];
  docs: DocSummary[];
  spaceId: string;
  parentId: string | null;
  expanded: ReadonlySet<string>;
}
