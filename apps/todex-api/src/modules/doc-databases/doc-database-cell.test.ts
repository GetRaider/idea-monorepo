import { describe, expect, it } from "vitest";
import { BadRequestException } from "@nestjs/common";
import { validateDocDatabaseCell } from "./doc-database-cell";

describe("Knowledge cell validation", () => {
  it("validates text, numbers and checkboxes", () => {
    expect(validateDocDatabaseCell({ type: "title", options: [] }, "Test")).toBe("Test");
    expect(validateDocDatabaseCell({ type: "number", options: [] }, 4.5)).toBe(4.5);
    expect(validateDocDatabaseCell({ type: "checkbox", options: [] }, false)).toBe(false);
    expect(() => validateDocDatabaseCell({ type: "number", options: [] }, "4")).toThrow(BadRequestException);
  });
  it("enforces select options and unique multi-select values", () => {
    expect(validateDocDatabaseCell({ type: "select", options: ["New", "Done"] }, "Done")).toBe("Done");
    expect(validateDocDatabaseCell({ type: "multi_select", options: ["A", "B"] }, ["A", "B"])).toEqual(["A", "B"]);
    expect(() => validateDocDatabaseCell({ type: "select", options: ["New"] }, "Done")).toThrow(BadRequestException);
    expect(() => validateDocDatabaseCell({ type: "multi_select", options: ["A"] }, ["A", "A"])).toThrow(BadRequestException);
  });
  it("only accepts genuine ISO calendar dates", () => {
    expect(validateDocDatabaseCell({ type: "date", options: [] }, "2026-11-20")).toBe("2026-11-20");
    expect(() => validateDocDatabaseCell({ type: "date", options: [] }, "2026-02-30")).toThrow(BadRequestException);
  });
});
