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
  return patch;
}

export interface TaskDraft {
  title: string;
  start: string;
  end: string;
  status: Task["status"];
  priority: Task["priority"];
}

export interface TaskPatch {
  summary?: string;
  startAt?: string;
  endAt?: string;
  status?: Task["status"];
  priority?: Task["priority"];
}
