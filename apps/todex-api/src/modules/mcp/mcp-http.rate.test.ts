import type { IncomingMessage, ServerResponse } from "node:http";
import { describe, expect, it, vi } from "vitest";

import type { DocsService } from "../docs/docs.service";
import type { RelationsService } from "../relations/relations.service";
import type { SpacesService } from "../spaces/spaces.service";
import type { TasksService } from "../tasks/tasks.service";
import type { KnowledgeToolHandler } from "../agent/tools/knowledge-tool-handler";
import type { KnowledgeSearch } from "./knowledge-search";
import type { McpAuthService, McpCaller } from "./mcp-auth";
import { McpHttp } from "./mcp-http";
import { McpRateLimit } from "./mcp-rate-limit";
import type { TaskContextService } from "./task-context.service";
import type { PreferencesService } from "../preferences/preferences.service";
import type { TaskAgentReportsService } from "../tasks/task-agent-reports.service";

describe("McpHttp rate limit", () => {
  it("returns 429 when this user is over the window", async () => {
    const allow = vi.spyOn(McpRateLimit.prototype, "allow").mockReturnValue(false);
    const http = new McpHttp(
      authService("user-1"),
      unused<DocsService>(),
      unused<RelationsService>(),
      unused<TasksService>(),
      unused<SpacesService>(),
      unused<KnowledgeSearch>(),
      unused<TaskContextService>(),
      unused<TaskAgentReportsService>(),
      unused<PreferencesService>(),
      unused<KnowledgeToolHandler>(),
    );
    const response = responseSink();
    await http.handle(request(), response.res);
    expect(response.statusCode).toBe(429);
    expect(response.body).toContain("Too many requests");
    expect(allow).toHaveBeenCalledWith("user-1");
  });
});

function authService(userId: string): McpAuthService {
  return {
    authenticate: async (): Promise<McpCaller> => ({
      userId,
      workspaceId: "workspace-1",
      scopes: new Set(["todex:read"]),
    }),
  } as McpAuthService;
}

function request(): IncomingMessage {
  return {
    method: "POST",
    headers: { authorization: "Bearer token" },
  } as IncomingMessage;
}

function responseSink() {
  const sink = {
    statusCode: 0,
    body: "",
    res: {
      setHeader: () => undefined,
      end: (body?: string) => {
        sink.body = body ?? "";
      },
    } as unknown as ServerResponse,
  };
  Object.defineProperty(sink.res, "statusCode", {
    get: () => sink.statusCode,
    set: (statusCode: number) => {
      sink.statusCode = statusCode;
    },
  });
  return sink;
}

function unused<T>(): T {
  return {} as T;
}
