"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@repo/ui";
import type { Space, SpaceFolder } from "@repo/api/todex";

import { tasksUrlHelper } from "@/helpers/tasks-url.helper";
import { useSpaceDialogs } from "@/app/planning/space-dialogs";
import {
  scheduleTasksQueryOptions,
  spaceTasksQueryOptions,
  useTasks,
} from "@/app/planning/tasks-provider";
import { localDayScheduleQuery } from "@/app/planning/task-helpers";
import { useExecution } from "@/app/execution/execution-provider";
import { isFinishedTask } from "@/app/execution/execution-time";

import { FolderIcon, InboxIcon, PlusIcon } from "../icons";
import { SpaceSwatch } from "../space-swatch";
import { SpacesSidebarList } from "../spaces-sidebar";
import { AccountMenu } from "./account-menu";
import {
  CollapsedTooltip,
  SidebarBadge,
  SidebarDivider,
  SidebarIcon,
  SidebarLabel,
  SidebarLink,
} from "./app-sidebar.ui";
import { useShell } from "./shell-provider";
import { OpenMenu } from "./open-menu";
import { useVisiblePages } from "./shell-pages";
import { isUnder } from "./shell-routes";
import { buildSidebarCounts, type SidebarCounts } from "./sidebar-counts";
import { WorkspaceSwitcher } from "./workspace-switcher";

export function AppSidebar() {
  const pathname = usePathname() ?? "";
  const pages = useVisiblePages();
  const {
    state: { sidebarCollapsed },
  } = useShell();
  const counts = useSidebarCounts();

  return (
    <aside
      aria-label="Sidebar"
      data-collapsed={sidebarCollapsed || undefined}
      className="group/sidebar flex h-full w-60 shrink-0 flex-col gap-px overflow-x-hidden px-2.5 py-3 transition-[width] duration-200 data-[collapsed]:w-[60px] data-[collapsed]:px-2 motion-reduce:transition-none"
    >
      <WorkspaceSwitcher />
      <nav aria-label="Pages" className="flex flex-col gap-px">
        {pages.map((page) => (
          <OpenMenu
            key={page.href}
            target={{ href: page.href, label: page.label, spaceColor: null }}
          >
            <div>
              <SidebarLink
                href={page.href}
                icon={<page.icon size={16} />}
                label={page.label}
                active={page.matches.some((prefix) =>
                  isUnder(pathname, prefix),
                )}
                badge={
                  page.href === "/execution" && counts.execution ? (
                    <SidebarBadge
                      count={counts.execution}
                      description="in queue"
                    />
                  ) : null
                }
              />
            </div>
          </OpenMenu>
        ))}
      </nav>
      <SidebarDivider />
      <SpacesSection pathname={pathname} counts={counts} />
      <AccountMenu />
    </aside>
  );
}

function useSidebarCounts(): SidebarCounts {
  const {
    state: { boards },
  } = useTasks();
  const {
    state: { session, queue },
  } = useExecution();
  const inboxId = boards.find((board) => board.isInbox)?.id ?? null;
  const todayQuery = useQuery(
    scheduleTasksQueryOptions(localDayScheduleQuery(0)),
  );
  const inboxQuery = useQuery({
    ...spaceTasksQueryOptions(inboxId),
    enabled: inboxId !== null,
  });
  return buildSidebarCounts({
    todayTasks: todayQuery.data ?? [],
    inboxTasks: inboxQuery.data ?? [],
    inboxId,
    queueLength: queue.filter((item) => !isFinishedTask(item.task)).length,
    sessionLive: session !== null,
  });
}

function SpacesSection({
  pathname,
  counts,
}: {
  pathname: string;
  counts: SidebarCounts;
}) {
  const {
    state: { folders, boards },
    actions: { openCreateDialog },
  } = useTasks();
  const activeSpaceId = tasksUrlHelper.routing.getSpaceIdFromPathname(pathname);
  const inbox = boards.find((board) => board.isInbox);

  return (
    <section
      aria-label="Spaces"
      className="flex min-h-0 flex-1 flex-col overflow-y-auto"
    >
      <div className="flex h-8 shrink-0 items-center px-2.5 text-xs font-medium tracking-[0.02em] text-[#5b5b62] group-data-[collapsed]/sidebar:mt-2.5 group-data-[collapsed]/sidebar:justify-center group-data-[collapsed]/sidebar:px-0">
        <span className="flex-1 group-data-[collapsed]/sidebar:hidden">
          Spaces
        </span>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={openCreateDialog}
              aria-label="Create space or folder"
              className="flex size-6 items-center justify-center rounded-md hover:bg-white/[0.05] hover:text-white group-data-[collapsed]/sidebar:h-7 group-data-[collapsed]/sidebar:w-8"
            >
              <PlusIcon size={14} />
            </button>
          </TooltipTrigger>
          <TooltipContent side="right">Create space or folder</TooltipContent>
        </Tooltip>
      </div>
      {inbox ? (
        <SpaceRowWithMenu space={inbox}>
          <SidebarLink
            href={tasksUrlHelper.routing.buildBoardUrl(inbox.id)}
            icon={<InboxIcon size={16} />}
            label="Inbox"
            active={activeSpaceId === inbox.id}
            badge={
              counts.spaces[inbox.id] ? (
                <SidebarBadge
                  count={counts.spaces[inbox.id]!}
                  description="to sort"
                  emphasized
                />
              ) : null
            }
          />
        </SpaceRowWithMenu>
      ) : null}
      <SpacesSidebarList
        spaces={boards}
        folders={folders}
        renderSpace={(space, nested) => ({
          menu: <SpaceMenu space={space} />,
          content: (
            <SidebarLink
              href={tasksUrlHelper.routing.buildBoardUrl(space.id)}
              icon={<SpaceSwatch color={space.color} />}
              label={space.name}
              active={activeSpaceId === space.id}
              nested={nested}
              badge={
                counts.spaces[space.id] ? (
                  <SidebarBadge
                    count={counts.spaces[space.id]!}
                    description="planned for today"
                  />
                ) : null
              }
            />
          ),
        })}
        renderFolder={(folder) => ({
          menu: <FolderMenu folder={folder} />,
          content: (
            <>
              <CollapsedTooltip label={folder.name}>
                <span className="flex">
                  <SidebarIcon>
                    <FolderIcon size={16} />
                  </SidebarIcon>
                </span>
              </CollapsedTooltip>
              <SidebarLabel>{folder.name}</SidebarLabel>
            </>
          ),
        })}
      />
    </section>
  );
}

function SpaceRowWithMenu({
  space,
  children,
}: {
  space: Space;
  children: ReactNode;
}) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div>{children}</div>
      </ContextMenuTrigger>
      <SpaceMenu space={space} />
    </ContextMenu>
  );
}

function SpaceMenu({ space }: { space: Space }) {
  const actions = useSpaceDialogs();
  const {
    actions: { openInNewTab },
  } = useShell();
  return (
    <ContextMenuContent>
      <ContextMenuItem
        onSelect={() =>
          openInNewTab(
            {
              href: tasksUrlHelper.routing.buildBoardUrl(space.id),
              label: space.name,
              spaceColor: space.color,
            },
            { activate: false },
          )
        }
      >
        Open in a new tab
      </ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem onSelect={() => actions.openRenameBoard(space)}>
        Rename
      </ContextMenuItem>
      {space.isInbox ? null : (
        <>
          <ContextMenuItem onSelect={() => actions.openMoveBoard(space)}>
            Move to folder
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem
            className="text-destructive"
            onSelect={() => actions.openDeleteBoard(space)}
          >
            Delete
          </ContextMenuItem>
        </>
      )}
    </ContextMenuContent>
  );
}

function FolderMenu({ folder }: { folder: SpaceFolder }) {
  const actions = useSpaceDialogs();
  return (
    <ContextMenuContent>
      <ContextMenuItem onSelect={() => actions.openRenameSpaceFolder(folder)}>
        Rename
      </ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem
        className="text-destructive"
        onSelect={() => actions.openDeleteSpaceFolder(folder)}
      >
        Delete
      </ContextMenuItem>
    </ContextMenuContent>
  );
}
