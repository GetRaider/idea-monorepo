import type { Space } from "@repo/api/todex";

const INBOX_PATH = "/inbox";
const PLANNING_SECTION = "planning";

/** Sections of a Space next to its Planning. */
export const SPACE_TABS = ["knowledge", "goals", "counters"] as const;

export const tasksUrlHelper = {
  routing: {
    /** Planning of a Space, or Inbox, with an optional open task. */
    buildBoardUrl(
      space: SpaceReference,
      taskKey?: string,
      parentTaskKey?: string,
    ): string {
      const base = space.isInbox
        ? INBOX_PATH
        : spaceSectionUrl(space.id, PLANNING_SECTION);
      const taskPath = taskKey ? [parentTaskKey, taskKey] : [];
      return [
        base,
        ...taskPath.flatMap((key) => (key ? [encodeURIComponent(key)] : [])),
      ].join("/");
    },

    buildSpaceTabUrl(spaceId: string, tab: SpaceTab): string {
      return spaceSectionUrl(spaceId, tab);
    },

    buildEpicUrl(spaceId: string, epicId: string): string {
      return `${spaceSectionUrl(spaceId, PLANNING_SECTION)}/epics/${encodeURIComponent(epicId)}`;
    },

    parsePathname(pathname: string): SpacePath | null {
      const [root, ...segments] = pathname
        .split("/")
        .filter(Boolean)
        .map(decodePathSegment);
      if (root === "inbox") return parsePlanningPath(null, segments);
      if (root !== "space") return null;
      const [spaceId, section, ...rest] = segments;
      if (!spaceId) return null;
      if (section === PLANNING_SECTION) return parsePlanningPath(spaceId, rest);
      const tab = SPACE_TABS.find((candidate) => candidate === section);
      return tab && rest.length === 0 ? { kind: "tab", spaceId, tab } : null;
    },

    /** Null outside a Space, and for Inbox until the Spaces are loaded. */
    getSpaceIdFromPathname(
      pathname: string,
      spaces: SpaceReference[],
    ): string | null {
      const path = tasksUrlHelper.routing.parsePathname(pathname);
      if (!path) return null;
      return path.spaceId ?? spaces.find((space) => space.isInbox)?.id ?? null;
    },

    getSpaceTabFromPathname(pathname: string): SpaceTab | null {
      const path = tasksUrlHelper.routing.parsePathname(pathname);
      return path?.kind === "tab" ? path.tab : null;
    },

    getTaskKeyFromPathname(pathname: string): string | undefined {
      const path = tasksUrlHelper.routing.parsePathname(pathname);
      return path?.kind === "board" ? path.taskKey : undefined;
    },
  },
};

function spaceSectionUrl(spaceId: string, section: string): string {
  return `/space/${encodeURIComponent(spaceId)}/${section}`;
}

function parsePlanningPath(
  spaceId: string | null,
  segments: string[],
): SpacePath | null {
  if (segments.length > 2) return null;
  if (segments[0] === "epics") {
    return spaceId && segments[1]
      ? { kind: "epic", spaceId, epicId: segments[1] }
      : null;
  }
  return { kind: "board", spaceId, taskKey: segments.at(-1) };
}

function decodePathSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export type SpaceTab = (typeof SPACE_TABS)[number];

export type SpaceReference = Pick<Space, "id"> &
  Partial<Pick<Space, "isInbox">>;

/** `spaceId` is null for Inbox, whose address has no id. */
export type SpacePath =
  | { kind: "board"; spaceId: string | null; taskKey?: string }
  | { kind: "tab"; spaceId: string; tab: SpaceTab }
  | { kind: "epic"; spaceId: string; epicId: string };
