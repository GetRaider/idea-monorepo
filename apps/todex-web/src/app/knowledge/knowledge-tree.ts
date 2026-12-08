import type { DocFolder, DocSummary } from "@repo/api/todex";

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
    }
  | {
      kind: "doc";
      id: string;
      name: string;
      updatedAt: string;
      depth: number;
    };

interface BuildTreeRowsInput {
  folders: DocFolder[];
  docs: DocSummary[];
  spaceId: string;
  parentId: string | null;
  expanded: ReadonlySet<string>;
}
