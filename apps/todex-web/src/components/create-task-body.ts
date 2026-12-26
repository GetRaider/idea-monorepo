import type { CreateTaskBody, Task } from "@repo/api/todex";

import {
  dateInputToLocalDayStartIso,
  scheduleSlotsFrom,
} from "../app/planning/task-helpers";

export function createTaskBody(draft: CreateTaskDraft): CreateTaskRequest {
  const startAt = dateInputToLocalDayStartIso(draft.scheduleDate);
  return {
    spaceId: draft.spaceId,
    summary: draft.name.trim(),
    estimation: draft.estimation,
    status: draft.status,
    priority: draft.priority,
    ...(startAt
      ? { scheduleSlots: scheduleSlotsFrom(startAt, draft.estimation) }
      : {}),
    ...(draft.sectionId ? { sectionId: draft.sectionId } : {}),
    ...(draft.epicId ? { epicId: draft.epicId } : {}),
  };
}

type CreateTaskRequest = Omit<CreateTaskBody, "description">;

export interface CreateTaskDraft {
  spaceId: string;
  name: string;
  estimation: number;
  status: Task["status"];
  priority: Task["priority"];
  /** `YYYY-MM-DD`, or empty. */
  scheduleDate: string;
  sectionId: string | null;
  epicId: string | null;
}
