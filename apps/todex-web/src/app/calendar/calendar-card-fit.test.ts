import { describe, expect, it } from "vitest";

import { besideCard, fitCard, fitCardLeft } from "./calendar-card-fit";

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

describe("fitCardLeft", () => {
  it("moves an expanded card left so it stays on screen", () => {
    expect(fitCardLeft(300, 360, 700)).toBe(300);
    expect(fitCardLeft(300, 500, 700)).toBe(192);
  });

  it("never starts left of the grid", () => {
    expect(fitCardLeft(40, 500, 480)).toBe(0);
  });
});

describe("besideCard", () => {
  const card = { left: 400, right: 768 };
  const trigger = { left: 560, right: 700 };

  it("opens to the right of the card when there is more room there", () => {
    expect(besideCard(card, trigger, 1600)).toEqual({
      side: "right",
      align: "start",
      sideOffset: 76,
    });
  });

  it("opens to the left when the card sits near the right edge", () => {
    expect(
      besideCard(
        { left: 1100, right: 1468 },
        { left: 1250, right: 1400 },
        1600,
      ),
    ).toEqual({
      side: "left",
      align: "start",
      sideOffset: 158,
    });
  });
});
