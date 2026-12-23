import {
  RelationEntityType,
  RelationKind,
  TaskPriority,
  TaskStatus,
} from "@repo/api/todex";
import type {
  Epic,
  RelationNeighbor,
  ScheduleSlotInput,
  Task,
} from "@repo/api/todex";

export const STATUS_ORDER = [
  TaskStatus.TODO,
  TaskStatus.IN_PROGRESS,
  TaskStatus.DONE,
  TaskStatus.CANCELLED,
] as const;

export const STATUS_LABEL: Record<Task["status"], string> = {
  [TaskStatus.TODO]: "To Do",
  [TaskStatus.IN_PROGRESS]: "In Progress",
  [TaskStatus.DONE]: "Done",
  [TaskStatus.CANCELLED]: "Cancelled",
};

export const PRIORITY_LABEL: Record<Task["priority"], string> = {
  [TaskPriority.LOW]: "Low",
  [TaskPriority.MEDIUM]: "Medium",
  [TaskPriority.HIGH]: "High",
  [TaskPriority.CRITICAL]: "Critical",
};

export const PRIORITY_ORDER: ReadonlyArray<Task["priority"]> = [
  TaskPriority.CRITICAL,
  TaskPriority.HIGH,
  TaskPriority.MEDIUM,
  TaskPriority.LOW,
];

export function isClosedStatus(status: Task["status"]): boolean {
  return status === TaskStatus.DONE || status === TaskStatus.CANCELLED;
}

export function statusAfterDoneToggle(status: Task["status"]): Task["status"] {
  return isClosedStatus(status) ? TaskStatus.TODO : TaskStatus.DONE;
}

export function acceptanceCriteriaAreMet(
  criteria: Task["acceptanceCriteria"],
): boolean {
  return criteria.length > 0 && criteria.every((criterion) => criterion.done);
}

export function taskProgressPercent(input: {
  status: Task["status"];
  acceptanceCriteria: Array<{ done: boolean }>;
  subtasks: Array<{ status: Task["status"] }>;
}): number {
  const remaining = input.subtasks.filter(
    (subtask) => subtask.status !== TaskStatus.CANCELLED,
  );
  const hasSubtasks = remaining.length > 0;
  const hasCriteria = input.acceptanceCriteria.length > 0;
  const subtaskRatio = hasSubtasks
    ? remaining.filter((subtask) => subtask.status === TaskStatus.DONE).length /
      remaining.length
    : 0;
  const criteriaRatio = hasCriteria
    ? input.acceptanceCriteria.filter((criterion) => criterion.done).length /
      input.acceptanceCriteria.length
    : 0;
  if (hasSubtasks && hasCriteria) return (subtaskRatio + criteriaRatio) / 2;
  if (hasSubtasks) return subtaskRatio;
  if (hasCriteria) return criteriaRatio;
  if (input.status === TaskStatus.DONE) return 1;
  return 0;
}

export function directSubtaskCounts(
  subtasks: Array<{ status: Task["status"] }>,
): { done: number; remaining: number; cancelled: number } {
  const cancelled = subtasks.filter(
    (subtask) => subtask.status === TaskStatus.CANCELLED,
  ).length;
  const remaining = subtasks.length - cancelled;
  const done = subtasks.filter(
    (subtask) => subtask.status === TaskStatus.DONE,
  ).length;
  return { done, remaining, cancelled };
}

export function activeScheduleSlots<
  T extends { retiredAt: string | null },
>(task: { status: Task["status"]; scheduleSlots: T[] }): T[] {
  if (task.status === TaskStatus.DONE || task.status === TaskStatus.CANCELLED) {
    return [];
  }
  return task.scheduleSlots.filter((slot) => slot.retiredAt == null);
}

export function earliestActiveSlotStart(task: Task): string | null {
  const slots = activeScheduleSlots(task);
  if (slots.length === 0) return null;
  return (
    [...slots].sort((left, right) =>
      left.startAt.localeCompare(right.startAt),
    )[0]?.startAt ?? null
  );
}

export function taskChecklistProgress(input: {
  acceptanceCriteria: Task["acceptanceCriteria"];
  subtasks: Array<{ status: Task["status"] }>;
}): { done: number; total: number } {
  const criteriaDone = input.acceptanceCriteria.filter(
    (criterion) => criterion.done,
  ).length;
  const subtasksDone = input.subtasks.filter(
    (subtask) => subtask.status === TaskStatus.DONE,
  ).length;
  return {
    done: criteriaDone + subtasksDone,
    total: input.acceptanceCriteria.length + input.subtasks.length,
  };
}

export function nestTasks(tasks: Task[]): NestedTask[] {
  const byId = new Map<string, NestedTask>(
    tasks.map((task) => [task.id, { ...task, children: [] }]),
  );
  const roots: NestedTask[] = [];
  for (const task of byId.values()) {
    if (task.parentTaskId && byId.has(task.parentTaskId)) {
      byId.get(task.parentTaskId)!.children.push(task);
    } else {
      roots.push(task);
    }
  }
  for (const task of byId.values()) {
    task.children.sort(compareTaskOrder);
  }
  return roots;
}

export function scheduleBoards<TBoard extends { id: string }>(
  boards: TBoard[],
  roots: NestedTask[],
): ScheduleBoardSection<TBoard>[] {
  const rootsByBoardId = new Map<string, NestedTask[]>();
  for (const root of roots) {
    const boardRoots = rootsByBoardId.get(root.spaceId) ?? [];
    boardRoots.push(root);
    rootsByBoardId.set(root.spaceId, boardRoots);
  }
  return boards.flatMap((board) => {
    const boardRoots = rootsByBoardId.get(board.id);
    if (!boardRoots?.length) return [];
    return [{ board, groups: groupRootsByStatus(boardRoots) }];
  });
}

export function filterStatusGroups(
  groups: Record<Task["status"], NestedTask[]>,
  sectionId: string | null,
): Record<Task["status"], NestedTask[]> {
  if (!sectionId) return groups;
  const filtered = {} as Record<Task["status"], NestedTask[]>;
  for (const status of STATUS_ORDER) {
    filtered[status] = (groups[status] ?? []).filter(
      (task) => task.sectionId === sectionId,
    );
  }
  return filtered;
}

export function groupRootsByStatus(
  roots: NestedTask[],
): Record<Task["status"], NestedTask[]> {
  const groups: Record<Task["status"], NestedTask[]> = {
    [TaskStatus.TODO]: [],
    [TaskStatus.IN_PROGRESS]: [],
    [TaskStatus.DONE]: [],
    [TaskStatus.CANCELLED]: [],
  };
  for (const root of roots) {
    groups[root.status].push(root);
  }
  for (const status of STATUS_ORDER) {
    groups[status].sort(compareTaskOrder);
  }
  return groups;
}

export function columnsWithEpics(
  roots: NestedTask[],
  epics: Epic[],
  showEpics: boolean,
  showTasks: boolean,
  sort: ListSortState = DEFAULT_LIST_SORT,
): Record<Task["status"], StatusColumn> {
  const columns = emptyStatusColumns();
  if (!showEpics && !showTasks) return columns;
  const epicIds = new Set(epics.map((epic) => epic.id));
  if (showEpics) {
    for (const epic of epics) {
      columns[epic.status].epics.push({
        epic,
        tasks: showTasks
          ? sortNestedTasks(
              roots
                .filter((task) => task.epicId === epic.id)
                .sort(compareTaskOrder),
              sort,
            )
          : [],
      });
    }
  }
  if (showTasks) {
    for (const root of roots) {
      const nestedUnderEpic =
        showEpics && root.epicId != null && epicIds.has(root.epicId);
      if (!nestedUnderEpic) columns[root.status].tasks.push(root);
    }
  }
  return columns;
}

function emptyStatusColumns(): Record<Task["status"], StatusColumn> {
  return {
    [TaskStatus.TODO]: { epics: [], tasks: [] },
    [TaskStatus.IN_PROGRESS]: { epics: [], tasks: [] },
    [TaskStatus.DONE]: { epics: [], tasks: [] },
    [TaskStatus.CANCELLED]: { epics: [], tasks: [] },
  };
}

export function compareTaskOrder(left: Task, right: Task): number {
  const positionDelta = left.position - right.position;
  if (positionDelta !== 0) return positionDelta;
  const createdDelta = left.createdAt.localeCompare(right.createdAt);
  if (createdDelta !== 0) return createdDelta;
  return left.id.localeCompare(right.id);
}

export function sameBoardDropIndex(
  nodes: BoardDropNode[],
  taskId: string,
  spaceId: string,
  dropIndex: number,
): number {
  let index = 0;
  const limit = Math.max(0, Math.min(dropIndex, nodes.length));
  for (let cursor = 0; cursor < limit; cursor += 1) {
    const node = nodes[cursor];
    if (!node || node.id === taskId) continue;
    if (node.spaceId === spaceId) index += 1;
  }
  return index;
}

export function resolveCombinedOpenDrop(
  todoNodes: BoardDropNode[],
  inProgressNodes: BoardDropNode[],
  taskId: string,
  spaceId: string,
  dropIndex: number,
): { status: Task["status"]; index: number } {
  const todoCount = todoNodes.length;
  if (inProgressNodes.length > 0 && dropIndex === todoCount) {
    return {
      status: TaskStatus.IN_PROGRESS,
      index: sameBoardDropIndex(inProgressNodes, taskId, spaceId, 0),
    };
  }
  if (dropIndex <= todoCount) {
    return {
      status: TaskStatus.TODO,
      index: sameBoardDropIndex(todoNodes, taskId, spaceId, dropIndex),
    };
  }
  return {
    status: TaskStatus.IN_PROGRESS,
    index: sameBoardDropIndex(
      inProgressNodes,
      taskId,
      spaceId,
      dropIndex - todoCount,
    ),
  };
}

export function projectCompletedTask(tasks: Task[], taskId: string): Task[] {
  const task = tasks.find((item) => item.id === taskId);
  if (!task || task.status === TaskStatus.DONE) return tasks;
  return placeCompletedTask(tasks, task, { ...task, status: TaskStatus.DONE });
}

function placeCompletedTask(
  tasks: Task[],
  task: Task,
  completed: Task,
): Task[] {
  if (task.parentTaskId) {
    return tasks.map((item) => (item.id === task.id ? completed : item));
  }
  const staged = tasks.map((item) =>
    item.id === task.id ? { ...completed, status: task.status } : item,
  );
  const index = staged.filter(
    (item) =>
      item.parentTaskId == null &&
      item.spaceId === task.spaceId &&
      item.status === TaskStatus.DONE &&
      item.id !== task.id,
  ).length;
  return applyRootMove(staged, task.id, TaskStatus.DONE, index);
}

export function applyRootMove(
  tasks: Task[],
  taskId: string,
  status: Task["status"],
  index: number,
): Task[] {
  const task = tasks.find((item) => item.id === taskId);
  if (!task || task.parentTaskId) return tasks;

  const columnIds = (columnStatus: Task["status"]) =>
    tasks
      .filter(
        (item) =>
          item.parentTaskId == null &&
          item.spaceId === task.spaceId &&
          item.status === columnStatus,
      )
      .sort(compareTaskOrder)
      .map((item) => item.id);

  const destinationIds = columnIds(status).filter((id) => id !== taskId);
  const clamped = Math.max(0, Math.min(index, destinationIds.length));
  destinationIds.splice(clamped, 0, taskId);
  const positionById = new Map(
    destinationIds.map((id, position) => [id, position]),
  );
  if (task.status !== status) {
    columnIds(task.status)
      .filter((id) => id !== taskId)
      .forEach((id, position) => positionById.set(id, position));
  }

  return tasks.map((item) => {
    const position = positionById.get(item.id);
    if (item.id === taskId) {
      return { ...item, status, position: position ?? 0 };
    }
    if (position == null) return item;
    return { ...item, position };
  });
}

export function startOfLocalDay(offsetDays = 0): Date {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offsetDays);
  return date;
}

export function localDayScheduleQuery(offsetDays = 0): {
  scheduleFrom: string;
  scheduleTo: string;
} {
  return {
    scheduleFrom: startOfLocalDay(offsetDays).toISOString(),
    scheduleTo: startOfLocalDay(offsetDays + 1).toISOString(),
  };
}

export const DEFAULT_SCHEDULE_TIME = "09:00";

export function dateInputToScheduleIso(
  yearMonthDay: string,
  time = DEFAULT_SCHEDULE_TIME,
): string | null {
  return combineLocalDateAndTime(yearMonthDay, time);
}

export function compareTasksForNavigation(left: Task, right: Task): number {
  const createdDelta = left.createdAt.localeCompare(right.createdAt);
  if (createdDelta !== 0) return createdDelta;
  return left.taskKey.localeCompare(right.taskKey);
}

/** "1/3", or nothing without criteria. */
/** How a relation reads from the open task; null when it is not a dependency. */
export function relationLabel(
  relation: Pick<RelationNeighbor, "kind" | "direction" | "entityType">,
): DependencyLabel | null {
  if (relation.entityType !== RelationEntityType.TASK) return null;
  if (relation.kind === RelationKind.RELATED_TO) return "Relates to";
  if (relation.kind !== RelationKind.DEPENDS_ON) return null;
  return relation.direction === "outgoing" ? "Is blocked by" : "Blocks";
}

export function criteriaCount(criteria: Task["acceptanceCriteria"]) {
  if (criteria.length === 0) return undefined;
  return `${criteria.filter((item) => item.done).length}/${criteria.length}`;
}

/** Root tasks of the Space that can move under `parent`. */
export function linkableSubtasks(tasks: Task[], parent: Task): Task[] {
  const parentIds = new Set(tasks.map((task) => task.parentTaskId));
  return tasks.filter(
    (task) =>
      task.id !== parent.id &&
      task.spaceId === parent.spaceId &&
      task.parentTaskId == null &&
      !parentIds.has(task.id) &&
      task.recurrence == null &&
      task.status !== TaskStatus.CANCELLED,
  );
}

/** One slot as long as the estimate. */
export function scheduleSlotsFrom(
  startAt: string,
  estimation: number,
): ScheduleSlotInput[] {
  return [
    {
      startAt,
      endAt: new Date(Date.parse(startAt) + estimation * 60_000).toISOString(),
    },
  ];
}

export function combineLocalDateAndTime(
  yearMonthDay: string,
  time: string,
): string | null {
  if (!yearMonthDay) return null;
  const [yearText, monthText, dayText] = yearMonthDay.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (!year || !month || !day) return null;
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  const hour = match ? Number(match[1]) : 0;
  const minute = match ? Number(match[2]) : 0;
  if (hour > 23 || minute > 59) return null;
  return new Date(year, month - 1, day, hour, minute, 0, 0).toISOString();
}

const NEW_SLOT_DURATION_MS = 60 * 60_000;

export function nextScheduleSlots(
  slots: Task["scheduleSlots"],
  startAt: string | null,
  endAt?: string,
): ScheduleSlotInput[] {
  const retired = slots.filter((slot) => slot.retiredAt != null);
  const active = slots
    .filter((slot) => slot.retiredAt == null)
    .toSorted((left, right) => left.startAt.localeCompare(right.startAt));
  const [first, ...rest] = active;
  if (!startAt) return [...rest, ...retired].map(scheduleSlotInput);
  const parsedDuration = first
    ? Date.parse(first.endAt) - Date.parse(first.startAt)
    : NEW_SLOT_DURATION_MS;
  const duration =
    Number.isFinite(parsedDuration) && parsedDuration > 0
      ? parsedDuration
      : NEW_SLOT_DURATION_MS;
  const explicitEnd = endAt ? Date.parse(endAt) : Number.NaN;
  const resolvedEnd =
    Number.isFinite(explicitEnd) && explicitEnd > Date.parse(startAt)
      ? new Date(explicitEnd).toISOString()
      : new Date(Date.parse(startAt) + duration).toISOString();
  const updated = first
    ? { id: first.id, startAt, endAt: resolvedEnd, retiredAt: null }
    : { startAt, endAt: resolvedEnd };
  return [
    updated,
    ...rest.map(scheduleSlotInput),
    ...retired.map(scheduleSlotInput),
  ];
}

function scheduleSlotInput(
  slot: Task["scheduleSlots"][number],
): ScheduleSlotInput {
  return {
    id: slot.id,
    startAt: slot.startAt,
    endAt: slot.endAt,
    retiredAt: slot.retiredAt,
  };
}

export function isoToLocalTimeInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  if (
    date.getHours() === 0 &&
    date.getMinutes() === 0 &&
    date.getSeconds() === 0
  ) {
    return "";
  }
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function isMidnightSchedule(iso: string | null): boolean {
  return iso != null && isoToLocalTimeInput(iso) === "";
}

export function dateInputToLocalDayStartIso(
  yearMonthDay: string,
): string | null {
  if (!yearMonthDay) return null;
  const [yearText, monthText, dayText] = yearMonthDay.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (!year || !month || !day) return null;
  const date = new Date(year, month - 1, day);
  date.setHours(0, 0, 0, 0);
  return date.toISOString();
}

export function formatTaskDay(iso: string | null): string | null {
  const value = isoToDateInput(iso);
  if (!value) return null;
  const [yearText, monthText, dayText] = value.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (!year || !month || !day) return null;
  const monthLabel = TASK_DAY_MONTHS[month - 1];
  if (!monthLabel) return null;
  return `${monthLabel} ${day}`;
}

export function isoToDateInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const year = String(date.getFullYear());
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export const DEFAULT_LIST_SORT: ListSortState = {
  enabled: false,
  field: "title",
  direction: "asc",
};

export function compareTasksForListSort(
  left: Task,
  right: Task,
  field: ListSortField,
  direction: ListSortDirection = "asc",
): number {
  const sign = direction === "asc" ? 1 : -1;
  if (field === "title") {
    return (
      sign *
      left.summary.localeCompare(right.summary, undefined, {
        sensitivity: "base",
      })
    );
  }
  const leftValue = listSortValue(left, field);
  const rightValue = listSortValue(right, field);
  if (leftValue == null && rightValue == null) return 0;
  if (leftValue == null) return 1;
  if (rightValue == null) return -1;
  return sign * (leftValue - rightValue);
}

/** Null sorts last in both directions. */
function listSortValue(
  task: Task,
  field: Exclude<ListSortField, "title">,
): number | null {
  if (field === "estimate") return task.estimation;
  if (field === "priority") return PRIORITY_ORDER.indexOf(task.priority);
  const date = field === "due" ? task.dueDate : earliestActiveSlotStart(task);
  return date ? Date.parse(date) : null;
}

export function sortNestedTasks(
  nodes: NestedTask[],
  sort: ListSortState,
): NestedTask[] {
  if (!sort.enabled) return nodes;
  return [...nodes].sort((left, right) =>
    compareTasksForListSort(left, right, sort.field, sort.direction),
  );
}

export function isInboxTask(task: Task): boolean {
  return (
    task.parentTaskId == null &&
    task.status === TaskStatus.TODO &&
    earliestActiveSlotStart(task) == null &&
    task.dueDate == null
  );
}

export function openInboxTasks(
  groups: Record<Task["status"], NestedTask[]>,
): NestedTask[] {
  return STATUS_ORDER.filter((status) => !isClosedStatus(status)).flatMap(
    (status) => groups[status],
  );
}

export function openSpaceTaskCount(tasks: Task[], spaceId: string): number {
  return tasks.filter(
    (task) =>
      task.spaceId === spaceId &&
      task.parentTaskId == null &&
      !isClosedStatus(task.status),
  ).length;
}

export function openTaskCountBySection(tasks: Task[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const task of tasks) {
    if (task.parentTaskId != null || isClosedStatus(task.status)) continue;
    counts.set(task.sectionId, (counts.get(task.sectionId) ?? 0) + 1);
  }
  return counts;
}

/** Estimates of a Space's open tasks scheduled today. */
export function plannedMinutesToday(
  tasks: Task[],
  spaceId: string,
  now: Date,
): number {
  return tasks
    .filter(
      (task) => task.spaceId === spaceId && scheduleChip(task, now) === "Today",
    )
    .reduce((total, task) => total + task.estimation, 0);
}

export function normalizeDescriptionHtml(html: string): string {
  if (!html.trim()) return "";
  const text = html
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/\u200b/g, "")
    .trim();
  return text.length === 0 ? "" : html;
}

export function isUnscheduledTask(task: Task): boolean {
  return !isClosedStatus(task.status) && activeScheduleSlots(task).length === 0;
}

export function isOverdueTask(task: Task, now: Date): boolean {
  if (isClosedStatus(task.status) || task.dueDate == null) return false;
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  return Date.parse(task.dueDate) < startOfToday.getTime();
}

export function dueChip(
  task: Pick<Task, "status" | "dueDate">,
  now: Date,
): DueChip | null {
  if (isClosedStatus(task.status) || task.dueDate == null) return null;
  const days = localDaysBetween(now, new Date(task.dueDate));
  if (Number.isNaN(days) || days > DUE_CHIP_MAX_DAYS) return null;
  const urgent = days <= 1;
  if (days < 0) return { label: `Overdue ${-days}d`, urgent };
  if (days === 0) return { label: "Due today", urgent };
  if (days === 1) return { label: "Due tomorrow", urgent };
  return { label: `Due in ${days} days`, urgent };
}

export function scheduleChip(
  task: Pick<Task, "status" | "scheduleSlots">,
  now: Date,
): "Today" | "Tomorrow" | null {
  const days = activeScheduleSlots(task).map((slot) =>
    localDaysBetween(now, new Date(slot.startAt)),
  );
  if (days.includes(0)) return "Today";
  if (days.includes(1)) return "Tomorrow";
  return null;
}

export function localDaysBetween(from: Date, to: Date): number {
  const start = new Date(from);
  const end = new Date(to);
  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  return Math.round((end.getTime() - start.getTime()) / DAY_MS);
}

export function tasksByCreatedAtDescending(
  tasks: Task[],
  limit: number,
): Task[] {
  return [...tasks]
    .sort((left, right) => {
      const createdDelta = right.createdAt.localeCompare(left.createdAt);
      if (createdDelta !== 0) return createdDelta;
      return right.taskKey.localeCompare(left.taskKey);
    })
    .slice(0, limit);
}

export function tasksByCompletedDescending(
  tasks: Task[],
  limit: number,
): Task[] {
  return [...tasks]
    .filter((task) => task.status === TaskStatus.DONE)
    .sort((left, right) => {
      const updatedDelta = right.updatedAt.localeCompare(left.updatedAt);
      if (updatedDelta !== 0) return updatedDelta;
      return right.taskKey.localeCompare(left.taskKey);
    })
    .slice(0, limit);
}

export function sortGroupsByListSort(
  groups: Record<Task["status"], NestedTask[]>,
  sort: ListSortState,
): Record<Task["status"], NestedTask[]> {
  return {
    [TaskStatus.TODO]: sortNestedTasks(groups[TaskStatus.TODO], sort),
    [TaskStatus.IN_PROGRESS]: sortNestedTasks(
      groups[TaskStatus.IN_PROGRESS],
      sort,
    ),
    [TaskStatus.DONE]: sortNestedTasks(groups[TaskStatus.DONE], sort),
    [TaskStatus.CANCELLED]: sortNestedTasks(groups[TaskStatus.CANCELLED], sort),
  };
}

const DAY_MS = 24 * 60 * 60_000;
const DUE_CHIP_MAX_DAYS = 3;

const TASK_DAY_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/**
 * The freshest copy of a task across cached lists. Inactive lists keep old
 * data after an invalidate, so the first match can carry a stale version.
 */
export function newestCachedTask<T extends { id: string; version: number }>(
  lists: (T[] | undefined)[],
  taskId: string,
): T | undefined {
  let newest: T | undefined;
  for (const list of lists) {
    const found = list?.find((task) => task.id === taskId);
    if (found && (!newest || found.version > newest.version)) newest = found;
  }
  return newest;
}

export interface DueChip {
  label: string;
  urgent: boolean;
}

export interface BoardDropNode {
  id: string;
  spaceId: string;
}

export interface NestedTask extends Task {
  children: NestedTask[];
}

export interface EpicColumn {
  epic: Epic;
  tasks: NestedTask[];
}

export interface StatusColumn {
  epics: EpicColumn[];
  tasks: NestedTask[];
}

export interface ScheduleBoardSection<TBoard extends { id: string }> {
  board: TBoard;
  groups: Record<Task["status"], NestedTask[]>;
}

export type ListSortField =
  "title" | "schedule" | "priority" | "due" | "estimate";
export type ListSortDirection = "asc" | "desc";
export interface ListSortState {
  enabled: boolean;
  field: ListSortField;
  direction: ListSortDirection;
}

export const INBOX_BOARD_NAME = "Inbox";

export interface TaskCreateDraft {
  status?: Task["status"];
  priority?: Task["priority"];
  estimation: number;
  spaceId?: string;
  sectionId?: string;
  progressStageId?: string | null;
  scheduleDate?: string | null;
  dueDate?: string | null;
  epicId?: string | null;
}

export type DependencyLabel = "Is blocked by" | "Blocks" | "Relates to";
