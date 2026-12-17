"use client";

import { useCalendarEnabled } from "@/app/settings/use-calendar-enabled";
import { useCountersEnabled } from "@/app/settings/use-counters-enabled";

import {
  CalendarDaysIcon,
  CounterIcon,
  GoalIcon,
  KnowledgeIcon,
  OrbitIcon,
  OverviewIcon,
} from "../icons";

/** Sidebar pages, without Calendar and Counters when they are turned off. */
export function useVisiblePages() {
  const { enabled: calendarEnabled } = useCalendarEnabled();
  const { enabled: countersEnabled } = useCountersEnabled();
  return SHELL_PAGES.filter(
    (page) =>
      (page.module !== "calendar" || calendarEnabled) &&
      (page.module !== "counters" || countersEnabled),
  );
}

const SHELL_PAGES: ShellPage[] = [
  {
    href: "/overview",
    label: "Overview",
    icon: OverviewIcon,
    matches: ["/overview"],
  },
  {
    href: "/execution",
    label: "Execution",
    icon: OrbitIcon,
    matches: ["/execution"],
  },
  {
    href: "/knowledge",
    label: "Knowledge",
    icon: KnowledgeIcon,
    matches: ["/knowledge"],
  },
  {
    href: "/planning/calendar",
    label: "Calendar",
    icon: CalendarDaysIcon,
    matches: ["/planning/calendar", "/calendar"],
    module: "calendar",
  },
  {
    href: "/planning/goals",
    label: "Goals",
    icon: GoalIcon,
    matches: ["/planning/goals"],
  },
  {
    href: "/planning/counters",
    label: "Counters",
    icon: CounterIcon,
    matches: ["/planning/counters"],
    module: "counters",
  },
];

export interface ShellPage {
  href: string;
  label: string;
  icon: typeof OverviewIcon;
  matches: string[];
  module?: "calendar" | "counters";
}
