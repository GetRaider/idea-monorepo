"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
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
import { useCalendarEnabled } from "@/app/settings/use-calendar-enabled";
import { useCountersEnabled } from "@/app/settings/use-counters-enabled";
import { useSpaceDialogs } from "@/app/planning/space-dialogs";
import { useTasks } from "@/app/planning/tasks-provider";

import {
  CalendarDaysIcon,
  CounterIcon,
  FolderIcon,
  GoalIcon,
  InboxIcon,
  KnowledgeIcon,
  OrbitIcon,
  OverviewIcon,
  PlusIcon,
} from "../icons";
import { SpaceSwatch } from "../space-swatch";
import { SpacesSidebarList } from "../spaces-sidebar";
import { AccountMenu } from "./account-menu";
import { SidebarDivider, SidebarIcon, SidebarLink } from "./app-sidebar.ui";
import { useSettingsShortcut } from "./use-settings-shortcut";
import { WorkspaceSwitcher } from "./workspace-switcher";

export function AppSidebar() {
  const pathname = usePathname() ?? "";
  const { enabled: calendarEnabled } = useCalendarEnabled();
  const { enabled: countersEnabled } = useCountersEnabled();
  useSettingsShortcut();
  const pages = PAGES.filter(
    (page) =>
      (page.module !== "calendar" || calendarEnabled) &&
      (page.module !== "counters" || countersEnabled),
  );

  return (
    <aside
      aria-label="Sidebar"
      className="flex h-full w-60 shrink-0 flex-col gap-px px-2.5 py-3"
    >
      <WorkspaceSwitcher />
      <nav aria-label="Pages" className="flex flex-col gap-px">
        {pages.map((page) => (
          <SidebarLink
            key={page.href}
            href={page.href}
            icon={<page.icon size={16} />}
            label={page.label}
            active={page.matches.some((prefix) => isUnder(pathname, prefix))}
          />
        ))}
      </nav>
      <SidebarDivider />
      <SpacesSection pathname={pathname} />
      <AccountMenu />
    </aside>
  );
}

function SpacesSection({ pathname }: { pathname: string }) {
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
      <div className="flex h-8 shrink-0 items-center px-2.5 text-xs font-medium tracking-[0.02em] text-[#5b5b62]">
        <span className="flex-1">Spaces</span>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={openCreateDialog}
              aria-label="Create space or folder"
              className="flex size-6 items-center justify-center rounded-md hover:bg-white/[0.05] hover:text-white"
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
            />
          ),
        })}
        renderFolder={(folder) => ({
          menu: <FolderMenu folder={folder} />,
          content: (
            <>
              <SidebarIcon>
                <FolderIcon size={16} />
              </SidebarIcon>
              <span className="min-w-0 flex-1 truncate">{folder.name}</span>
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
  return (
    <ContextMenuContent>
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

function isUnder(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

const PAGES: SidebarPage[] = [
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

interface SidebarPage {
  href: string;
  label: string;
  icon: typeof OverviewIcon;
  matches: string[];
  module?: "calendar" | "counters";
}
