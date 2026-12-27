import type { ExecutionSuggestion } from "@repo/api/todex";

const PRIORITY_RANK = { critical: 0, high: 1, medium: 2, low: 3 } as const;

export function applySuggestionFilters(
  tasks: ExecutionSuggestion[],
  filters: SuggestionFilters,
  now: Date,
) {
  const today = dayKey(now);
  const weekEnd = shiftDay(today, 6 - weekdayIndex(today));
  return tasks
    .filter((task) => matches(task, filters, today, weekEnd))
    .sort(
      (left, right) =>
        compareSuggestions(left, right, filters.sort) ||
        left.summary.localeCompare(right.summary),
    );
}

/**
 * The matching tasks with their subtasks below them. A subtask follows its
 * parent and is a row of its own only when the parent is not shown.
 */
export function suggestionRows(
  tasks: ExecutionSuggestion[],
  filters: SuggestionFilters,
  now: Date,
): SuggestionRow[] {
  const matching = applySuggestionFilters(tasks, filters, now);
  const shownIds = new Set(matching.map((task) => task.id));
  return matching
    .filter((task) => !task.parent || !shownIds.has(task.parent.id))
    .map((task) => ({
      task,
      subtasks: tasks.filter((subtask) => subtask.parent?.id === task.id),
    }));
}

/** How many filters differ from what the panel opens with. */
export function changedFilterCount(filters: SuggestionFilters) {
  return (Object.keys(filters) as (keyof SuggestionFilters)[]).filter(
    (key) => filters[key] !== DEFAULT_SUGGESTION_FILTERS[key],
  ).length;
}

export function suggestionBoards(tasks: ExecutionSuggestion[]) {
  const boards = new Map<string, string>();
  for (const task of tasks) boards.set(task.spaceId, task.spaceName);
  return [...boards.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((left, right) => left.name.localeCompare(right.name));
}

export function suggestionAreas(tasks: ExecutionSuggestion[], spaceId: string) {
  const areas = new Set<string>();
  for (const task of tasks) {
    if (task.isDefaultSection) continue;
    if (spaceId !== "all" && task.spaceId !== spaceId) continue;
    areas.add(task.sectionName);
  }
  return [...areas].sort((left, right) => left.localeCompare(right));
}

export function suggestionStages(
  tasks: ExecutionSuggestion[],
  definedStages: readonly string[] = [],
) {
  const stages = new Set(definedStages);
  for (const task of tasks) {
    if (task.stageName) stages.add(task.stageName);
  }
  return [...stages].sort((left, right) => left.localeCompare(right));
}

function matches(
  task: ExecutionSuggestion,
  filters: SuggestionFilters,
  today: string,
  weekEnd: string,
) {
  if (filters.priority !== "all" && task.priority !== filters.priority)
    return false;
  if (filters.spaceId !== "all" && task.spaceId !== filters.spaceId)
    return false;
  if (filters.sectionName !== "all" && task.sectionName !== filters.sectionName)
    return false;
  if (filters.estimation === "short" && task.estimation > 30) return false;
  if (
    filters.estimation === "medium" &&
    (task.estimation <= 30 || task.estimation > 120)
  ) {
    return false;
  }
  if (filters.estimation === "long" && task.estimation <= 120) return false;
  const days = plannedTimes(task).map((time) => dayKey(new Date(time)));
  if (filters.schedule === "unscheduled" && days.length > 0) return false;
  if (filters.schedule === "today" && !days.includes(today)) return false;
  if (
    filters.schedule === "week" &&
    !days.some((day) => day >= today && day <= weekEnd)
  ) {
    return false;
  }
  if (filters.schedule === "later" && !days.some((day) => day > weekEnd))
    return false;
  const dueDay = task.dueDate ? dayKey(new Date(task.dueDate)) : null;
  if (filters.due === "none" && dueDay) return false;
  if (filters.due === "overdue" && (!dueDay || dueDay >= today)) return false;
  if (filters.due === "today" && dueDay !== today) return false;
  if (filters.due === "week" && (!dueDay || dueDay < today || dueDay > weekEnd))
    return false;
  if (filters.stage === "none" && task.stageName) return false;
  if (
    filters.stage !== "all" &&
    filters.stage !== "none" &&
    task.stageName !== filters.stage
  ) {
    return false;
  }
  return true;
}

function compareSuggestions(
  left: ExecutionSuggestion,
  right: ExecutionSuggestion,
  sort: SuggestionSort,
) {
  if (sort === "priority")
    return PRIORITY_RANK[left.priority] - PRIORITY_RANK[right.priority];
  if (sort === "board") {
    return (
      left.spaceName.localeCompare(right.spaceName) ||
      left.sectionName.localeCompare(right.sectionName)
    );
  }
  if (sort === "estimation") return left.estimation - right.estimation;
  if (sort === "schedule")
    return compareTime(plannedTimes(left)[0], plannedTimes(right)[0]);
  if (sort === "due") return compareTime(left.dueDate, right.dueDate);
  return (left.stageName ?? "\uffff").localeCompare(
    right.stageName ?? "\uffff",
  );
}

/** When the task is planned for, earliest first. */
function plannedTimes(task: ExecutionSuggestion) {
  return task.scheduleSlots
    .filter((slot) => slot.retiredAt == null)
    .map((slot) => slot.startAt);
}

function compareTime(
  left: string | null | undefined,
  right: string | null | undefined,
) {
  if (left == null && right == null) return 0;
  if (left == null) return 1;
  if (right == null) return -1;
  return Date.parse(left) - Date.parse(right);
}

function dayKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function shiftDay(day: string, delta: number) {
  const [year, month, date] = day.split("-").map(Number);
  const utc = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, date ?? 1));
  utc.setUTCDate(utc.getUTCDate() + delta);
  return utc.toISOString().slice(0, 10);
}

function weekdayIndex(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  const utc = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, date ?? 1));
  return (utc.getUTCDay() + 6) % 7;
}

export const EMPTY_SUGGESTION_FILTERS: SuggestionFilters = {
  priority: "all",
  spaceId: "all",
  sectionName: "all",
  estimation: "all",
  schedule: "all",
  due: "all",
  stage: "all",
  sort: "priority",
};

/** What the panel opens with and what Reset returns to. */
export const DEFAULT_SUGGESTION_FILTERS: SuggestionFilters = {
  ...EMPTY_SUGGESTION_FILTERS,
  schedule: "today",
};

export interface SuggestionRow {
  task: ExecutionSuggestion;
  subtasks: ExecutionSuggestion[];
}

export interface SuggestionFilters {
  priority: "all" | ExecutionSuggestion["priority"];
  spaceId: string;
  sectionName: string;
  estimation: "all" | "short" | "medium" | "long";
  schedule: "all" | "today" | "week" | "later" | "unscheduled";
  due: "all" | "overdue" | "today" | "week" | "none";
  stage: string;
  sort: SuggestionSort;
}

type SuggestionSort =
  "priority" | "board" | "estimation" | "schedule" | "due" | "stage";
