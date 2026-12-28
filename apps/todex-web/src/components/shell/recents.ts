import type { Task } from "@repo/api/todex";

const RECENTS_STORAGE_KEY = "todex:recent:v1";
const MAX_RECENTS = 5;

export function readRecents(): RecentItem[] {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(RECENTS_STORAGE_KEY) ?? "[]",
    );
    return Array.isArray(parsed) ? (parsed as RecentItem[]) : [];
  } catch {
    return [];
  }
}

export function recordRecent(item: RecentItem) {
  const next = [
    item,
    ...readRecents().filter(
      (recent) => recent.kind !== item.kind || recent.id !== item.id,
    ),
  ].slice(0, MAX_RECENTS);
  try {
    localStorage.setItem(RECENTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* private mode / quota */
  }
}

export interface RecentItem {
  kind: "task" | "doc" | "goal";
  id: string;
  label: string;
  href: string;
  /** Only for a task; items stored before it was kept lack it. */
  task?: Pick<Task, "taskKey" | "status">;
}
