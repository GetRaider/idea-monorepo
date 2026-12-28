import { DocType } from "@repo/api/todex";
import type {
  CalendarEvent,
  Counter,
  DocSummary,
  Epic,
  Space,
  Task,
} from "@repo/api/todex";

import { tasksUrlHelper } from "@/helpers/tasks-url.helper";

/** What the palette lists, grouped by kind: matches first by title start, or the first of each kind. */
export function searchHits({
  query,
  filter,
  ...catalog
}: SearchInput): SearchHit[] {
  const needle = query.trim().toLowerCase();
  const kinds: readonly SearchHitKind[] =
    filter === "all" ? HIT_KINDS : FILTER_KINDS[filter];
  const limit = filter === "all" ? ALL_LIMIT : FILTER_LIMIT;
  return kinds.flatMap((kind) =>
    HITS_BY_KIND[kind](catalog)
      .filter(
        ({ title, keywords }) =>
          !needle ||
          [title, ...keywords].some((text) =>
            text.toLowerCase().includes(needle),
          ),
      )
      .toSorted(
        (left, right) => startRank(left, needle) - startRank(right, needle),
      )
      .slice(0, limit),
  );
}

function startRank({ title }: SearchHit, needle: string): number {
  return title.toLowerCase().startsWith(needle) ? 0 : 1;
}

function docHits({ docs, spaces }: SearchCatalog, isGoal: boolean) {
  return docs
    .filter((doc) => (doc.type === DocType.GOAL) === isGoal)
    .map((doc) => ({
      id: doc.id,
      kind: isGoal ? ("goal" as const) : ("doc" as const),
      title: doc.title || "Untitled",
      detail: spaceName(spaces, doc.spaceId),
      keywords: [doc.docKey],
      href: isGoal ? `/goals/${doc.id}` : `/knowledge/${doc.id}`,
    }));
}

function spaceName(spaces: Space[], spaceId: string | null): string {
  return spaces.find((space) => space.id === spaceId)?.name ?? "";
}

const HITS_BY_KIND: Record<
  SearchHitKind,
  (catalog: SearchCatalog) => SearchHit[]
> = {
  task: ({ tasks, spaces }) =>
    tasks.map((task) => ({
      id: task.id,
      kind: "task",
      title: task.summary,
      detail: [task.taskKey, spaceName(spaces, task.spaceId)]
        .filter(Boolean)
        .join(" · "),
      keywords: [task.taskKey],
      href: tasksUrlHelper.routing.buildBoardUrl(
        spaces.find((space) => space.id === task.spaceId) ?? {
          id: task.spaceId,
        },
        task.taskKey,
      ),
      status: task.status,
    })),
  epic: ({ epics, spaces }) =>
    epics.map((epic) => ({
      id: epic.id,
      kind: "epic",
      title: epic.name,
      detail: spaceName(spaces, epic.spaceId),
      keywords: [],
      href: tasksUrlHelper.routing.buildEpicUrl(epic.spaceId, epic.id),
    })),
  doc: (catalog) => docHits(catalog, false),
  goal: (catalog) => docHits(catalog, true),
  counter: ({ counters }) =>
    counters.map((counter) => ({
      id: counter.id,
      kind: "counter",
      title: counter.name,
      detail: "",
      keywords: [],
      href: `/counters/${counter.id}`,
    })),
  event: ({ events, spaces }) =>
    events.map((event) => ({
      id: event.id,
      kind: "event",
      title: event.title || "Untitled",
      detail: spaceName(spaces, event.spaceId),
      keywords: [],
      href: `/calendar/events/${event.id}`,
    })),
  space: ({ spaces }) =>
    spaces.map((space) => ({
      id: space.id,
      kind: "space",
      title: space.name,
      detail: "",
      keywords: [],
      href: tasksUrlHelper.routing.buildBoardUrl(space),
    })),
};

const HIT_KINDS = [
  "task",
  "epic",
  "doc",
  "goal",
  "counter",
  "event",
  "space",
] as const;

const FILTER_KINDS = {
  tasks: ["task", "epic"],
  docs: ["doc"],
  goals: ["goal"],
  counters: ["counter"],
  events: ["event"],
  spaces: ["space"],
} as const satisfies Record<string, readonly SearchHitKind[]>;

export const SEARCH_FILTERS = [
  "all",
  "tasks",
  "docs",
  "goals",
  "counters",
  "events",
  "spaces",
] as const;

const ALL_LIMIT = 4;
const FILTER_LIMIT = 30;

export type SearchFilter = (typeof SEARCH_FILTERS)[number];

export type SearchHitKind = (typeof HIT_KINDS)[number];

export interface SearchCatalog {
  spaces: Space[];
  docs: DocSummary[];
  tasks: Task[];
  epics: Epic[];
  events: CalendarEvent[];
  counters: Counter[];
}

interface SearchInput extends SearchCatalog {
  query: string;
  filter: SearchFilter;
}

export interface SearchHit {
  id: string;
  kind: SearchHitKind;
  title: string;
  /** Right side of the row. */
  detail: string;
  /** Matched too, but not shown on their own. */
  keywords: string[];
  href: string;
  /** For tasks. */
  status?: Task["status"];
}
