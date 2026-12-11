import type { ExecutionContext } from "@nestjs/common";

export function v1RequestTracker(request: TrackerRequest): string {
  const userId = request.session?.user?.id;
  if (userId) return userId;
  if (request.ip) return request.ip;
  return "unknown";
}

export function skipOutsideV1(context: ExecutionContext): boolean {
  const request = context.switchToHttp().getRequest<PathRequest>();
  const path =
    request.path ||
    request.originalUrl?.split("?")[0] ||
    request.url?.split("?")[0] ||
    "";
  return !path.startsWith("/v1");
}

export const V1_REQUESTS_PER_MINUTE = 300;

export const V1_WINDOW_MS = 60_000;

export const AGENT_ROUTE_THROTTLE = {
  default: { limit: 20, ttl: V1_WINDOW_MS },
};

interface TrackerRequest {
  session?: { user?: { id?: string } };
  ip?: string;
}

interface PathRequest {
  path?: string;
  originalUrl?: string;
  url?: string;
}
