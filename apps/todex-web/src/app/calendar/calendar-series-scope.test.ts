import { describe, expect, it } from "vitest";

import { seriesEditRequest } from "./calendar-series-scope";

const master = {
  id: "growth",
  seriesEventId: null,
  originalStart: null,
  start: "2030-01-01T11:30:00.000Z",
  end: "2030-01-01T16:00:00.000Z",
};
const occurrence = "2030-01-03T11:30:00.000Z";
const moved = {
  title: "Growth",
  start: "2030-01-03T12:00:00.000Z",
  end: "2030-01-03T17:00:00.000Z",
};

describe("seriesEditRequest", () => {
  it("edits one occurrence or this and following at its original start", () => {
    expect(seriesEditRequest("instance", master, occurrence, moved)).toEqual({
      eventId: "growth",
      body: { ...moved, scope: "instance", originalStart: occurrence },
    });
    expect(seriesEditRequest("following", master, occurrence, moved)).toEqual({
      eventId: "growth",
      body: { ...moved, scope: "following", originalStart: occurrence },
    });
  });

  it("shifts the whole series by the occurrence's change for all events", () => {
    expect(seriesEditRequest("series", master, occurrence, moved)).toEqual({
      eventId: "growth",
      body: {
        title: "Growth",
        start: "2030-01-01T12:00:00.000Z",
        end: "2030-01-01T17:00:00.000Z",
        scope: "series",
      },
    });
  });
});
