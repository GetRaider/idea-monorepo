import type {
  CalendarTaskLink,
  ScheduleSlot,
  ScheduleSlotInput,
  Task,
} from "@repo/api/todex";

import { unlinkedTasks } from "./calendar-blocks";
import { inboxFirst } from "./calendar-view-state";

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

/** Moves one slot, or adds a new one when there is no slot to move. */
export function nextScheduleSlots(
  slots: ScheduleSlot[],
  slotId: string | null,
  startAt: string,
  endAt: string,
): ScheduleSlotInput[] {
  if (!slotId) return [...slots, { startAt, endAt }];
  return slots.map((slot) =>
    slot.id === slotId ? { ...slot, startAt, endAt } : slot,
  );
}

/** Takes one slot off the calendar; it stays on the task as history. */
export function retireSlot(
  slots: ScheduleSlot[],
  slotId: string,
  retiredAt: string,
): ScheduleSlotInput[] {
  return slots.map((slot) =>
    slot.id === slotId ? { ...slot, retiredAt } : slot,
  );
}

/** Open tasks with no time and no event yet, without the Spaces the filter hides. */
export function unscheduledTasks(
  tasks: Task[],
  links: CalendarTaskLink[],
  hiddenSpaceIds: string[],
) {
  return unlinkedTasks(tasks, links).filter(
    (task) => isUnscheduledTask(task) && !hiddenSpaceIds.includes(task.spaceId),
  );
}

/** One group per Space that has tasks, Inbox first, with the summed estimates. */
export function groupTasksBySpace<S extends { id: string; isInbox: boolean }>(
  tasks: Task[],
  spaces: S[],
): SpaceTaskGroup<S>[] {
  return inboxFirst(spaces).flatMap((space) => {
    const spaceTasks = tasks.filter((task) => task.spaceId === space.id);
    if (spaceTasks.length === 0) return [];
    const minutes = spaceTasks.reduce(
      (total, task) => total + (task.estimation ?? 0),
      0,
    );
    return [{ space, tasks: spaceTasks, minutes }];
  });
}

/** An open task with no time in the calendar yet. */
function isUnscheduledTask(task: Pick<Task, "scheduleSlots" | "status">) {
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

export interface SpaceTaskGroup<S> {
  space: S;
  tasks: Task[];
  minutes: number;
}
