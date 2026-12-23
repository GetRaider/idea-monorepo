import { randomUUID } from "crypto";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { CreateTaskBodySchema } from "@repo/api/todex";

import { users } from "../src/db/auth-schema";
import { ensureOwnerWorkspace } from "../src/db/ensure-workspace";
import { EpicsService } from "../src/modules/epics/epics.service";
import { SpaceFoldersService } from "../src/modules/folders/space-folders.service";
import { RelationsService } from "../src/modules/relations/relations.service";
import { SpacesService } from "../src/modules/spaces/spaces.service";
import { RecurrenceService } from "../src/modules/tasks/recurrence.service";
import { TasksService } from "../src/modules/tasks/tasks.service";
import { WorkspaceService } from "../src/modules/workspace/workspace.service";

/** A fresh user and workspace with one Space, for database tests. */
export async function seedWorkspace(
  database: NodePgDatabase,
): Promise<SeededWorkspace> {
  const workspaceService = new WorkspaceService(database);
  const relations = new RelationsService(database);
  const spaces = new SpacesService(
    database,
    workspaceService,
    new SpaceFoldersService(database, workspaceService),
    relations,
  );
  const tasks = new TasksService(
    database,
    spaces,
    new EpicsService(database, spaces, relations),
    relations,
    workspaceService,
    undefined,
    new RecurrenceService(database),
  );
  const userId = randomUUID();
  await database.insert(users).values({
    id: userId,
    name: "Tester",
    email: `tester-${userId}@example.com`,
    emailVerified: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  const member = await ensureOwnerWorkspace(database, userId, "Tester");
  if (!member) throw new Error("Workspace seed failed");
  const { workspaceId } = member;
  const spaceId = (await spaces.create(workspaceId, { name: "Work" })).id;
  return {
    workspaceId,
    userId,
    spaceId,
    tasks,
    createTask: (summary) =>
      tasks.create(
        workspaceId,
        CreateTaskBodySchema.parse({ spaceId, summary, estimation: 30 }),
        userId,
      ),
  };
}

export interface SeededWorkspace {
  workspaceId: string;
  userId: string;
  spaceId: string;
  tasks: TasksService;
  createTask: (summary: string) => ReturnType<TasksService["create"]>;
}
