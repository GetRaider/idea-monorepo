import { BadRequestException } from "@nestjs/common";
import type { KnowledgeCellValue } from "@repo/api/todex";

import type { knowledgeDatabaseProperties } from "../../db/schema";

type PropertyRow = typeof knowledgeDatabaseProperties.$inferSelect;

export function validateKnowledgeCell(
  property: Pick<PropertyRow, "type" | "options">,
  value: KnowledgeCellValue,
): KnowledgeCellValue {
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
      if (typeof value === "string" &&
          /^\d{4}-\d{2}-\d{2}$/.test(value) &&
          !Number.isNaN(Date.parse(value)) &&
          new Date(value).toISOString().slice(0, 10) === value) return value;
      break;
    case "select":
      if (typeof value === "string" && property.options.includes(value)) return value;
      break;
    case "multi_select":
      if (Array.isArray(value) && value.every(
        (v) => typeof v === "string" && property.options.includes(v),
      ) && new Set(value).size === value.length) return value;
      break;
  }
  throw new BadRequestException("Cell value does not match its property type or options");
}
