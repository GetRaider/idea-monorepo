import { describe, expect, it } from "vitest";

import { BUILT_IN_TEMPLATES, templateText } from "./doc-template.ts";
import { ProseDocSchema } from "./prose.ts";

describe("BUILT_IN_TEMPLATES", () => {
  it("has valid built-in templates", () => {
    const ids = BUILT_IN_TEMPLATES.map((template) => template.id);
    expect(new Set(ids).size).toBe(5);
    for (const template of BUILT_IN_TEMPLATES) {
      expect(ProseDocSchema.parse(template.content)).toEqual(template.content);
      expect(template.content.content?.[0]?.type).toBe("heading");
    }
  });
});

describe("templateText", () => {
  it("writes a template as text", () => {
    const text = (value: string) => ({ type: "text", text: value });
    const paragraph = (value: string) => ({
      type: "paragraph",
      content: [text(value)],
    });
    const item = (type: string, value: string, more = {}) => ({
      type,
      content: [paragraph(value)],
      ...more,
    });
    expect(
      templateText({
        type: "doc",
        content: [
          { type: "heading", content: [text("Agenda")] },
          paragraph("Start on time."),
          {
            type: "bulletList",
            content: [
              {
                type: "listItem",
                content: [
                  paragraph("Topic"),
                  {
                    type: "orderedList",
                    content: [item("listItem", "First")],
                  },
                ],
              },
            ],
          },
          { type: "heading", content: [text("Actions")] },
          {
            type: "taskList",
            content: [
              item("taskItem", "Send notes", { attrs: { checked: false } }),
              item("taskItem", "Book a room", { attrs: { checked: true } }),
            ],
          },
          {
            type: "table",
            content: [
              {
                type: "tableRow",
                content: [item("tableCell", "Who"), item("tableCell", "When")],
              },
            ],
          },
          { type: "paragraph" },
        ],
      }),
    ).toBe(
      [
        "Agenda",
        "Start on time.",
        "- Topic",
        "  1. First",
        "",
        "Actions",
        "[ ] Send notes",
        "[x] Book a room",
        "Who | When",
      ].join("\n"),
    );
  });
});
