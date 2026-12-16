import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("dotenv", () => ({ config: vi.fn() }));

describe("Evolin dev login configuration", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("uses the configured local email and password when opted in", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("EVOLIN_DEV_LOGIN", "true");
    vi.stubEnv("EVOLIN_DEV_EMAIL", " Dev@Evolin.test ");
    vi.stubEnv("EVOLIN_DEV_PASSWORD", "test-password");

    const { env } = await import("./env.js");
    expect(env.devAccount).toEqual({
      email: "dev@evolin.test",
      password: "test-password",
    });
  });

  it("requires a password when opted in", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("EVOLIN_DEV_LOGIN", "true");
    vi.stubEnv("EVOLIN_DEV_PASSWORD", "short");

    await expect(import("./env.js")).rejects.toThrow("EVOLIN_DEV_PASSWORD");
  });

  it("rejects dev login in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("EVOLIN_DEV_LOGIN", "true");
    vi.stubEnv("EVOLIN_DEV_PASSWORD", "test-password");

    await expect(import("./env.js")).rejects.toThrow(
      "EVOLIN_DEV_LOGIN must not be enabled in production.",
    );
  });
});
