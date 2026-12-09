import { describe, expect, it } from "vitest";

import { sanitizeTaskDescription } from "./calendar-task-description";

describe("sanitizeTaskDescription", () => {
  it("drops an image event handler and keeps the paragraph", () => {
    const sanitized = sanitizeTaskDescription(
      "<img src=x onerror=alert(1)><p>ok</p>",
    );
    expect(sanitized).toContain("<p>ok</p>");
    expect(sanitized).not.toMatch(/onerror|img/i);
  });

  it("keeps lists, links, and mention attributes", () => {
    const html = [
      '<ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>done</p></li></ul>',
      '<p>See <a href="https://x.test" target="_blank" rel="noopener noreferrer">docs</a></p>',
      '<p>See <a href="/docs/doc-1" data-target-type="doc" data-target-id="doc-1" data-label="Launch">@Launch</a></p>',
      '<p>See <span data-target-type="task" data-target-id="task-1" data-label="TDX-4 Ship">@TDX-4 Ship</span></p>',
    ].join("");
    expect(sanitizeTaskDescription(html)).toBe(html);
  });
});
