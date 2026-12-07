import { describe, expect, it } from "vitest";

import { fitCard } from "./calendar-card-fit";

describe("fitCard", () => {
  it("keeps a card that already fits", () => {
    expect(fitCard({ top: 100, maxHeight: 380 }, 300, 900)).toEqual({
      top: 100,
      maxHeight: 300,
    });
  });

  it("moves a taller card up so all of it shows", () => {
    expect(fitCard({ top: 600, maxHeight: 280 }, 460, 900)).toEqual({
      top: 440,
      maxHeight: 460,
    });
  });

  it("only scrolls when the grid itself is shorter than the card", () => {
    expect(fitCard({ top: 50, maxHeight: 200 }, 700, 500)).toEqual({
      top: 0,
      maxHeight: 500,
    });
  });
});
