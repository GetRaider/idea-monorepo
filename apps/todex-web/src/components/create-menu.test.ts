import { describe, expect, it } from "vitest";
import {
  CreateTaskBodySchema,
  TaskPriority,
  TaskStatus,
} from "@repo/api/todex";

import { createTaskBody, type CreateTaskDraft } from "./create-task-body";

const draft: CreateTaskDraft = {
  spaceId: "work",
  name: " Plan the week ",
  estimation: 90,
  status: TaskStatus.TODO,
  priority: TaskPriority.HIGH,
  scheduleDate: "2026-03-05",
  sectionId: null,
  epicId: "epic",
};

describe("createTaskBody", () => {
  it("sends the chosen day as a whole-day slot", () => {
    const body = CreateTaskBodySchema.parse(createTaskBody(draft));
    const startAt = new Date(2026, 2, 5);
    expect(body.scheduleSlots).toEqual([
      {
        startAt: startAt.toISOString(),
        endAt: new Date(2026, 2, 6).toISOString(),
      },
    ]);
    expect(body).toMatchObject({ summary: "Plan the week", epicId: "epic" });
  });

  it("leaves out what was not chosen", () => {
    const body = createTaskBody({ ...draft, scheduleDate: "", epicId: null });
    expect(body).not.toHaveProperty("scheduleSlots");
    expect(body).not.toHaveProperty("epicId");
    expect(body).not.toHaveProperty("sectionId");
  });
});
