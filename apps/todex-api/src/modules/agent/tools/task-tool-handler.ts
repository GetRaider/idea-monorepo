import { randomUUID } from "crypto";
import { Injectable } from "@nestjs/common";
import { TaskPriority, TaskStatus } from "@repo/api/todex";
import { z } from "zod";

import { PreferencesService } from "../../preferences/preferences.service";
import { TasksService } from "../../tasks/tasks.service";
import type { ToolHandler } from "./tool-handler";

const DEFAULT_TASK_ESTIMATION_MINUTES = 30;

const taskStatusSchema = z.enum([
  TaskStatus.TODO,
  TaskStatus.IN_PROGRESS,
  TaskStatus.DONE,
  TaskStatus.CANCELLED,
]);

const taskPrioritySchema = z.enum([
  TaskPriority.LOW,
  TaskPriority.MEDIUM,
  TaskPriority.HIGH,
  TaskPriority.CRITICAL,
]);

@Injectable()
export class TaskToolHandler {
  constructor(
    private readonly tasks: TasksService,
    private readonly preferences: PreferencesService,
  ) {}

  handlers(): ToolHandler[] {
    return [
      {
        name: "list_tasks",
        access: "read",
        description: "List tasks in a space in the current workspace.",
        parameters: z.object({ spaceId: z.string().min(1) }).strict(),
        handle: async ({ workspaceId, args }) => {
          const { spaceId } = args as { spaceId: string };
          return this.tasks.list(workspaceId, { spaceId });
        },
      },
      {
        name: "get_task",
        access: "read",
        description: "Get one task in the current workspace by id.",
        parameters: z.object({ taskId: z.string().min(1) }).strict(),
        handle: async ({ workspaceId, args }) => {
          const { taskId } = args as { taskId: string };
          return this.tasks.get(workspaceId, taskId);
        },
      },
      {
        name: "create_task",
        access: "write",
        description: "Create a task in a space in the current workspace.",
        parameters: z
          .object({
            spaceId: z.string().min(1),
            summary: z.string().min(1),
            description: z.string().optional(),
            status: taskStatusSchema.optional(),
            priority: taskPrioritySchema.optional(),
          })
          .strict(),
        handle: async ({ workspaceId, userId, args }) => {
          const body = args as {
            spaceId: string;
            summary: string;
            description?: string;
            status?: (typeof TaskStatus)[keyof typeof TaskStatus];
            priority?: (typeof TaskPriority)[keyof typeof TaskPriority];
          };
          return this.tasks.create(
            workspaceId,
            await this.preferences.routeAgentTask(workspaceId, userId, {
              spaceId: body.spaceId,
              summary: body.summary,
              description: body.description ?? "",
              status: body.status,
              priority: body.priority,
              estimation: DEFAULT_TASK_ESTIMATION_MINUTES,
            }),
            userId,
          );
        },
      },
      {
        name: "update_task",
        access: "write",
        description: "Update a task in the current workspace.",
        parameters: z
          .object({
            taskId: z.string().min(1),
            summary: z.string().min(1).optional(),
            description: z.string().optional(),
            status: taskStatusSchema.optional(),
            priority: taskPrioritySchema.optional(),
          })
          .strict(),
        handle: async ({ workspaceId, args }) => {
          const body = args as {
            taskId: string;
            summary?: string;
            description?: string;
            status?: (typeof TaskStatus)[keyof typeof TaskStatus];
            priority?: (typeof TaskPriority)[keyof typeof TaskPriority];
          };
          const current = await this.tasks.get(workspaceId, body.taskId);
          return this.tasks.update(workspaceId, body.taskId, {
            summary: body.summary,
            description: body.description,
            status: body.status,
            priority: body.priority,
            version: current.version,
            transitionId: randomUUID(),
          });
        },
      },
      {
        name: "delete_task",
        access: "write",
        description: "Delete a task in the current workspace.",
        parameters: z.object({ taskId: z.string().min(1) }).strict(),
        handle: async ({ workspaceId, args }) => {
          const { taskId } = args as { taskId: string };
          const current = await this.tasks.get(workspaceId, taskId);
          await this.tasks.remove(workspaceId, taskId, {
            version: current.version,
            transitionId: randomUUID(),
          });
          return { ok: true };
        },
      },
    ];
  }
}
