import { describe, expect, it } from "vitest";

import { BUILT_IN_TEMPLATES } from "./doc-template.ts";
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
