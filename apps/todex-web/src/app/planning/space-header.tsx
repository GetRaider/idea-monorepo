"use client";

import type { CSSProperties, ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { formatEstimation, type Space } from "@repo/api/todex";

import { BoardIcon, ClockIcon, FolderIcon } from "@components/icons";
import {
  SPACE_TAB_LABELS,
  SectionTabs,
  pageTitleClassName,
} from "@/components/shell";
import { tasksUrlHelper } from "@/helpers/tasks-url.helper";
import { todexClient } from "@lib/todex-client";

import { DISTRIBUTION_QUERY_KEY } from "../calendar/time-distribution-helpers";
import { useCalendarEnabled } from "../settings/use-calendar-enabled";
import { openSpaceTaskCount, plannedMinutesToday } from "./task-helpers";
import { useTasks } from "./tasks-provider";
import { useSpaceCounters } from "./use-space-counters";
import { useSpaceDocs } from "./use-space-docs";

/** Title, today's load and tabs of a Space; `actions` belong to the open tab. */
export function SpaceHeader({ space, actions, children }: SpaceHeaderProps) {
  const pathname = usePathname() ?? "";
  const {
    state: { folders, tasks },
    meta: { isTasksLoading, isTasksStale },
  } = useTasks();
  const { docs, goals } = useSpaceDocs(space.id);
  const { enabled: areCountersEnabled, counters } = useSpaceCounters(space.id);
  const now = new Date();
  const allocatedMinutes = useAllocatedMinutes(space.id, now.getDay());
  const folder = folders.find((item) => item.id === space.folderId);
  const areTasksReady = !isTasksLoading && !isTasksStale;
  const openCount = areTasksReady
    ? openSpaceTaskCount(tasks, space.id)
    : undefined;
  const openTab = tasksUrlHelper.routing.getSpaceTabFromPathname(pathname);

  return (
    <header className="mb-6 flex shrink-0 flex-col gap-4">
      <div className="-my-[5px] flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
        <SpaceTile color={space.color} />
        <h1 className={pageTitleClassName}>{space.name}</h1>
        <div className="ml-2.5 flex flex-wrap items-center gap-1.5">
          {folder ? (
            <SpacePill>
              <FolderIcon size={12} />
              {folder.name}
            </SpacePill>
          ) : null}
          {openCount != null ? <SpacePill>{openCount} open</SpacePill> : null}
          {areTasksReady && allocatedMinutes > 0 ? (
            <SpacePill title="Planned / allocated time today">
              <ClockIcon size={12} />
              {formatEstimation(plannedMinutesToday(tasks, space.id, now)) ||
                "0m"}{" "}
              / {formatEstimation(allocatedMinutes)} today
            </SpacePill>
          ) : null}
        </div>
      </div>
      {/* Wraps upwards, so the tabs stay on the border. */}
      <div className="flex flex-wrap-reverse items-start justify-between gap-x-6 border-b border-white/[0.06]">
        <SectionTabs
          label={space.name}
          className="border-b-0"
          tabs={[
            {
              href: tasksUrlHelper.routing.buildBoardUrl(space.id),
              label: "Planning",
              count: openCount,
              active: openTab === null,
            },
            {
              href: tasksUrlHelper.routing.buildSpaceTabUrl(
                space.id,
                "knowledge",
              ),
              label: SPACE_TAB_LABELS.knowledge,
              count: docs?.length,
            },
            {
              href: tasksUrlHelper.routing.buildSpaceTabUrl(space.id, "goals"),
              label: SPACE_TAB_LABELS.goals,
              count: goals?.length,
            },
            ...(areCountersEnabled
              ? [
                  {
                    href: tasksUrlHelper.routing.buildSpaceTabUrl(
                      space.id,
                      "counters",
                    ),
                    label: SPACE_TAB_LABELS.counters,
                    count: counters?.length,
                  },
                ]
              : []),
          ]}
        />
        <div className="ml-auto flex h-[42px] shrink-0 items-center gap-2.5 pb-2">
          {actions}
        </div>
      </div>
      {children ? <div className="mt-2">{children}</div> : null}
    </header>
  );
}

function SpaceTile({ color }: { color: string }) {
  return (
    <span
      aria-hidden
      className="flex size-[30px] shrink-0 items-center justify-center rounded-md border border-[color-mix(in_srgb,var(--space-color)_20%,transparent)] bg-[color-mix(in_srgb,var(--space-color)_14%,transparent)] text-[color:var(--space-color)]"
      style={{ "--space-color": color } as CSSProperties}
    >
      <BoardIcon size={18} />
    </span>
  );
}

function SpacePill({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <span
      title={title}
      className="inline-flex h-[22px] items-center gap-[5px] whitespace-nowrap rounded-md border border-white/[0.05] bg-white/[0.03] px-2 text-[11.5px] tabular-nums text-[#8d8d93]"
    >
      {children}
    </span>
  );
}

function useAllocatedMinutes(spaceId: string, weekday: number) {
  const { enabled } = useCalendarEnabled();
  const distributionQuery = useQuery({
    queryKey: DISTRIBUTION_QUERY_KEY,
    queryFn: () => todexClient.calendar.distribution.get(),
    enabled,
  });
  if (!enabled) return 0;
  return (
    distributionQuery.data?.spaces
      .find((item) => item.spaceId === spaceId)
      ?.allocations.find((allocation) => allocation.weekday === weekday)
      ?.minutes ?? 0
  );
}

interface SpaceHeaderProps {
  space: Space;
  actions?: ReactNode;
  children?: ReactNode;
}
