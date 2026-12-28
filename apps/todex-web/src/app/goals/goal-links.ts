import { TaskStatus } from "@repo/api/todex";
import type { Epic, Task } from "@repo/api/todex";

/** Linked tasks under their epics, in order of first appearance. */
export function groupByEpic(
  linked: readonly Task[],
  epicById: ReadonlyMap<string, Epic>,
): LinkedGroups {
  const epics = new Map<string, LinkedEpic>();
  const loose: Task[] = [];
  for (const task of linked) {
    const epic = task.epicId ? epicById.get(task.epicId) : undefined;
    if (!epic) {
      loose.push(task);
      continue;
    }
    const group = epics.get(epic.id);
    if (group) group.tasks.push(task);
    else epics.set(epic.id, { epic, tasks: [task] });
  }
  return { epics: [...epics.values()], loose };
}

/** Tasks that linking an epic adds: all of its own, not the cancelled ones. */
export function tasksToLink(
  epicId: string,
  tasks: readonly Task[],
  linkedTaskIds: readonly string[],
): string[] {
  return tasks
    .filter(
      (task) =>
        task.epicId === epicId &&
        task.parentTaskId === null &&
        isLinkable(task, linkedTaskIds),
    )
    .map((task) => task.id);
}

export function isLinkable(task: Task, linkedTaskIds: readonly string[]) {
  return (
    task.status !== TaskStatus.CANCELLED && !linkedTaskIds.includes(task.id)
  );
}

export interface LinkedEpic {
  epic: Epic;
  tasks: Task[];
}

interface LinkedGroups {
  epics: LinkedEpic[];
  loose: Task[];
}
