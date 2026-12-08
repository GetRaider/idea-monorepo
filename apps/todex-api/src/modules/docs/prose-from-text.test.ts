import { describe, expect, it } from "vitest";

import { proseFromText } from "./prose-from-text";

describe("proseFromText", () => {
  it("turns markdown into editor blocks", () => {
    const doc = proseFromText(
      [
        "# Title",
        "## Goals",
        "Some **bold** and `code` with [a link](https://x.dev).",
        "",
        "- one",
        "- two",
        "",
        "1. first",
        "",
        "- [x] done",
        "",
        "| A | B |",
        "| - | - |",
        "| 1 | 2 |",
        "",
        "```ts",
        "const a = 1;",
        "```",
        "---",
        "> quoted",
      ].join("\n"),
    );
    expect(doc.content?.map((node) => node.type)).toEqual([
      "heading",
      "heading",
      "paragraph",
      "bulletList",
      "orderedList",
      "taskList",
      "table",
      "codeBlock",
      "horizontalRule",
      "blockquote",
    ]);
    expect(doc.content?.[1]?.attrs).toEqual({ level: 2 });
    expect(doc.content?.[2]?.content).toEqual([
      { type: "text", text: "Some " },
      { type: "text", text: "bold", marks: [{ type: "bold" }] },
      { type: "text", text: " and " },
      { type: "text", text: "code", marks: [{ type: "code" }] },
      { type: "text", text: " with " },
      {
        type: "text",
        text: "a link",
        marks: [{ type: "link", attrs: { href: "https://x.dev" } }],
      },
      { type: "text", text: "." },
    ]);
    expect(doc.content?.[5]?.content?.[0]?.attrs).toEqual({ checked: true });
  });

  it("keeps plain text as one paragraph and empty text as an empty doc", () => {
    expect(proseFromText("hello")).toEqual({
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "hello" }] },
      ],
    });
    expect(proseFromText("  ")).toEqual({ type: "doc", content: [] });
  });
});
