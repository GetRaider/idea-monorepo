import { describe, expect, it } from "vitest";

import { orderWeek, weekOffset } from "./week";

describe("weekOffset", () => {
  it("counts from the first day of the account's week", () => {
    expect([0, 1, 6].map((day) => weekOffset(day, "monday"))).toEqual([
      6, 0, 5,
    ]);
    expect([0, 1, 6].map((day) => weekOffset(day, "sunday"))).toEqual([
      0, 1, 6,
    ]);
  });
});

describe("orderWeek", () => {
  it("moves Sunday to the front", () => {
    expect(orderWeek([1, 2, 3, 4, 5, 6, 0], "sunday")).toEqual([
      0, 1, 2, 3, 4, 5, 6,
    ]);
    expect(orderWeek([1, 2, 3, 4, 5, 6, 0], "monday")).toEqual([
      1, 2, 3, 4, 5, 6, 0,
    ]);
  });
});
