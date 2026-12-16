"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  cn,
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@repo/ui";
import type { Space, SpaceFolder } from "@repo/api/todex";

import { signOut, useSession } from "@lib/auth-client";
import { todexClient } from "@lib/todex-client";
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
import {
  SidebarDivider,
  SidebarIcon,
  SidebarLink,
  sidebarRowClassName,
} from "./app-sidebar.ui";

export function AppSidebar() {
  const pathname = usePathname() ?? "";
  const { enabled: calendarEnabled } = useCalendarEnabled();
  const { enabled: countersEnabled } = useCountersEnabled();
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
      <WorkspaceBlock />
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
      <AccountBlock />
    </aside>
  );
}

function WorkspaceBlock() {
  const {
    state: { boards },
  } = useTasks();
  const workspaceQuery = useQuery({
    queryKey: ["workspace"],
    queryFn: () => todexClient.workspaces.list(),
    staleTime: Infinity,
  });
  const spaceCount = boards.filter((board) => !board.isInbox).length;

  return (
    <div className="mb-3 flex items-center gap-2.5 rounded-xl border border-[#1f1f23] bg-[linear-gradient(#141417,#0f0f11)] px-[9px] py-[7px] shadow-[inset_0_1px_0_rgba(255,255,255,0.043)]">
      <span className="size-[30px] shrink-0 overflow-hidden rounded-[9px] shadow-[0_0_0_1px_rgba(255,255,255,0.06),0_4px_12px_-4px_rgba(0,0,0,0.8)]">
        {/* eslint-disable-next-line @next/next/no-img-element -- static logo; next/image flashes on navigation */}
        <img
          src="/todex-mark.png"
          alt=""
          width={30}
          height={30}
          decoding="sync"
          fetchPriority="high"
          className="block size-full object-cover"
        />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <b className="truncate text-[13.5px] font-semibold leading-tight text-[#dedee2]">
          {workspaceQuery.data?.workspace.name ?? "Todex"}
        </b>
        <small className="truncate text-[11.5px] leading-tight text-[#8d8d93]">
          {spaceCount === 1 ? "1 Space" : `${spaceCount} Spaces`}
        </small>
      </span>
    </div>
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

function AccountBlock() {
  const { data: session } = useSession();
  const name = session?.user.name ?? "";
  const email = session?.user.email ?? "";
  const initial = name.charAt(0).toUpperCase() || "T";

  return (
    <div className="mt-2 shrink-0">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Account"
            className={cn(sidebarRowClassName(false), "h-11")}
          >
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#f0b9a5] text-[11px] font-semibold text-[#080808]">
              {initial}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <b className="truncate text-[13px] font-medium leading-tight text-[#dedee2]">
                {name}
              </b>
              <small className="truncate text-[11px] leading-tight text-[#5b5b62]">
                {email}
              </small>
            </span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="w-56">
          <DropdownMenuItem asChild>
            <Link href="/settings">Settings</Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => signOut()}>
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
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
