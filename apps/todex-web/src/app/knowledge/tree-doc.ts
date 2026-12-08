import { DocType, type DocSummary } from "@repo/api/todex";

/** Docs shown in the folder tree and Recent: Knowledge docs that are not inside a database. */
export function isTreeDoc(doc: DocSummary) {
  return doc.type === DocType.COMMON && doc.databaseId === null;
}
