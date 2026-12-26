import { describe, expect, it } from "vitest";

import { nextPath } from "./next-path";

describe("nextPath", () => {
  it("keeps a path on this site", () => {
    expect(nextPath("/knowledge/d1?tab=a#b")).toBe("/knowledge/d1?tab=a#b");
    expect(nextPath("/oauth/consent?redirect=https://example.com")).toBe(
      "/oauth/consent?redirect=https://example.com",
    );
  });

  it.each([
    null,
    "",
    "overview",
    "//example.com",
    "/\\example.com",
    "/\t/example.com",
    "https://example.com",
    "javascript:alert(1)",
  ])("ignores another host: %j", (next) => {
    expect(nextPath(next)).toBe("/overview");
  });

  it("does not return a path that leaves the site by itself", () => {
    expect(nextPath("/a/..//example.com")).toBe("/overview");
  });
});
