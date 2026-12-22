import { describe, expect, it } from "vitest";
import { UpdateUserPreferencesBodySchema } from "@repo/api/todex";
import type { UserPreferences } from "@repo/api/todex";

import { PreferencesService } from "./preferences.service";

describe("PreferencesService", () => {
  it("reads a missing row with Calendar and Counters on and AI off", async () => {
    const service = new PreferencesService(fakeDatabase() as never);

    await expect(service.get("user-1")).resolves.toEqual({
      calendarEnabled: true,
      countersEnabled: true,
      aiEnabled: false,
      sleepMode: "derived",
      sleepMinMinutes: 480,
      timeZone: "UTC",
      timeFormat: "24h",
    });
  });

  it("stores the time format", async () => {
    const service = new PreferencesService(fakeDatabase() as never);

    await expect(
      service.update("user-1", { timeFormat: "12h" }),
    ).resolves.toMatchObject({ timeFormat: "12h", timeZone: "UTC" });
    await expect(service.get("user-1")).resolves.toMatchObject({
      timeFormat: "12h",
    });
  });

  it("stores the sleep mode and minimum", async () => {
    const service = new PreferencesService(fakeDatabase() as never);

    await expect(
      service.update("user-1", { sleepMode: "blocks", sleepMinMinutes: 450 }),
    ).resolves.toMatchObject({ sleepMode: "blocks", sleepMinMinutes: 450 });
    await expect(service.get("user-1")).resolves.toMatchObject({
      sleepMode: "blocks",
      sleepMinMinutes: 450,
    });
  });

  it("rejects a sleep minimum outside 0-16 hours", () => {
    const parse = (sleepMinMinutes: number) =>
      UpdateUserPreferencesBodySchema.safeParse({ sleepMinMinutes }).success;
    expect(parse(480)).toBe(true);
    expect(parse(-1)).toBe(false);
    expect(parse(16 * 60 + 1)).toBe(false);
  });

  it("changes only the setting it is sent", async () => {
    const service = new PreferencesService(fakeDatabase() as never);

    await expect(
      service.update("user-1", { countersEnabled: false }),
    ).resolves.toMatchObject({
      calendarEnabled: true,
      countersEnabled: false,
      aiEnabled: false,
    });
    await expect(
      service.update("user-1", { calendarEnabled: false }),
    ).resolves.toMatchObject({ calendarEnabled: false, countersEnabled: false });
    await expect(
      service.update("user-1", { countersEnabled: true }),
    ).resolves.toMatchObject({ calendarEnabled: false, countersEnabled: true });
    await expect(service.get("user-1")).resolves.toMatchObject({
      calendarEnabled: false,
      countersEnabled: true,
      timeZone: "UTC",
    });
  });

  it("rejects an update that changes nothing", () => {
    expect(UpdateUserPreferencesBodySchema.safeParse({}).success).toBe(false);
  });
});

/** One preferences row with the column defaults and upsert of Postgres. */
function fakeDatabase() {
  let row: UserPreferences | undefined;
  return {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => (row ? [row] : []),
        }),
      }),
    }),
    insert: () => ({
      values: (values: Partial<UserPreferences>) => ({
        onConflictDoUpdate: ({ set }: { set: Partial<UserPreferences> }) => ({
          returning: async () => {
            row = row
              ? { ...row, ...set }
              : {
                  calendarEnabled: true,
                  countersEnabled: true,
                  aiEnabled: false,
                  sleepMode: "derived",
                  sleepMinMinutes: 480,
                  timeZone: "UTC",
                  timeFormat: "24h",
                  ...values,
                };
            return [row];
          },
        }),
      }),
    }),
  };
}
