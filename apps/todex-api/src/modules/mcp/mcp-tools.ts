import { randomUUID } from "crypto";
import {
  BadRequestException,
  ForbiddenException,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import {
  CreateTaskBodySchema,
  ListTasksQuerySchema,
  UpdateTaskBodySchema,
} from "@repo/api/todex";
import type { ZodError, ZodType } from "zod";
import { z } from "zod";

import { rejectWorkspaceArgument } from "../agent/guardrails/reject-workspace-argument";
import type { DocsService } from "../docs/docs.service";
import type { SpacesService } from "../spaces/spaces.service";
import type { PreferencesService } from "../preferences/preferences.service";
import type { TasksService } from "../tasks/tasks.service";
import type { TaskAgentReportsService } from "../tasks/task-agent-reports.service";
import { hasScope, type McpCaller } from "./mcp-auth";
import { KnowledgeSearchError, type KnowledgeSearch } from "./knowledge-search";
import { omitActualTime } from "./omit-actual-time";
import type { RelationsService } from "../relations/relations.service";
import type { TaskContextService } from "./task-context.service";
import type { ToolHandler } from "../agent/tools/tool-handler";

const httpUrl = z
  .string()
  .max(2_000)
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }, "Must be an http(s) URL");

export const listTasksSchema = ListTasksQuerySchema.strict();

export const getTaskSchema = z.object({ taskId: z.string().min(1) }).strict();

export const createTaskSchema = CreateTaskBodySchema.strict();

/** The handler fills in the version and the transition itself. */
export const updateTaskSchema = UpdateTaskBodySchema.omit({
  version: true,
  transitionId: true,
})
  .extend({ taskId: z.string().min(1) })
  .strict();

export const getTaskContextSchema = z
  .object({ taskId: z.string().min(1) })
  .strict();

export const submitTaskAgentReportSchema = z
  .object({
    taskId: z.string().min(1),
    summary: z.string().trim().min(1).max(8_000),
    outcome: z.enum(["implemented", "blocked", "partial"]),
    artifactUrls: z.array(httpUrl).max(20).optional(),
    decisions: z.string().max(8_000).optional(),
  })
  .strict();

export async function callMcpTool(
  deps: McpToolDeps,
  caller: McpCaller,
  name: string,
  args: unknown,
  logger?: Logger,
): Promise<McpToolPayload> {
  const tool =
    TOOLS.find((entry) => entry.name === name) ??
    knowledgeTools(deps.knowledgeTools).find((entry) => entry.name === name);
  if (!tool) return toolError(`Unknown tool: ${name}`);
  if (tool.access === "write" && !hasScope(caller, "todex:write")) {
    return toolError("Missing scope todex:write");
  }
  if (tool.access === "read" && !hasScope(caller, "todex:read")) {
    return toolError("Missing scope todex:read");
  }
  const rejected = rejectWorkspaceArgument(args);
  if (rejected) return toolError(rejected);
  const parsed = tool.schema.safeParse(args);
  if (!parsed.success) return toolError(formatZod(parsed.error));
  if (name === "update_task") {
    if (!hasChange(parsed.data, "taskId")) {
      return toolError("No changes");
    }
  }
  try {
    const data = await tool.handle(deps, caller, parsed.data);
    return { isError: false, data: omitActualTime(data) };
  } catch (error) {
    if (error instanceof KnowledgeSearchError) return toolError(error.message);
    if (error instanceof BadRequestException) {
      return toolError(error.message);
    }
    if (
      error instanceof ForbiddenException ||
      error instanceof NotFoundException
    ) {
      return toolError("Not found");
    }
    logger?.error(
      `${name} ${caller.userId} ${caller.workspaceId} ${error instanceof Error ? error.name : "Error"}`,
    );
    return toolError("Tool failed");
  }
}

function hasChange(value: unknown, idKey: string): boolean {
  if (!value || typeof value !== "object") return false;
  return Object.entries(value).some(
    ([key, field]) => key !== idKey && field !== undefined,
  );
}

function formatZod(error: ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.join(".") || "input";
      return `${path}: ${issue.message}`;
    })
    .join("; ");
}

function toolError(text: string): McpToolPayload {
  return { isError: true, data: text };
}

const TOOLS: McpTool[] = [
  {
    name: "list_spaces",
    access: "read",
    description: "List spaces in the caller's workspace.",
    schema: z.object({}).strict(),
    handle: async (deps, caller) => deps.spaces.list(caller.workspaceId),
  },
  {
    name: "list_tasks",
    access: "read",
    description:
      "List tasks by spaceId, epicId, or a scheduleFrom and scheduleTo range.",
    schema: listTasksSchema,
    handle: async (deps, caller, args) =>
      deps.tasks.list(
        caller.workspaceId,
        args as z.infer<typeof listTasksSchema>,
      ),
  },
  {
    name: "get_task",
    access: "read",
    description: "Get one task by id, including planning fields.",
    schema: getTaskSchema,
    handle: async (deps, caller, args) => {
      const { taskId } = args as z.infer<typeof getTaskSchema>;
      return deps.tasks.get(caller.workspaceId, taskId);
    },
  },
  {
    name: "create_task",
    access: "write",
    description:
      "Create a task. estimation is required and is a positive number of minutes.",
    schema: createTaskSchema,
    handle: async (deps, caller, args) =>
      deps.tasks.create(
        caller.workspaceId,
        await deps.preferences.routeAgentTask(
          caller.workspaceId,
          caller.userId,
          args as z.infer<typeof createTaskSchema>,
        ),
        caller.userId,
      ),
  },
  {
    name: "update_task",
    access: "write",
    description:
      "Update task fields. Status changes only when status is included.",
    schema: updateTaskSchema,
    handle: async (deps, caller, args) => {
      const { taskId, ...body } = args as z.infer<typeof updateTaskSchema> & {
        taskId: string;
      };
      const current = await deps.tasks.get(caller.workspaceId, taskId);
      return deps.tasks.update(caller.workspaceId, taskId, {
        ...body,
        version: current.version,
        transitionId: randomUUID(),
      });
    },
  },
  {
    name: "get_task_context",
    access: "read",
    description:
      "Get one task plus its goal, mentioning docs, epic, parent, recent execution results, and retrieved knowledge.",
    schema: getTaskContextSchema,
    handle: async (deps, caller, args) => {
      const { taskId } = args as z.infer<typeof getTaskContextSchema>;
      return deps.context.get(caller.workspaceId, taskId);
    },
  },
  {
    name: "submit_execution_result",
    access: "write",
    description:
      "Attach an implementation summary to a task. Does not change task status.",
    schema: submitTaskAgentReportSchema,
    handle: async (deps, caller, args) => {
      const body = args as z.infer<typeof submitTaskAgentReportSchema>;
      await deps.tasks.get(caller.workspaceId, body.taskId);
      return deps.results.insert({
        workspaceId: caller.workspaceId,
        taskId: body.taskId,
        userId: caller.userId,
        summary: body.summary,
        outcome: body.outcome,
        artifactUrls: body.artifactUrls ?? [],
        decisions: body.decisions ?? "",
      });
    },
  },
];

/** The MCP tool list: Todex tools plus the shared Knowledge tools. */
export function mcpToolDefinitions(knowledge: ToolHandler[]) {
  return [...TOOLS, ...knowledgeTools(knowledge)].map((tool) => ({
    name: tool.name,
    description: tool.description,
    schema: tool.schema,
    access: tool.access,
  }));
}

function knowledgeTools(handlers: ToolHandler[]): McpTool[] {
  return handlers.map((handler) => ({
    name: handler.name,
    description: handler.description,
    access: handler.access,
    schema: handler.parameters,
    handle: (_deps, caller, args) =>
      handler.handle({ workspaceId: caller.workspaceId, userId: caller.userId, args }),
  }));
}

interface McpTool {
  name: string;
  description: string;
  access: "read" | "write";
  schema: ZodType;
  handle: (
    deps: McpToolDeps,
    caller: McpCaller,
    args: unknown,
  ) => Promise<unknown>;
}

export interface McpToolDeps {
  preferences: PreferencesService;
  knowledgeTools: ToolHandler[];
  docs: DocsService;
  tasks: TasksService;
  relations: Pick<RelationsService, "hop">;
  spaces: SpacesService;
  knowledge: KnowledgeSearch;
  context: TaskContextService;
  results: TaskAgentReportsService;
}

export interface McpToolPayload {
  isError: boolean;
  data: unknown;
}
