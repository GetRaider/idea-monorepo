import type { Space } from "@repo/api/todex";

import { tasksUrlHelper, type SpaceTab } from "../../helpers/tasks-url.helper";

export function defaultCrumbs(pathname: string, spaces: Space[]): Crumb[] {
  const spaceId =
    tasksUrlHelper.routing.getSpaceIdFromPathname(pathname) ??
    pathname.match(/^\/knowledge\/space\/([^/]+)/)?.[1] ??
    null;
  if (spaceId) {
    const tab = tasksUrlHelper.routing.getSpaceTabFromPathname(pathname);
    const section = tab
      ? SPACE_TAB_LABELS[tab]
      : pathname.startsWith("/knowledge")
        ? "Knowledge"
        : PLANNING_LABEL;
    const space = spaces.find((candidate) => candidate.id === spaceId);
    if (!space) return [{ label: section }];
    return [spaceCrumb(space), { label: section }];
  }
  const route = ROUTE_LABELS.find(([prefix]) => isUnder(pathname, prefix));
  return route ? [{ label: route[1] }] : [];
}

/** A Space board is named after the Space, its other tabs "Space · Tab"; everything else after its last crumb. */
export function tabLabel(crumbs: Crumb[]): string {
  const [first, last] = [crumbs[0], crumbs.at(-1)];
  if (crumbs.length === 2 && first?.spaceColor && last) {
    return last.label === PLANNING_LABEL
      ? first.label
      : `${first.label} · ${last.label}`;
  }
  return last?.label ?? "Todex";
}

export function spaceCrumb(space: Space): Crumb {
  return {
    label: space.name,
    href: tasksUrlHelper.routing.buildBoardUrl(space.id),
    spaceColor: space.color,
  };
}

/** One key per page: a Space board and its open task share a key, as do Calendar and its open event. */
export function routeKey(pathname: string) {
  if (isUnder(pathname, "/calendar/events")) return "/calendar";
  const spaceId = tasksUrlHelper.routing.getSpaceIdFromPathname(pathname);
  if (!spaceId) return pathname;
  const tab = tasksUrlHelper.routing.getSpaceTabFromPathname(pathname);
  return tab
    ? tasksUrlHelper.routing.buildSpaceTabUrl(spaceId, tab)
    : tasksUrlHelper.routing.buildBoardUrl(spaceId);
}

/** Page kinds for the first-visit skeleton: Calendar, Goals, Planning… */
export function pageKind(pathname: string) {
  return (
    ROUTE_LABELS.find(([prefix]) => isUnder(pathname, prefix))?.[1] ?? pathname
  );
}

export function isUnder(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

const PLANNING_LABEL = "Planning";

export const SPACE_TAB_LABELS: Record<SpaceTab, string> = {
  knowledge: "Knowledge",
  goals: "Goals",
  counters: "Counters",
};

const ROUTE_LABELS: [prefix: string, label: string][] = [
  ["/overview", "Overview"],
  ["/execution", "Execution"],
  ["/knowledge", "Knowledge"],
  ["/calendar", "Calendar"],
  ["/planning/goals", "Goals"],
  ["/planning/counters", "Counters"],
  ["/planning", PLANNING_LABEL],
  ["/settings", "Settings"],
];

export interface Crumb {
  label: string;
  href?: string;
  spaceColor?: string;
}
