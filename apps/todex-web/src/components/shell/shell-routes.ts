import type { Space } from "@repo/api/todex";

import { tasksUrlHelper } from "../../helpers/tasks-url.helper";

export function defaultCrumbs(pathname: string, spaces: Space[]): Crumb[] {
  const spaceId =
    tasksUrlHelper.routing.getSpaceIdFromPathname(pathname) ??
    pathname.match(/^\/knowledge\/space\/([^/]+)/)?.[1] ??
    null;
  if (spaceId) {
    const section = pathname.startsWith("/knowledge")
      ? "Knowledge"
      : "Planning";
    const space = spaces.find((candidate) => candidate.id === spaceId);
    if (!space) return [{ label: section }];
    return [spaceCrumb(space), { label: section }];
  }
  const route = ROUTE_LABELS.find(([prefix]) => isUnder(pathname, prefix));
  return route ? [{ label: route[1] }] : [];
}

/** Space pages are named after the Space; everything else after its last crumb. */
export function tabLabel(crumbs: Crumb[]): string {
  const [first, last] = [crumbs[0], crumbs.at(-1)];
  if (crumbs.length === 2 && first?.spaceColor) return first.label;
  return last?.label ?? "Todex";
}

export function spaceCrumb(space: Space): Crumb {
  return {
    label: space.name,
    href: tasksUrlHelper.routing.buildBoardUrl(space.id),
    spaceColor: space.color,
  };
}

export function isUnder(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

const ROUTE_LABELS: [prefix: string, label: string][] = [
  ["/overview", "Overview"],
  ["/execution", "Execution"],
  ["/knowledge", "Knowledge"],
  ["/planning/calendar", "Calendar"],
  ["/calendar", "Calendar"],
  ["/planning/goals", "Goals"],
  ["/planning/counters", "Counters"],
  ["/planning", "Planning"],
  ["/settings", "Settings"],
];

export interface Crumb {
  label: string;
  href?: string;
  spaceColor?: string;
}
