"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@repo/ui";

import { todexClient } from "@lib/todex-client";
import { useTasks } from "@/app/planning/tasks-provider";

export function WorkspaceSwitcher() {
  const {
    state: { boards },
  } = useTasks();
  const workspaceQuery = useQuery({
    queryKey: ["workspace"],
    queryFn: () => todexClient.workspaces.list(),
    staleTime: Infinity,
  });
  const workspaceName = workspaceQuery.data?.workspace.name ?? "Todex";
  const spaceCount = boards.filter((board) => !board.isInbox).length;
  const spaceCountLabel = spaceCount === 1 ? "1 Space" : `${spaceCount} Spaces`;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Switch workspace"
          className="mb-3 flex w-full items-center gap-2.5 rounded-xl border border-[#1f1f23] bg-[linear-gradient(#141417,#0f0f11)] px-[9px] py-[7px] text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.043)] outline-none hover:border-[#2a2a2f] focus-visible:ring-2 focus-visible:ring-white/20 group-data-[collapsed]/sidebar:justify-center group-data-[collapsed]/sidebar:border-transparent group-data-[collapsed]/sidebar:bg-none group-data-[collapsed]/sidebar:px-0 group-data-[collapsed]/sidebar:py-1.5 group-data-[collapsed]/sidebar:shadow-none"
        >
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
          <span className="flex min-w-0 flex-1 flex-col group-data-[collapsed]/sidebar:hidden">
            <b className="truncate text-[13.5px] font-semibold leading-tight text-[#dedee2]">
              {workspaceName}
            </b>
            <small className="truncate text-[11.5px] leading-tight text-[#8d8d93]">
              {spaceCountLabel}
            </small>
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[220px]">
        <DropdownMenuCheckboxItem checked>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate">{workspaceName}</span>
            <span className="text-xs text-muted-foreground">
              {spaceCountLabel}
            </span>
          </span>
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings?section=workspace">Workspace settings</Link>
        </DropdownMenuItem>
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <DropdownMenuItem disabled>New workspace</DropdownMenuItem>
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
