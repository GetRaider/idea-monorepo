"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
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
  MenuCheck,
} from "@components/ui";
import { workspaceQueryOptions } from "@lib/workspace-query";
import { useTasks } from "@/app/planning/tasks-provider";

import { ChevronDownIcon, PlusSquareIcon, SettingsIcon } from "../icons";
import { WorkspaceLogo } from "../workspace-logo";

export function WorkspaceSwitcher() {
  const {
    state: { boards },
  } = useTasks();
  const { data } = useQuery(workspaceQueryOptions);
  const name = data?.workspace.name ?? "Todex";
  const logo = data?.workspace.logo ?? null;
  const spaceCount = boards.filter((board) => !board.isInbox).length;
  const detail = `Personal · ${spaceCount} ${spaceCount === 1 ? "Space" : "Spaces"}`;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Switch workspace"
          className="mb-3 flex w-full items-center gap-2.5 rounded-xl border border-[#1f1f23] bg-[linear-gradient(180deg,#141417,#0f0f11)] px-[9px] py-[7px] text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.045)] outline-none hover:border-[#2c2c31] focus-visible:ring-2 focus-visible:ring-white/20 group-data-[collapsed]/sidebar:justify-center group-data-[collapsed]/sidebar:border-transparent group-data-[collapsed]/sidebar:bg-none group-data-[collapsed]/sidebar:px-0 group-data-[collapsed]/sidebar:py-1.5 group-data-[collapsed]/sidebar:shadow-none"
        >
          <WorkspaceLogo logo={logo} size={30} />
          <WorkspaceIdentity
            name={name}
            detail={detail}
            className="group-data-[collapsed]/sidebar:hidden"
          />
          <ChevronDownIcon
            size={16}
            className="shrink-0 text-[#5b5b62] group-data-[collapsed]/sidebar:hidden"
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        title="Workspaces"
        className="w-[236px]"
      >
        <DropdownMenuItem className="py-[7px]">
          <WorkspaceLogo logo={logo} size={28} />
          <WorkspaceIdentity name={name} detail={detail} />
          <MenuCheck />
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings?section=workspace">
            <SettingsIcon size={15} />
            Workspace settings
          </Link>
        </DropdownMenuItem>
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <DropdownMenuItem disabled>
                <PlusSquareIcon size={15} />
                New workspace
              </DropdownMenuItem>
            </div>
          </TooltipTrigger>
          <TooltipContent side="right">
            Multiple workspaces are coming later
          </TooltipContent>
        </Tooltip>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function WorkspaceIdentity({
  name,
  detail,
  className = "",
}: WorkspaceIdentityProps) {
  return (
    <span className={`flex min-w-0 flex-1 flex-col ${className}`}>
      <b className="truncate first-letter:uppercase text-[13.5px] font-semibold leading-[1.3] text-[#dedee2]">
        {name}
      </b>
      <small className="truncate text-[11.5px] leading-[1.3] text-[#8d8d93]">
        {detail}
      </small>
    </span>
  );
}

interface WorkspaceIdentityProps {
  name: string;
  detail: string;
  className?: string;
}
