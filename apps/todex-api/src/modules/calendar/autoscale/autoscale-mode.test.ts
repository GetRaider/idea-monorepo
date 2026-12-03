import { describe, expect, it } from "vitest";
import {
  CreateAutoscaleLockBodySchema,
  resolveAutoscaleMode,
  type AutoscaleModeSource,
} from "@repo/api/todex";

const own: AutoscaleModeSource = {
  spaceId: "space-1",
  organizerSelf: true,
  autoscaleMode: null,
};
const lockThursday = { fromDate: "2026-12-03", untilDate: "2026-12-03" };

describe("resolveAutoscaleMode", () => {
  it("reads an event that was never marked as Flexible", () => {
    expect(
      resolveAutoscaleMode({ event: own, date: "2026-12-03", locks: [] }),
    ).toEqual({
      mode: "flexible",
      reason: "default",
    });
  });

  it("locks an event without a Space before anything else", () => {
    const result = resolveAutoscaleMode({
      event: { ...own, spaceId: null, autoscaleMode: "flexible" },
      date: "2026-12-03",
      locks: [],
    });
    expect(result).toEqual({ mode: "locked", reason: "no_space" });
  });

  it("locks an event organized by someone else", () => {
    const result = resolveAutoscaleMode({
      event: { ...own, organizerSelf: false, autoscaleMode: "flexible" },
      date: "2026-12-03",
      locks: [],
    });
    expect(result).toEqual({ mode: "locked", reason: "organizer" });
  });

  it("lets a lock on the date win over the occurrence and series modes", () => {
    const result = resolveAutoscaleMode({
      event: { ...own, autoscaleMode: "flexible" },
      master: { autoscaleMode: "fixed_length" },
      date: "2026-12-03",
      locks: [lockThursday],
    });
    expect(result).toEqual({ mode: "locked", reason: "lock" });
  });

  it("covers exactly the dates of a lock range, open-ended included", () => {
    const range = { fromDate: "2026-12-01", untilDate: "2026-12-05" };
    const resolve = (date: string, lock = range) =>
      resolveAutoscaleMode({ event: own, date, locks: [lock] }).mode;

    expect(resolve("2026-11-30")).toBe("flexible");
    expect(resolve("2026-12-01")).toBe("locked");
    expect(resolve("2026-12-05")).toBe("locked");
    expect(resolve("2026-12-06")).toBe("flexible");
    expect(
      resolve("2027-06-01", { fromDate: "2026-12-01", untilDate: null }),
    ).toBe("locked");
  });

  it("prefers the occurrence's own mode over the series mode", () => {
    const result = resolveAutoscaleMode({
      event: { ...own, autoscaleMode: "locked" },
      master: { autoscaleMode: "flexible" },
      date: "2026-12-03",
      locks: [],
    });
    expect(result).toEqual({ mode: "locked", reason: "occurrence" });
  });

  it("falls back to the series mode when the occurrence inherits", () => {
    const result = resolveAutoscaleMode({
      event: own,
      master: { autoscaleMode: "fixed_length" },
      date: "2026-12-03",
      locks: [],
    });
    expect(result).toEqual({ mode: "fixed_length", reason: "series" });
  });
});

describe("CreateAutoscaleLockBodySchema", () => {
  it("rejects a range that ends before it starts", () => {
    expect(
      CreateAutoscaleLockBodySchema.safeParse({
        fromDate: "2026-12-05",
        untilDate: "2026-12-01",
      }).success,
    ).toBe(false);
    expect(
      CreateAutoscaleLockBodySchema.safeParse({
        fromDate: "2026-12-05",
        untilDate: null,
      }).success,
    ).toBe(true);
  });
});
