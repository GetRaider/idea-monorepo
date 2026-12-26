import { z } from "zod";

import { IsoDateTimeSchema } from "./iso.ts";
import { TEXT_LIMITS } from "./limits.ts";
import {
  EMPTY_PROSE_DOC,
  ProseDocSchema,
  projectProse,
  type ProseDoc,
  type ProseNode,
} from "./prose.ts";

/** Templates every workspace starts with. They are code: an edited one is the workspace's own copy, and the original is hidden. */
export const BUILT_IN_TEMPLATES: BuiltInTemplate[] = [
  {
    id: "case-study",
    name: "Case study",
    description: "Context, problem, research, design and result blocks",
    content: prose(
      heading("Context"),
      paragraph("Product, team, my role and the time frame."),
      heading("Problem"),
      paragraph("What was broken, for whom, and how we knew."),
      heading("Research"),
      paragraph("What we learned and the one insight that changed direction."),
      heading("Design"),
      paragraph("The final solution and two key decisions."),
      heading("Result"),
      paragraph("What changed, with a number."),
    ),
  },
  {
    id: "research-note",
    name: "Research note",
    description: "Question, sources, findings and what it changes",
    content: prose(
      heading("Question"),
      paragraph("What do we need to know?"),
      heading("Sources"),
      bulletList("Source"),
      heading("Findings"),
      bulletList("Finding"),
      heading("What it changes"),
      paragraph("Decision or next step."),
    ),
  },
  {
    id: "meeting-notes",
    name: "Meeting notes",
    description: "Agenda, decisions and action items that become tasks",
    content: prose(
      heading("Agenda"),
      bulletList("Topic"),
      heading("Decisions"),
      bulletList("Decision"),
      heading("Action items"),
      checklist("Action · owner · date"),
    ),
  },
  {
    id: "weekly-review",
    name: "Weekly review",
    description: "What moved, what got stuck, focus for next week",
    content: prose(
      heading("What moved"),
      bulletList(""),
      heading("What got stuck"),
      bulletList(""),
      heading("Focus for next week"),
      checklist(""),
    ),
  },
  {
    id: "project-brief",
    name: "Project brief",
    description: "Goal, scope, constraints and success criteria",
    content: prose(
      heading("Goal"),
      paragraph("One sentence."),
      heading("Scope"),
      bulletList("In", "Out"),
      heading("Constraints"),
      bulletList(""),
      heading("Success criteria"),
      checklist(""),
    ),
  },
];

/**
 * What a template may hold: mentions and databases belong to one place, so a
 * copy in another doc must not point at them.
 */
export function templateContent(content: ProseDoc): ProseDoc {
  const { doc } = projectProse(
    content,
    () => false,
    () => "",
  );
  return { type: "doc", content: withoutDatabases(doc.content ?? []) };
}

/** A template as plain text, for fields that hold no rich text. */
export function templateText(content: ProseDoc): string {
  return (content.content ?? [])
    .flatMap((node, index) => {
      const lines = blockLines(node);
      return node.type === "heading" && index > 0 ? ["", ...lines] : lines;
    })
    .join("\n")
    .trimEnd();
}

function blockLines(node: ProseNode, indent = ""): string[] {
  if (LIST_TYPES.has(node.type)) {
    return (node.content ?? []).flatMap((item, index) =>
      itemLines(item, listMarker(node, item, index), indent),
    );
  }
  if (node.type === "tableRow") {
    return [
      (node.content ?? [])
        .map((cell) => blocksText(cell.content ?? []).join(" "))
        .join(" | "),
    ];
  }
  const isBlockGroup = node.content?.some((child) => isBlock(child));
  if (isBlockGroup) return blocksText(node.content ?? []);
  return [`${indent}${inlineText(node)}`];
}

function itemLines(item: ProseNode, marker: string, indent: string): string[] {
  const [first, ...rest] = item.content ?? [];
  return [
    `${indent}${marker}${first ? inlineText(first) : ""}`,
    ...rest.flatMap((child) => blockLines(child, `${indent}  `)),
  ];
}

function listMarker(list: ProseNode, item: ProseNode, index: number) {
  if (list.type === "orderedList") return `${index + 1}. `;
  if (list.type === "taskList") return item.attrs?.checked ? "[x] " : "[ ] ";
  return "- ";
}

function blocksText(nodes: ProseNode[]) {
  return nodes.flatMap((node) => blockLines(node));
}

function inlineText(node: ProseNode): string {
  if (node.type === "hardBreak") return "\n";
  if (node.type === "image") {
    return typeof node.attrs?.src === "string" ? node.attrs.src : "";
  }
  return node.text ?? (node.content ?? []).map(inlineText).join("");
}

function isBlock(node: ProseNode) {
  return node.type !== "text" && node.type !== "hardBreak";
}

const LIST_TYPES = new Set(["bulletList", "orderedList", "taskList"]);

function withoutDatabases(nodes: ProseNode[]): ProseNode[] {
  return nodes
    .filter((node) => node.type !== "databaseView")
    .map((node) =>
      node.content
        ? { ...node, content: withoutDatabases(node.content) }
        : node,
    );
}

const NameSchema = z.string().trim().min(1).max(TEXT_LIMITS.name);
const DescriptionSchema = z.string().trim().max(TEXT_LIMITS.shortText);

export const DocTemplateSchema = z.object({
  id: z.string(),
  workspaceId: z.string(),
  /** Where the template was made; null when that Space is gone or was not given. */
  spaceId: z.string().nullable(),
  name: z.string(),
  description: z.string(),
  content: ProseDocSchema,
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
});

export const CreateDocTemplateBodySchema = z
  .object({
    name: NameSchema,
    description: DescriptionSchema.default(""),
    content: ProseDocSchema.default(EMPTY_PROSE_DOC),
    spaceId: z.string().min(1).optional(),
  })
  .strict();

export const UpdateDocTemplateBodySchema = z
  .object({
    name: NameSchema.optional(),
    description: DescriptionSchema.optional(),
    content: ProseDocSchema.optional(),
  })
  .strict()
  .refine((value) => Object.values(value).some((item) => item !== undefined), {
    message: "No changes",
  });

function prose(...content: ProseNode[]): ProseDoc {
  return { type: "doc", content };
}

function heading(text: string): ProseNode {
  return { type: "heading", attrs: { level: 2 }, content: textNodes(text) };
}

function paragraph(text: string): ProseNode {
  return text
    ? { type: "paragraph", content: textNodes(text) }
    : { type: "paragraph" };
}

function bulletList(...items: string[]): ProseNode {
  return {
    type: "bulletList",
    content: items.map((item) => ({
      type: "listItem",
      content: [paragraph(item)],
    })),
  };
}

function checklist(...items: string[]): ProseNode {
  return {
    type: "taskList",
    content: items.map((item) => ({
      type: "taskItem",
      attrs: { checked: false },
      content: [paragraph(item)],
    })),
  };
}

function textNodes(text: string): ProseNode[] {
  return [{ type: "text", text }];
}

export type DocTemplate = z.infer<typeof DocTemplateSchema>;
export type CreateDocTemplateBody = z.infer<typeof CreateDocTemplateBodySchema>;
export type UpdateDocTemplateBody = z.infer<typeof UpdateDocTemplateBodySchema>;

export interface BuiltInTemplate {
  id: string;
  name: string;
  description: string;
  content: ProseDoc;
}
