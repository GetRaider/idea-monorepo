import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import { describe, expect, it } from "vitest";

import type { PreferencesService } from "../preferences/preferences.service";
import { AiEnabledGuard } from "./ai-enabled.guard";

describe("AiEnabledGuard", () => {
  it("rejects a request with no user", async () => {
    const guard = new AiEnabledGuard(preferences(false));
    await expect(
      guard.canActivate(contextFor(undefined)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("rejects the in-app agent while AI is off", async () => {
    const guard = new AiEnabledGuard(preferences(false));
    await expect(
      guard.canActivate(contextFor("user-1")),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("allows the in-app agent while AI is on", async () => {
    const guard = new AiEnabledGuard(preferences(true));
    await expect(guard.canActivate(contextFor("user-1"))).resolves.toBe(true);
  });
});

function preferences(aiEnabled: boolean) {
  return {
    get: async () => ({ aiEnabled }),
  } as PreferencesService;
}

function contextFor(userId: string | undefined) {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ userId }),
    }),
  } as ExecutionContext;
}
