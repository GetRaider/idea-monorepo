import { describe, expect, it } from "vitest";

import { describeRedirect } from "./describe-redirect";

describe("describeRedirect", () => {
  it("names an https host", () => {
    expect(describeRedirect("https://example.com/callback")).toEqual({
      kind: "web",
      label: "example.com",
    });
  });

  it("treats loopback callbacks as an app on this computer", () => {
    for (const redirectUri of [
      "http://127.0.0.1:53682/callback",
      "http://localhost:1234/cb",
      "http://[::1]:9/cb",
    ]) {
      expect(describeRedirect(redirectUri)).toEqual({
        kind: "local",
        label: "An app on this computer",
      });
    }
  });

  it("names a custom scheme", () => {
    expect(
      describeRedirect("cursor://anysphere.cursor-mcp/oauth/callback"),
    ).toEqual({
      kind: "app",
      label: "cursor://",
    });
  });

  it("hides unsafe and unparseable targets", () => {
    for (const redirectUri of [
      "javascript:alert(1)",
      "data:text/html,x",
      "not a url",
      "",
      "   ",
    ]) {
      expect(describeRedirect(redirectUri)).toEqual({
        kind: "unknown",
        label: "an unknown destination",
      });
    }
  });
});
