import { describe, expect, it } from "vitest";
import type { RescalePreview } from "@repo/api/todex";

import {
  applyBlockedReason,
  describeChange,
  rescaleOverlay,
} from "./calendar-rescale-helpers";

const preview: RescalePreview = {
  date: "2026-12-03",
  timeZone: "UTC",
  dayStart: "2026-12-03T00:00:00.000Z",
  window: { start: 690, end: 1440 },
  planHash: "hash",
  blocks: [
    block("growth@2026-12-03T10:30:00.000Z", "Software Growth", 630, 900),
    block("side", "Side Product", 900, 1020),
    block("gym", "Gym", 1020, 1080),
    block("deep", "Deep work", 1080, 1200),
  ],
  changes: [
    {
      kind: "moved",
      key: "growth@2026-12-03T10:30:00.000Z",
      from: { start: 630, end: 900 },
      to: { start: 690, end: 960 },
    },
    {
      kind: "resized",
      key: "side",
      from: { start: 900, end: 1020 },
      to: { start: 960, end: 1035 },
    },
    {
      kind: "split",
      key: "deep",
      from: { start: 1080, end: 1200 },
      to: [
        { start: 1035, end: 1065 },
        { start: 1110, end: 1200 },
      ],
    },
    { kind: "dropped", key: "gym", from: { start: 1020, end: 1080 } },
  ],
  perSpace: [],
  deficit: null,
};

describe("rescaleOverlay", () => {
  it("draws a ghost for every new place and marks the blocks that change", () => {
    const overlay = rescaleOverlay(preview, new Map([["side", "#22c55e"]]));

    expect(
      overlay.ghosts.map((ghost) => [
        ghost.key,
        ghost.kind,
        ghost.title,
        ghost.start.toISOString(),
        ghost.end.toISOString(),
        ghost.color,
      ]),
    ).toEqual([
      [
        "rescale:growth@2026-12-03T10:30:00.000Z:0",
        "rescale",
        "Software Growth",
        "2026-12-03T11:30:00.000Z",
        "2026-12-03T16:00:00.000Z",
        "#7c7c86",
      ],
      [
        "rescale:side:0",
        "rescale",
        "Side Product",
        "2026-12-03T16:00:00.000Z",
        "2026-12-03T17:15:00.000Z",
        "#22c55e",
      ],
      [
        "rescale:deep:0",
        "rescale",
        "Deep work",
        "2026-12-03T17:15:00.000Z",
        "2026-12-03T17:45:00.000Z",
        "#7c7c86",
      ],
      [
        "rescale:deep:1",
        "rescale",
        "Deep work",
        "2026-12-03T18:30:00.000Z",
        "2026-12-03T20:00:00.000Z",
        "#7c7c86",
      ],
    ]);
    expect([...overlay.changedKeys]).toEqual([
      "growth@2026-12-03T10:30:00.000Z",
      "side",
      "deep",
      "gym",
    ]);
    expect(overlay.ghosts.every((ghost) => ghost.readOnly)).toBe(true);
  });
});

describe("describeChange", () => {
  it("says what happens to each block in local clock times", () => {
    expect(
      preview.changes.map((change) => describeChange(change, preview)),
    ).toEqual([
      { title: "Software Growth", detail: "Moves 10:30–15:00 → 11:30–16:00" },
      { title: "Side Product", detail: "Shrinks 15:00–17:00 → 16:00–17:15" },
      {
        title: "Deep work",
        detail: "Splits 18:00–20:00 → 17:15–17:45, 18:30–20:00",
      },
      { title: "Gym", detail: "Dropped (17:00–18:00)" },
    ]);
  });

  it("says when a block grows", () => {
    expect(
      describeChange(
        {
          kind: "resized",
          key: "side",
          from: { start: 900, end: 1020 },
          to: { start: 900, end: 1080 },
        },
        preview,
      ).detail,
    ).toBe("Grows 15:00–17:00 → 15:00–18:00");
  });
});

describe("applyBlockedReason", () => {
  it("allows apply only when there are changes and the day fits", () => {
    expect(applyBlockedReason(preview)).toBeNull();
    expect(applyBlockedReason({ ...preview, changes: [] })).toBe(
      "Nothing to change.",
    );
    expect(
      applyBlockedReason({
        ...preview,
        deficit: { minutes: 30, bySpace: [] },
      }),
    ).toBe("The day doesn't fit, so nothing can be applied.");
  });
});

function block(key: string, title: string, start: number, end: number) {
  return {
    key,
    eventId: key,
    seriesEventId: null,
    originalStart: null,
    title,
    spaceId: null,
    mode: "flexible" as const,
    start,
    end,
  };
}
