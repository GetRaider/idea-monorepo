import { afterEach, expect, it, vi } from "vitest";

import { putCheckInSchema } from "@repo/evolin-shared";

import { getRequestContext, putCheckIn } from "./habits";

vi.mock("expo-constants", () => ({ default: {} }));

afterEach(() => vi.unstubAllGlobals());

it("sends checkpoint fields in the body and routing fields only in the URL", async () => {
  const fetch = vi.fn(async (_url: string, options: RequestInit) => {
    const body = JSON.parse(String(options.body));
    const accepted = putCheckInSchema.safeParse(body).success;
    return Response.json(
      accepted
        ? {}
        : {
            statusCode: 400,
            code: "VALIDATION_ERROR",
            message: "Invalid checkpoint body",
            details: {},
          },
      { status: accepted ? 200 : 400 },
    );
  });
  vi.stubGlobal("fetch", fetch);
  const { date } = getRequestContext();
  const selection = {
    habitId: "habit-id",
    checkpointIndex: 2,
    status: "completed" as const,
    skipReason: null,
    note: null,
  };

  await putCheckIn(
    selection.habitId,
    date,
    selection.checkpointIndex,
    selection,
  );
  expect(fetch).toHaveBeenCalledWith(
    expect.stringContaining(`/v1/habits/habit-id/check-ins/${date}/2`),
    expect.objectContaining({ method: "PUT" }),
  );
});
