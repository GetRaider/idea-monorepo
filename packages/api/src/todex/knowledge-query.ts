import type {
  DocDatabaseCellValue,
  DocDatabaseProperty,
  DocDatabaseView,
} from "./doc-database.ts";

/**
 * Filters and sorts database docs by a view. Used by the table and by agent
 * queries so both list the same docs in the same order. The title property
 * reads the doc title; others read `cells` or `properties`.
 */
export function applyDocDatabaseView<T extends DocDatabaseViewItem>(
  docs: T[],
  properties: DocDatabaseProperty[],
  view: Pick<DocDatabaseView, "filters" | "sorts">,
): T[] {
  const byId = new Map(properties.map((property) => [property.id, property]));
  const valueOf = (
    doc: T,
    propertyId: string,
  ): DocDatabaseCellValue | undefined =>
    byId.get(propertyId)?.type === "title"
      ? doc.title
      : (doc.cells ?? doc.properties)?.[propertyId];

  const filtered = docs.filter((doc) =>
    view.filters.every((filter) =>
      matches(valueOf(doc, filter.propertyId), filter),
    ),
  );
  return filtered
    .map((doc, index) => ({ doc, index }))
    .sort((a, b) => {
      for (const sort of view.sorts) {
        const left = valueOf(a.doc, sort.propertyId);
        const right = valueOf(b.doc, sort.propertyId);
        if (isEmpty(left) !== isEmpty(right)) return isEmpty(left) ? 1 : -1;
        const diff = compare(left, right);
        if (diff) return diff * (sort.direction === "asc" ? 1 : -1);
      }
      return (a.doc.position ?? 0) - (b.doc.position ?? 0) || a.index - b.index;
    })
    .map((entry) => entry.doc);
}

function isEmpty(value: DocDatabaseCellValue | undefined) {
  return (
    value === undefined ||
    value === null ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  );
}

function textValue(value: DocDatabaseCellValue | undefined) {
  if (value === null || value === undefined) return "";
  return Array.isArray(value) ? value.join(", ") : String(value);
}

function compare(
  a: DocDatabaseCellValue | undefined,
  b: DocDatabaseCellValue | undefined,
) {
  if (isEmpty(a) && isEmpty(b)) return 0;
  if (isEmpty(a)) return 1;
  if (isEmpty(b)) return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return textValue(a).localeCompare(textValue(b), undefined, {
    sensitivity: "base",
    numeric: true,
  });
}

function matches(value: DocDatabaseCellValue | undefined, filter: Filter) {
  if (filter.operator === "is_empty") return isEmpty(value);
  if (filter.operator === "not_empty") return !isEmpty(value);
  const query = filter.value;
  if (query === undefined) return true;
  switch (filter.operator) {
    case "contains":
      return textValue(value)
        .toLowerCase()
        .includes(textValue(query).toLowerCase());
    case "equals":
      return Array.isArray(value) && typeof query === "string"
        ? value.includes(query)
        : JSON.stringify(value ?? null) === JSON.stringify(query);
    case "not_equals":
      return Array.isArray(value) && typeof query === "string"
        ? !value.includes(query)
        : JSON.stringify(value ?? null) !== JSON.stringify(query);
    case "greater_than":
      return !isEmpty(value) && compare(value, query) > 0;
    case "less_than":
      return !isEmpty(value) && compare(value, query) < 0;
    default:
      return true;
  }
}

type Filter = DocDatabaseView["filters"][number];

export interface DocDatabaseViewItem {
  title: string;
  position?: number;
  cells?: Record<string, DocDatabaseCellValue>;
  properties?: Record<string, DocDatabaseCellValue>;
}
