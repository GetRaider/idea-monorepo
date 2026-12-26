import type { DocFolder, DocSummary, Space } from "@repo/api/todex";

import { isTreeDoc } from "./tree-doc";

/** Inbox first, then Spaces A–Z. */
export function orderSpaces(spaces: Space[]): Space[] {
  return [...spaces].sort((left, right) => {
    if (left.isInbox !== right.isInbox) return left.isInbox ? -1 : 1;
    return left.name.localeCompare(right.name);
  });
}

/**
 * Every Space with its tree below it. A closed Space is one row that keeps its
 * place.
 */
export function buildKnowledgeRows({
  spaces,
  folders,
  docs,
  closed,
}: BuildKnowledgeRowsInput): TreeRow[] {
  return orderSpaces(spaces).flatMap((space) => {
    const docCount = docs.filter(
      (doc) => doc.spaceId === space.id && isTreeDoc(doc),
    ).length;
    const isOpen = !closed.has(space.id);
    const spaceRow: TreeRow = {
      kind: "space",
      space,
      docCount,
      isOpen,
      depth: 0,
    };
    if (!isOpen) return [spaceRow];
    const children = buildTreeRows({
      folders,
      docs,
      spaceId: space.id,
      parentId: null,
      closed,
    }).map((row) => ({ ...row, depth: row.depth + 1 }));
    return [spaceRow, ...children];
  });
}

/**
 * Flattens one Space's tree below `parentId` (null = the Space root) into rows:
 * folders first, then docs, each A–Z; children follow an open folder.
 */
export function buildTreeRows({
  folders,
  docs,
  spaceId,
  parentId,
  closed,
}: BuildTreeRowsInput): TreeRow[] {
  const spaceFolders = folders.filter((folder) => folder.spaceId === spaceId);
  const spaceDocs = docs.filter(
    (doc) => doc.spaceId === spaceId && isTreeDoc(doc),
  );
  const rows: TreeRow[] = [];

  const visit = (folderId: string | null, depth: number) => {
    const childFolders = sortByName(
      spaceFolders.filter((folder) => folder.parentId === folderId),
      (folder) => folder.name,
    );
    for (const folder of childFolders) {
      const inside = new Set(subtreeIds(spaceFolders, folder.id));
      const docCount = spaceDocs.filter(
        (doc) => doc.folderId && inside.has(doc.folderId),
      ).length;
      const isOpen = !closed.has(folder.id);
      rows.push({
        kind: "folder",
        folder,
        docCount,
        hasChildren: docCount > 0 || inside.size > 1,
        isOpen,
        depth,
      });
      if (isOpen) visit(folder.id, depth + 1);
    }
    const childDocs = sortByName(
      spaceDocs.filter((doc) => doc.folderId === folderId),
      (doc) => doc.title,
    );
    for (const doc of childDocs) rows.push({ kind: "doc", doc, depth });
  };

  visit(parentId, 0);
  return rows;
}

/**
 * The docs below `parentId`, by the first folder under it; docs in none come
 * last. Empty folders are included. Newest first in a group.
 */
export function groupByTopFolder({
  folders,
  docs,
  spaceId,
  parentId,
}: GroupByTopFolderInput): FolderGroup[] {
  const spaceDocs = docs
    .filter((doc) => doc.spaceId === spaceId && isTreeDoc(doc))
    .sort(byUpdated);
  const topFolders = sortByName(
    folders.filter(
      (folder) => folder.spaceId === spaceId && folder.parentId === parentId,
    ),
    (folder) => folder.name,
  );
  const groups: FolderGroup[] = topFolders.map((folder) => {
    const inside = new Set(subtreeIds(folders, folder.id));
    return {
      folder,
      docs: spaceDocs
        .filter((doc) => doc.folderId && inside.has(doc.folderId))
        .map((doc) => ({
          doc,
          path: pathBelow(folders, doc.folderId, folder.id),
        })),
    };
  });
  const loose = spaceDocs.filter((doc) => doc.folderId === parentId);
  if (loose.length > 0) {
    groups.push({
      folder: null,
      docs: loose.map((doc) => ({ doc, path: [] })),
    });
  }
  return groups;
}

/** Docs of one Space with their folder path, newest first. */
export function spaceDocItems(
  folders: DocFolder[],
  docs: DocSummary[],
  spaceId: string,
): DocListItem[] {
  return docs
    .filter((doc) => doc.spaceId === spaceId && isTreeDoc(doc))
    .sort(byUpdated)
    .map((doc) => ({ doc, path: pathBelow(folders, doc.folderId, null) }));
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

/** Folder names from below `ancestorId` (null = the Space root) to `folderId`. */
function pathBelow(
  folders: DocFolder[],
  folderId: string | null,
  ancestorId: string | null,
): string[] {
  if (!folderId) return [];
  const path = folderPath(folders, folderId);
  const start = path.findIndex((folder) => folder.id === ancestorId) + 1;
  return path.slice(start).map((folder) => folder.name);
}

function byUpdated(left: DocSummary, right: DocSummary) {
  return right.updatedAt.localeCompare(left.updatedAt);
}

function sortByName<T>(items: T[], name: (item: T) => string) {
  return [...items].sort((left, right) =>
    name(left).localeCompare(name(right), undefined, { sensitivity: "base" }),
  );
}

export type TreeRow =
  | {
      kind: "space";
      space: Space;
      docCount: number;
      isOpen: boolean;
      depth: number;
    }
  | {
      kind: "folder";
      folder: DocFolder;
      /** Docs in the folder and all folders below it. */
      docCount: number;
      hasChildren: boolean;
      isOpen: boolean;
      depth: number;
    }
  | { kind: "doc"; doc: DocSummary; depth: number };

export interface DocListItem {
  doc: DocSummary;
  /** Folder names above the doc, as far as the list does not show them. */
  path: string[];
}

export interface FolderGroup {
  /** Null for docs that are in no folder. */
  folder: DocFolder | null;
  docs: DocListItem[];
}

export interface MoveDestination {
  spaceId: string;
  folderId: string | null;
  label: string;
  depth: number;
}

interface MoveDestinationsInput {
  spaces: Space[];
  folders: DocFolder[];
  item: { kind: "folder" | "doc"; id: string };
}

interface BuildKnowledgeRowsInput {
  spaces: Space[];
  folders: DocFolder[];
  docs: DocSummary[];
  /** Ids of closed Spaces and folders. */
  closed: ReadonlySet<string>;
}

interface BuildTreeRowsInput {
  folders: DocFolder[];
  docs: DocSummary[];
  spaceId: string;
  parentId: string | null;
  closed: ReadonlySet<string>;
}

type GroupByTopFolderInput = Omit<BuildTreeRowsInput, "closed">;
