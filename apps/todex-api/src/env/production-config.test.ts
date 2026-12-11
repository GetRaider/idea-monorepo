import { afterEach, describe, expect, it, vi } from "vitest";

import { assertProductionConfig } from "./env";

describe("assertProductionConfig", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects a short secret", () => {
    expect(() =>
      assertProductionConfig({ ...validConfig, BETTER_AUTH_SECRET: "short-secret" }),
    ).toThrow(/BETTER_AUTH_SECRET/);
  });

  it("rejects a secret that contains replace-with", () => {
    expect(() =>
      assertProductionConfig({
        ...validConfig,
        BETTER_AUTH_SECRET: "replace-with-a-long-random-secret",
      }),
    ).toThrow(/BETTER_AUTH_SECRET/);
  });

  it("rejects a secret that contains your_random", () => {
    expect(() =>
      assertProductionConfig({
        ...validConfig,
        BETTER_AUTH_SECRET: "your_random-secret-with-enough-length",
      }),
    ).toThrow(/BETTER_AUTH_SECRET/);
  });

  it("rejects an API URL that is not https", () => {
    expect(() =>
      assertProductionConfig({
        ...validConfig,
        API_BASE_URL: "http://api.example.com",
      }),
    ).toThrow(/API_BASE_URL/);
  });

  it("rejects a web URL that is not https", () => {
    expect(() =>
      assertProductionConfig({
        ...validConfig,
        WEB_BASE_URL: "http://app.example.com",
      }),
    ).toThrow(/WEB_BASE_URL/);
  });

  it("rejects an empty allowlist", () => {
    expect(() =>
      assertProductionConfig({ ...validConfig, TODEX_ALLOWED_EMAILS: "  , " }),
    ).toThrow(/TODEX_ALLOWED_EMAILS/);
  });

  it("rejects a database URL that uses the password placeholder", () => {
    expect(() =>
      assertProductionConfig({
        ...validConfig,
        DATABASE_URL: "postgresql://postgres:password@localhost:5432/todex",
      }),
    ).toThrow(/DATABASE_URL/);
  });

  it("accepts a full production config", () => {
    expect(() => assertProductionConfig(validConfig)).not.toThrow();
  });

  it("allows SameSite=none and warns once", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(() =>
      assertProductionConfig({ ...validConfig, AUTH_COOKIE_SAMESITE: "none" }),
    ).not.toThrow();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toEqual(expect.stringContaining("AUTH_COOKIE_SAMESITE"));
  });

  it("does not apply the rules outside production", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(() =>
      assertProductionConfig({
        ...validConfig,
        NODE_ENV: "development",
        BETTER_AUTH_SECRET: "replace-with",
        API_BASE_URL: "http://localhost:8091",
        DATABASE_URL: "postgresql://postgres:password@localhost:5434/todex",
        TODEX_ALLOWED_EMAILS: "",
      }),
    ).not.toThrow();
    expect(warn).not.toHaveBeenCalled();
  });
});

const validConfig = {
  NODE_ENV: "production",
  BETTER_AUTH_SECRET: "a-real-production-secret-with-32b",
  API_BASE_URL: "https://api.example.com",
  WEB_BASE_URL: "https://app.example.com",
  TODEX_ALLOWED_EMAILS: "owner@example.com",
  DATABASE_URL: "postgresql://postgres:real-secret@localhost:5432/todex",
  AUTH_COOKIE_SAMESITE: "lax",
} as const;
