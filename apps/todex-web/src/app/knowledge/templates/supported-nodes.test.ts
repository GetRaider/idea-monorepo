import { describe, expect, it } from "vitest";

import { supportedNodes } from "./supported-nodes";

const text = (value: string) => ({ type: "text", text: value });
const paragraph = (value: string) => ({
  type: "paragraph",
  content: [text(value)],
});
const known = new Set(["paragraph", "text", "heading"]);

describe("supportedNodes", () => {
  it("keeps the text of blocks the editor does not have", () => {
    const nodes = supportedNodes(
      [
        { type: "heading", content: [text("Plan")] },
        {
          type: "table",
          content: [
            {
              type: "tableRow",
              content: [
                { type: "tableCell", content: [paragraph("One")] },
                { type: "tableCell", content: [paragraph("Two")] },
              ],
            },
          ],
        },
        {
          type: "details",
          content: [
            { type: "detailsSummary", content: [text("More")] },
            { type: "detailsContent", content: [paragraph("Hidden")] },
          ],
        },
        { type: "image", attrs: { src: "https://example.com/a.png" } },
      ],
      (type) => known.has(type),
    );
    expect(nodes).toEqual([
      { type: "heading", content: [text("Plan")] },
      paragraph("One"),
      paragraph("Two"),
      paragraph("More"),
      paragraph("Hidden"),
    ]);
  });
});
