import type { IncomingMessage, ServerResponse } from "node:http";

export function isCrossSiteWrite(input: CrossSiteWriteInput): boolean {
  const method = input.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return false;
  const path = input.path.split("?")[0] ?? "";
  if (isSkippedPath(path)) return false;
  if (path !== "/v1" && !path.startsWith("/v1/")) return false;
  if (normalizeHeader(input.secFetchSite) === "cross-site") return true;
  const origin = normalizeHeader(input.origin);
  if (origin !== undefined && origin !== input.webOrigin.toLowerCase()) return true;
  return false;
}

export function crossSiteGuard(webOrigin: string) {
  return (
    request: IncomingMessage & { originalUrl?: string },
    response: ServerResponse,
    next: (error?: unknown) => void,
  ) => {
    const path = request.originalUrl ?? request.url ?? "";
    if (
      isCrossSiteWrite({
        method: request.method ?? "GET",
        path,
        secFetchSite: headerValue(request, "sec-fetch-site"),
        origin: headerValue(request, "origin"),
        webOrigin,
      })
    ) {
      response.statusCode = 403;
      response.setHeader("Content-Type", "application/json");
      response.end(JSON.stringify({ message: "Cross-site request rejected" }));
      return;
    }
    next();
  };
}

function isSkippedPath(path: string): boolean {
  return (
    path === "/api/auth" ||
    path.startsWith("/api/auth/") ||
    path === "/mcp" ||
    path.startsWith("/mcp/") ||
    path.startsWith("/.well-known/")
  );
}

function headerValue(request: IncomingMessage, name: string): string | undefined {
  const value = request.headers[name];
  if (Array.isArray(value)) return value[0];
  return value;
}

function normalizeHeader(value: string | null | undefined): string | undefined {
  if (value == null) return undefined;
  const trimmed = value.trim();
  if (trimmed.length === 0) return undefined;
  return trimmed.toLowerCase();
}

interface CrossSiteWriteInput {
  method: string;
  path: string;
  secFetchSite?: string | null;
  origin?: string | null;
  webOrigin: string;
}
