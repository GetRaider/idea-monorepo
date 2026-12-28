import { TaskStatus } from "@repo/api/todex";
import type { Task, UpdateTaskBody } from "@repo/api/todex";

import { PRIORITY_LABEL, STATUS_LABEL, isClosedStatus } from "./task-helpers";

/** Which requests a bulk change needs, and what Undo has to remember. */
export function planBulkChange(
  tasks: readonly Task[],
  taskIds: ReadonlySet<string>,
  change: BulkChange,
): BulkPlan {
  const targets = tasks.filter((task) => taskIds.has(task.id));
  const targetIds = new Set(targets.map((task) => task.id));
  const changing = targets.filter((task) => {
    // The API moves subtasks along with their parent.
    if (change.kind === "space" && hasParentIn(task, targetIds)) return false;
    return !isUnchanged(task, change);
  });
  const requests =
    change.kind === "status"
      ? // Closing a parent also closes its subtasks and changes their version.
        [...changing.filter(isSubtask), ...changing.filter(isRoot)]
      : changing;
  const requestIds = new Set(requests.map((task) => task.id));
  const snapshot =
    change.kind === "priority"
      ? requests
      : tasks.filter(
          (task) => requestIds.has(task.id) || hasParentIn(task, requestIds),
        );
  return {
    targets,
    requests,
    snapshot,
    canUndo: requests.length > 0 && !changesRepeatingTask(requests, change),
  };
}

export function bulkPatch(change: BulkChange): BulkTaskPatch {
  if (change.kind === "status") return { status: change.status };
  if (change.kind === "priority") return { priority: change.priority };
  return { spaceId: change.spaceId };
}

/** What brings `current` back to `before`, or null when nothing is left to do. */
export function undoPatch(
  kind: BulkChange["kind"],
  before: Task,
  current: Task,
): BulkTaskPatch | null {
  if (kind === "priority") {
    return before.priority === current.priority
      ? null
      : { priority: before.priority };
  }
  // The API accepts a stage only on a task in progress.
  const stage =
    before.status === TaskStatus.IN_PROGRESS
      ? { progressStageId: before.progressStageId }
      : {};
  if (kind === "status") {
    return before.status === current.status
      ? null
      : { status: before.status, ...stage };
  }
  const isRestored =
    before.spaceId === current.spaceId &&
    before.sectionId === current.sectionId &&
    before.epicId === current.epicId &&
    before.parentTaskId === current.parentTaskId;
  if (isRestored) return null;
  return {
    ...(before.spaceId === current.spaceId ? {} : { spaceId: before.spaceId }),
    sectionId: before.sectionId,
    epicId: before.epicId,
    ...(current.status === TaskStatus.IN_PROGRESS ? stage : {}),
    ...(before.parentTaskId === current.parentTaskId
      ? {}
      : { parentTaskId: before.parentTaskId }),
  };
}

/** Runs one request at a time, so tasks do not race for the same positions. */
export async function runForTasks(
  tasks: readonly Task[],
  run: (task: Task) => Promise<unknown>,
): Promise<Task[]> {
  const failed: Task[] = [];
  for (const task of tasks) {
    try {
      await run(task);
    } catch {
      failed.push(task);
    }
  }
  return failed;
}

/** A failed move also leaves the selected subtasks of that task behind. */
export function bulkChangeMessage(
  change: BulkChange,
  targets: readonly Task[],
  failedRequests: readonly Task[],
): BulkMessage {
  const failedIds = new Set(failedRequests.map((task) => task.id));
  const failed = targets.filter(
    (task) =>
      failedIds.has(task.id) ||
      (change.kind === "space" && hasParentIn(task, failedIds)),
  );
  const verb = change.kind === "space" ? "move" : "change";
  return {
    changed: `${changedSubject(targets, failed.length)} ${changeLabel(change)}`,
    failure: failed.length > 0 ? `Could not ${verb} ${taskKeys(failed)}` : null,
    allFailed: failed.length === targets.length,
  };
}

export function splitQueued(
  tasks: readonly Task[],
  queuedTaskIds: Iterable<string>,
): { toAdd: Task[]; alreadyQueued: Task[] } {
  const queued = new Set(queuedTaskIds);
  return {
    toAdd: tasks.filter((task) => !queued.has(task.id)),
    alreadyQueued: tasks.filter((task) => queued.has(task.id)),
  };
}

export function queueMessage(input: {
  added: number;
  alreadyQueued: number;
}): string {
  if (input.added === 0) return "Already in the execution queue";
  const added = `Added ${countTasks(input.added)} to the execution queue`;
  return input.alreadyQueued > 0
    ? `${added}, ${input.alreadyQueued} already there`
    : added;
}

export function taskKeys(tasks: readonly Task[]): string {
  return tasks.map((task) => task.taskKey).join(", ");
}

export function isRoot(task: Task): boolean {
  return task.parentTaskId === null;
}

export function isSubtask(task: Task): boolean {
  return task.parentTaskId !== null;
}

function hasParentIn(task: Task, taskIds: ReadonlySet<string>): boolean {
  return task.parentTaskId !== null && taskIds.has(task.parentTaskId);
}

function isUnchanged(task: Task, change: BulkChange): boolean {
  if (change.kind === "status") return task.status === change.status;
  if (change.kind === "priority") return task.priority === change.priority;
  return task.spaceId === change.spaceId;
}

/** Closing a repeating task can create the next one, which Undo cannot take back. */
function changesRepeatingTask(
  tasks: readonly Task[],
  change: BulkChange,
): boolean {
  if (change.kind !== "status") return false;
  return tasks.some(
    (task) =>
      (task.recurrence !== null || task.seriesId !== null) &&
      (isClosedStatus(change.status) || isClosedStatus(task.status)),
  );
}

function changeLabel(change: BulkChange): string {
  if (change.kind === "status") return `set to ${STATUS_LABEL[change.status]}`;
  if (change.kind === "priority") {
    return `set to ${PRIORITY_LABEL[change.priority]}`;
  }
  return `moved to ${change.spaceName}`;
}

function changedSubject(targets: readonly Task[], failedCount: number) {
  const [only] = targets;
  return only && targets.length === 1
    ? only.taskKey
    : countTasks(targets.length - failedCount);
}

function countTasks(count: number): string {
  return `${count} ${count === 1 ? "task" : "tasks"}`;
}

export type BulkChange =
  | { kind: "status"; status: Task["status"] }
  | { kind: "priority"; priority: Task["priority"] }
  | { kind: "space"; spaceId: string; spaceName: string };

export type BulkTaskPatch = Pick<
  UpdateTaskBody,
  | "status"
  | "priority"
  | "spaceId"
  | "sectionId"
  | "epicId"
  | "progressStageId"
  | "parentTaskId"
>;

export interface BulkPlan {
  targets: Task[];
  requests: Task[];
  /** Values before the change, including subtasks that change with a parent. */
  snapshot: Task[];
  canUndo: boolean;
}

export interface BulkMessage {
  changed: string;
  failure: string | null;
  allFailed: boolean;
}
