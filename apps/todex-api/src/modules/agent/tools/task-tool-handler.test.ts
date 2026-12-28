import { describe, expect, it, vi } from "vitest";

import { ToolExecutionLayer } from "./tool-execution-layer";
import { ToolRegistry } from "./tool-registry";
import { TaskToolHandler } from "./task-tool-handler";

describe("TaskToolHandler", () => {
  it("rejects a model-supplied workspace id and creates in the conversation workspace", async () => {
    const tasks = {
      create: vi.fn(async () => ({ id: "task-1" })),
      list: vi.fn(),
      get: vi.fn(),
      update: vi.fn(),
      remove: vi.fn(),
    };
    const registry = new ToolRegistry();
    registry.register(
      new TaskToolHandler(
        tasks as never,
        {
          routeAgentTask: async (_workspaceId, _userId, body) => body,
        } as never,
      ).handlers(),
    );
    const runs = {
      findToolExecution: vi.fn(async () => null),
      insertToolExecution: vi.fn(),
    };
    const layer = new ToolExecutionLayer(registry, runs as never);

    const rejected = await layer.execute({
      workspaceId: "workspace-1",
      userId: "user-1",
      jobId: "job-1",
      agentRunId: "run-1",
      toolCallId: "call-reject",
      name: "create_task",
      args: { workspaceId: "other", spaceId: "board-1", summary: "Nope" },
    });

    expect(rejected).toEqual({
      ok: false,
      error: "workspaceId is not allowed",
    });
    expect(tasks.create).not.toHaveBeenCalled();

    const created = await layer.execute({
      workspaceId: "workspace-1",
      userId: "user-1",
      jobId: "job-1",
      agentRunId: "run-1",
      toolCallId: "call-create",
      name: "create_task",
      args: { spaceId: "board-1", summary: "Agent smoke test" },
    });

    expect(created.ok).toBe(true);
    expect(tasks.create).toHaveBeenCalledWith(
      "workspace-1",
      {
        spaceId: "board-1",
        summary: "Agent smoke test",
        description: "",
        status: undefined,
        priority: undefined,
        estimation: 30,
      },
      "user-1",
    );
  });

  it("closes a task without asking the model for lifecycle fields", async () => {
    const tasks = {
      get: vi.fn(async () => ({ id: "task-1", version: 4 })),
      update: vi.fn(async () => ({ id: "task-1" })),
    };
    const updateTask = new TaskToolHandler(tasks as never, {} as never)
      .handlers()
      .find((handler) => handler.name === "update_task")!;

    await updateTask.handle({
      workspaceId: "workspace-1",
      userId: "user-1",
      args: { taskId: "task-1", status: "done" },
    });

    expect(tasks.update).toHaveBeenCalledWith(
      "workspace-1",
      "task-1",
      expect.objectContaining({
        status: "done",
        version: 4,
        transitionId: expect.any(String),
      }),
    );
  });
});
