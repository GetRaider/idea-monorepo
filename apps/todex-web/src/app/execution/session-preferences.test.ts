import { describe, expect, it } from "vitest";

import { parsePreferences } from "./session-preferences";

describe("parsePreferences", () => {
  it("keeps older stored settings", () => {
    expect(
      parsePreferences('{"focusOnStart":true,"sound":true,"vibration":false}'),
    ).toEqual({
      focusOnStart: true,
      sound: true,
      vibration: false,
      clock: "timer",
      goalMinutes: null,
    });
  });

  it("reads the defaults of a session and drops unknown values", () => {
    expect(
      parsePreferences('{"clock":"stopwatch","goalMinutes":50}'),
    ).toMatchObject({ clock: "stopwatch", goalMinutes: 50 });
    expect(
      parsePreferences('{"clock":"sundial","goalMinutes":-1}'),
    ).toMatchObject({ clock: "timer", goalMinutes: null });
  });
});
