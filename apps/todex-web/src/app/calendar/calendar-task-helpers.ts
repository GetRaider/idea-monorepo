import type { Task } from "@repo/api/todex";

/** Only the fields that changed, as `updateTask` takes them. */
export function taskPatch(draft: TaskDraft, saved: TaskDraft): TaskPatch {
  const patch: TaskPatch = {};
  if (draft.title.trim() !== saved.title) patch.summary = draft.title.trim();
  if (draft.start !== saved.start || draft.end !== saved.end) {
    patch.startAt = draft.start;
    patch.endAt = draft.end;
  }
  if (draft.status !== saved.status) patch.status = draft.status;
  if (draft.priority !== saved.priority) patch.priority = draft.priority;
  if (draft.spaceId && draft.spaceId !== saved.spaceId) {
    patch.spaceId = draft.spaceId;
  }
  // The API has no way to clear an estimate, so only a positive one is sent.
  if (draft.estimation && draft.estimation !== saved.estimation) {
    patch.estimation = draft.estimation;
  }
  return patch;
}

/** An open task with no time in the calendar yet. */
export function isUnscheduledTask(
  task: Pick<Task, "scheduleSlots" | "status">,
) {
  return (
    task.status !== "done" &&
    task.status !== "cancelled" &&
    !task.scheduleSlots.some((slot) => slot.retiredAt == null)
  );
}

export interface TaskDraft {
  title: string;
  start: string;
  end: string;
  status: Task["status"];
  priority: Task["priority"];
  spaceId: string | null;
  estimation: number | null;
}

export interface TaskPatch {
  summary?: string;
  startAt?: string;
  endAt?: string;
  status?: Task["status"];
  priority?: Task["priority"];
  spaceId?: string;
  estimation?: number;
}
