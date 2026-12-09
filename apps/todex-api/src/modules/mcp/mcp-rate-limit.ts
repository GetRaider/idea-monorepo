export class McpRateLimit {
  private readonly buckets = new Map<string, RateBucket>();

  constructor(
    private readonly limit = MCP_REQUESTS_PER_MINUTE,
    private readonly windowMs = MCP_WINDOW_MS,
  ) {}

  allow(userId: string, now = Date.now()): boolean {
    const bucket = this.buckets.get(userId);
    if (!bucket || now - bucket.startedAt >= this.windowMs) {
      this.buckets.set(userId, { startedAt: now, count: 1 });
      return true;
    }
    if (bucket.count >= this.limit) return false;
    bucket.count += 1;
    return true;
  }
}

export const MCP_REQUESTS_PER_MINUTE = 120;

export const MCP_WINDOW_MS = 60_000;

interface RateBucket {
  startedAt: number;
  count: number;
}
