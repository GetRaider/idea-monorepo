import "reflect-metadata";
import { randomUUID } from "crypto";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CreateTaskBodySchema } from "@repo/api/todex";

import { migrateTestDatabase } from "../../../test/migrate-test-database";
import { users } from "../../db/auth-schema";
import { ensureOwnerWorkspace } from "../../db/ensure-workspace";
import { EpicsService } from "../epics/epics.service";
import { SpaceFoldersService } from "../folders/space-folders.service";
import { RelationsService } from "../relations/relations.service";
import { SpacesService } from "../spaces/spaces.service";
import { RecurrenceService } from "../tasks/recurrence.service";
import { TasksService } from "../tasks/tasks.service";
import { WorkspaceService } from "../workspace/workspace.service";
import { CalendarEventsService } from "./calendar-events.service";

const databaseUrl = process.env.TODEX_TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)("calendar task links (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;
  let events: CalendarEventsService;
  let tasksService: TasksService;
  let workspaceId = "";
  let spaceId = "";
  let userId = "";

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    database = drizzle(pool);
    await migrateTestDatabase(pool);
    const workspaceService = new WorkspaceService(database);
    const relations = new RelationsService(database);
    const spacesService = new SpacesService(
      database,
      workspaceService,
      new SpaceFoldersService(database, workspaceService),
      relations,
    );
    tasksService = new TasksService(
      database,
      spacesService,
      new EpicsService(database, spacesService, relations),
      relations,
      workspaceService,
      undefined,
      new RecurrenceService(database),
    );
    events = new CalendarEventsService(
      database,
      { pushEvent: async () => {}, removeEvent: async () => {} } as never,
      { deleteTouching: async () => {} } as never,
    );
    userId = randomUUID();
    await database.insert(users).values({
      id: userId,
      name: "Links tester",
      email: `links-${userId}@example.com`,
      emailVerified: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const member = await ensureOwnerWorkspace(database, userId, "Links tester");
    if (!member) throw new Error("Workspace seed failed");
    workspaceId = member.workspaceId;
    spaceId = (await spacesService.create(workspaceId, { name: "Work" })).id;
  });

  afterAll(async () => {
    await pool.end();
  });

  it("lists every task linked to a live event, in any week", async () => {
    const task = await tasksService.create(
      workspaceId,
      CreateTaskBodySchema.parse({
        spaceId,
        summary: "Write spec",
        estimation: 30,
      }),
      userId,
    );
    const planning = await events.create(workspaceId, userId, {
      title: "Planning",
      start: "2031-05-01T10:00:00.000Z",
      end: "2031-05-01T11:00:00.000Z",
      timeZone: "UTC",
      spaceId,
      taskScope: [task.id],
    });
    const cancelled = await events.create(workspaceId, userId, {
      title: "Dropped",
      start: "2031-05-02T10:00:00.000Z",
      end: "2031-05-02T11:00:00.000Z",
      timeZone: "UTC",
      spaceId,
      taskScope: [task.id],
    });
    await events.remove(workspaceId, userId, cancelled.id, {});

    expect(await events.taskLinks(workspaceId)).toEqual([
      {
        taskId: task.id,
        eventId: planning.id,
        title: "Planning",
        start: "2031-05-01T10:00:00.000Z",
        recurring: false,
      },
    ]);
  });
});
