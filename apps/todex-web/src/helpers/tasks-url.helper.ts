const TASKS_ROOT_PATH = "/planning";

const VALID_SCHEDULE_DATES = ["today", "tomorrow"] as const;

/** Second path segments that open a Space tab, so they never read as task keys. */
export const SPACE_TABS = ["knowledge", "goals", "counters"] as const;

export const TASKS_ROOT_VIEW_ID = "__tasks_root__";

export const tasksUrlHelper = {
  routing: {
    isValidScheduleDate(value: string): value is ScheduleDate {
      return VALID_SCHEDULE_DATES.includes(value as ScheduleDate);
    },

    buildRootUrl(): string {
      return TASKS_ROOT_PATH;
    },

    buildScheduleUrl(date: ScheduleDate, taskKey?: string): string {
      const base = `${TASKS_ROOT_PATH}/schedule/${date}`;
      return taskKey ? `${base}/${encodeURIComponent(taskKey)}` : base;
    },

    buildBoardUrl(
      spaceId: string,
      taskKey?: string,
      parentTaskKey?: string,
    ): string {
      const base = `${TASKS_ROOT_PATH}/space/${encodeURIComponent(spaceId)}`;
      if (!taskKey) return base;
      if (!parentTaskKey) return `${base}/${encodeURIComponent(taskKey)}`;
      return `${base}/${encodeURIComponent(parentTaskKey)}/${encodeURIComponent(taskKey)}`;
    },

    buildSpaceTabUrl(spaceId: string, tab: SpaceTab): string {
      return `${tasksUrlHelper.routing.buildBoardUrl(spaceId)}/${tab}`;
    },

    buildEpicUrl(spaceId: string, epicId: string): string {
      return `${TASKS_ROOT_PATH}/space/${encodeURIComponent(spaceId)}/epics/${epicId}`;
    },

    parseSpacePath(spacePath: string[]): SpacePath | null {
      const spaceIdSegment = spacePath[0];
      if (!spaceIdSegment) return null;
      const spaceId = decodePathSegment(spaceIdSegment);
      if (spacePath[1] === "epics" && spacePath[2]) {
        return { kind: "epic", spaceId, epicId: spacePath[2] };
      }
      const tab = SPACE_TABS.find((candidate) => candidate === spacePath[1]);
      if (tab && spacePath.length === 2) return { kind: "tab", spaceId, tab };
      const taskSegment = spacePath[spacePath.length - 1];
      return {
        kind: "space",
        spaceId,
        taskKey:
          spacePath.length > 1 && taskSegment
            ? decodePathSegment(taskSegment)
            : undefined,
      };
    },

    parseBoardPath(boardPath: string[]): BoardPath | null {
      const parsed = tasksUrlHelper.routing.parseSpacePath(boardPath);
      if (!parsed || parsed.kind !== "space") return null;
      return { spaceId: parsed.spaceId, taskKey: parsed.taskKey };
    },

    getSpaceIdFromPathname(pathname: string): string | null {
      const match = pathname.match(/^\/planning\/space\/([^/]+)/);
      if (!match?.[1]) return null;
      return decodePathSegment(match[1]);
    },

    getSpaceTabFromPathname(pathname: string): SpaceTab | null {
      const parsed = tasksUrlHelper.routing.parseSpacePath(
        spacePathSegments(pathname),
      );
      return parsed?.kind === "tab" ? parsed.tab : null;
    },

    getTaskKeyFromPathname(pathname: string): string | undefined {
      const spacePath = spacePathSegments(pathname);
      if (spacePath.length > 0) {
        const parsed = tasksUrlHelper.routing.parseSpacePath(spacePath);
        return parsed?.kind === "space" && spacePath[1] !== "epics"
          ? parsed.taskKey
          : undefined;
      }
      const scheduleMatch = pathname.match(
        /^\/planning\/schedule\/(?:today|tomorrow)\/([^/]+)/,
      );
      if (scheduleMatch?.[1]) return decodePathSegment(scheduleMatch[1]);
      return undefined;
    },

    isRootPathname(pathname: string): boolean {
      const normalized = pathname.replace(/\/+$/, "") || "/";
      return normalized === TASKS_ROOT_PATH;
    },

    getActiveViewFromPathname(pathname: string): string {
      if (tasksUrlHelper.routing.isRootPathname(pathname)) {
        return TASKS_ROOT_VIEW_ID;
      }
      if (/^\/planning\/schedule\/today(?:\/|$)/.test(pathname)) return "today";
      if (/^\/planning\/schedule\/tomorrow(?:\/|$)/.test(pathname)) {
        return "tomorrow";
      }
      return tasksUrlHelper.routing.getSpaceIdFromPathname(pathname) ?? "";
    },
  },
};

function spacePathSegments(pathname: string): string[] {
  const match = pathname.match(/^\/planning\/space\/(.+)/);
  return match?.[1]?.split("/").filter(Boolean) ?? [];
}

function decodePathSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export type ScheduleDate = (typeof VALID_SCHEDULE_DATES)[number];

export type SpaceTab = (typeof SPACE_TABS)[number];

export interface BoardPath {
  spaceId: string;
  taskKey?: string;
}

export type SpacePath =
  | { kind: "space"; spaceId: string; taskKey?: string }
  | { kind: "tab"; spaceId: string; tab: SpaceTab }
  | { kind: "epic"; spaceId: string; epicId: string };
