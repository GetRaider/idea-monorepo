import { describe, expect, it } from "vitest";

import {
  MCP_REQUESTS_PER_MINUTE,
  MCP_WINDOW_MS,
  McpRateLimit,
} from "./mcp-rate-limit";

describe("McpRateLimit", () => {
  it("rejects the 121st call in a minute and leaves other users alone", () => {
    const limit = new McpRateLimit();
    for (let attempt = 0; attempt < MCP_REQUESTS_PER_MINUTE; attempt += 1) {
      expect(limit.allow("user-1", 1_000)).toBe(true);
    }
    expect(limit.allow("user-1", 1_000)).toBe(false);
    expect(limit.allow("user-2", 1_000)).toBe(true);
    expect(limit.allow("user-1", 1_000 + MCP_WINDOW_MS)).toBe(true);
  });
});
