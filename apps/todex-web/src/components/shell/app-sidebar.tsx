"use client";

import type { CSSProperties, ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ContextMenu,
  ContextMenuSub,
  ContextMenuTrigger,
  DropdownMenu,
  DropdownMenuTrigger,
} from "@repo/ui";
import type { Space, SpaceFolder } from "@repo/api/todex";

import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@components/ui";
import { tasksUrlHelper } from "@/helpers/tasks-url.helper";
import { useSpaceDialogs } from "@/app/planning/space-dialogs";
import { SpaceGlyph } from "@/app/planning/space-tile";
import {
  scheduleTasksQueryOptions,
  spaceTasksQueryOptions,
  useTasks,
} from "@/app/planning/tasks-provider";
import { localDayScheduleQuery } from "@/app/planning/task-helpers";
import { useAfterMenuClose } from "@lib/use-after-menu-close";
import { useExecution } from "@/app/execution/execution-provider";
import { isFinishedTask } from "@/app/execution/execution-time";

import { FolderIcon, InboxIcon, SparkleIcon } from "../icons";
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
  } = useTasks();
  const { openCreateSpace, openCreateFolder } = useSpaceDialogs();
  const { afterClose, onCloseAutoFocus } = useAfterMenuClose();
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
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              title="New Space or folder"
              aria-label="New Space or folder"
              className="flex size-6 items-center justify-center rounded-md text-base font-medium leading-none outline-none hover:text-[#ececee] focus-visible:ring-2 focus-visible:ring-white/30 data-[state=open]:text-[#ececee] group-data-[collapsed]/sidebar:h-7 group-data-[collapsed]/sidebar:w-8"
            >
              +
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            title="Create"
            className="w-[220px]"
            onCloseAutoFocus={onCloseAutoFocus}
          >
            <DropdownMenuItem onSelect={afterClose(() => openCreateSpace())}>
              <SparkleIcon size={15} />
              New Space
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={afterClose(openCreateFolder)}>
              <FolderIcon size={15} />
              New folder
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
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
              icon={
                <span
                  className="text-[color:var(--space-color)]"
                  style={{ "--space-color": space.color } as CSSProperties}
                >
                  <SpaceGlyph space={space} size={16} />
                </span>
              }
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
  const { afterClose, onCloseAutoFocus } = useAfterMenuClose();
  const {
    state: { folders },
    actions: { updateBoard },
  } = useTasks();
  const {
    actions: { openInNewTab },
  } = useShell();
  return (
    <ContextMenuContent onCloseAutoFocus={onCloseAutoFocus}>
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
      {space.isInbox ? null : (
        <>
          <ContextMenuSeparator />
          <ContextMenuItem
            onSelect={afterClose(() => actions.openEditSpace(space))}
          >
            Edit Space…
          </ContextMenuItem>
          <ContextMenuSub>
            <ContextMenuSubTrigger>Move to folder</ContextMenuSubTrigger>
            <ContextMenuSubContent>
              <ContextMenuRadioGroup
                value={space.folderId ?? NO_FOLDER}
                onValueChange={(value) =>
                  void updateBoard(space.id, {
                    folderId: value === NO_FOLDER ? null : value,
                  }).catch(() => undefined)
                }
              >
                {folders.map((folder) => (
                  <ContextMenuRadioItem key={folder.id} value={folder.id}>
                    {folder.name}
                  </ContextMenuRadioItem>
                ))}
                <ContextMenuRadioItem value={NO_FOLDER}>
                  No folder
                </ContextMenuRadioItem>
              </ContextMenuRadioGroup>
            </ContextMenuSubContent>
          </ContextMenuSub>
          <ContextMenuSeparator />
          <ContextMenuItem
            danger
            onSelect={afterClose(() => actions.openDeleteSpace(space))}
          >
            Delete Space…
          </ContextMenuItem>
        </>
      )}
    </ContextMenuContent>
  );
}

function FolderMenu({ folder }: { folder: SpaceFolder }) {
  const actions = useSpaceDialogs();
  const { afterClose, onCloseAutoFocus } = useAfterMenuClose();
  return (
    <ContextMenuContent onCloseAutoFocus={onCloseAutoFocus}>
      <ContextMenuItem
        onSelect={afterClose(() => actions.openEditFolder(folder))}
      >
        Edit folder…
      </ContextMenuItem>
      <ContextMenuItem
        onSelect={afterClose(() => actions.openCreateSpace(folder.id))}
      >
        New Space in folder
      </ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem
        danger
        onSelect={afterClose(() => actions.openDeleteFolder(folder))}
      >
        Delete folder…
      </ContextMenuItem>
    </ContextMenuContent>
  );
}

const NO_FOLDER = "none";
