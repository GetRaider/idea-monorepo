import { describe, expect, it } from "vitest";

import { goalHistoryLine } from "./goal-history";

const createdAt = "2026-12-01T10:00:00.000Z";

describe("goalHistoryLine", () => {
  it("names statuses, periods and dates", () => {
    const line = (
      kind: "status" | "deadline" | "when",
      from: string | null,
      to: string | null,
    ) => goalHistoryLine({ kind, id: "entry", from, to, createdAt }, 2026);
    expect(line("status", "todo", "active")).toBe(
      "Status changed: To Do → In Progress",
    );
    expect(line("when", null, "Q1 2027")).toBe(
      "When changed: Backlog → Q1 2027",
    );
    expect(line("deadline", null, "2027-02-15")).toBe(
      "Due date set to 15 Feb 2027",
    );
    expect(line("deadline", "2026-12-31", "2027-02-15")).toBe(
      "Due date changed: 31 Dec → 15 Feb 2027",
    );
    expect(line("deadline", "2026-12-31", null)).toBe("Due date removed");
  });
});
