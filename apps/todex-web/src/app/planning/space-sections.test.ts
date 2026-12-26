import { describe, expect, it } from "vitest";

import { parseSectionNames } from "./space-sections";

describe("parseSectionNames", () => {
  it("splits the names and keeps each once", () => {
    expect(parseSectionNames(" Product, product,, Design ")).toEqual([
      "Product",
      "Design",
    ]);
    expect(parseSectionNames(" , ")).toEqual([]);
  });
});
