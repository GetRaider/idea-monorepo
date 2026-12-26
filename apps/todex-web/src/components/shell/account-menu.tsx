"use client";

import { useState } from "react";
import Link from "next/link";
import {
  cn,
  DropdownMenu,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@repo/ui";

import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@components/ui";
import { leaveTodex, useSession } from "@lib/auth-client";

import {
  KeyboardIcon,
  PersonIcon,
  SettingsIcon,
  SidebarPanelIcon,
  SignOutIcon,
} from "../icons";
import { UserAvatar } from "../user-avatar";

import { sidebarRowClassName } from "./app-sidebar.ui";
import { KeyboardShortcutsDialog } from "./keyboard-shortcuts-dialog";
import { useShell } from "./shell-provider";

export function AccountMenu() {
  const { data: session } = useSession();
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const {
    state: { sidebarCollapsed },
    actions: { toggleSidebar },
  } = useShell();
  const toggleLabel = `${sidebarCollapsed ? "Expand" : "Collapse"} sidebar`;
  const name = session?.user.name ?? "";
  const email = session?.user.email ?? "";
  const image = session?.user.image;

  return (
    <div className="mt-2 flex shrink-0 items-center gap-1 group-data-[collapsed]/sidebar:flex-col">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Account"
            className={cn(
              sidebarRowClassName(false),
              "h-11 group-data-[collapsed]/sidebar:h-9",
            )}
          >
            <UserAvatar name={name} image={image} size={24} />
            <span className="flex min-w-0 flex-1 flex-col text-left group-data-[collapsed]/sidebar:sr-only">
              <b className="truncate text-[13px] font-medium leading-tight text-[#dedee2]">
                {name}
              </b>
              <small className="truncate text-[11px] leading-tight text-[#5b5b62]">
                {email}
              </small>
            </span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="w-[220px]">
          <div className="flex items-center gap-2.5 px-2 pb-2.5 pt-2">
            <UserAvatar name={name} image={image} size={30} />
            <span className="flex min-w-0 flex-1 flex-col">
              <b className="truncate text-[13.5px] font-bold leading-normal">
                {name}
              </b>
              <small className="truncate text-xs text-[#8d8d93]">{email}</small>
            </span>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/settings?section=account">
              <PersonIcon size={15} />
              Profile
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/settings">
              <SettingsIcon size={15} />
              Settings
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setShortcutsOpen(true)}>
            <KeyboardIcon size={15} />
            Keyboard shortcuts
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem danger onSelect={leaveTodex}>
            <SignOutIcon size={15} />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label={toggleLabel}
            onClick={toggleSidebar}
            className="grid size-8 shrink-0 place-items-center rounded-lg text-[#7d7d84] hover:bg-[#131315] hover:text-white"
          >
            <SidebarPanelIcon size={16} />
          </button>
        </TooltipTrigger>
        <TooltipContent side={sidebarCollapsed ? "right" : "top"}>
          {toggleLabel} ⌘\
        </TooltipContent>
      </Tooltip>
      {shortcutsOpen ? (
        <KeyboardShortcutsDialog onClose={() => setShortcutsOpen(false)} />
      ) : null}
    </div>
  );
}
