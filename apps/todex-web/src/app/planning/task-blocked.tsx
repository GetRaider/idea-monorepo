"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@repo/ui";

import { LockIcon } from "@components/icons";

import { useTaskBlockers } from "./use-task-blockers";

/** Lock before the title of a card or row whose task waits for another one. */
export function TaskLock({ taskId }: { taskId: string }) {
  const blockers = useTaskBlockers(taskId);
  if (blockers.length === 0) return null;
  const label = `Blocked by ${blockers.join(", ")}`;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="img"
          aria-label={label}
          className="mr-1 inline-flex shrink-0 align-[-2px] text-[#f0a0a0]"
        >
          <LockIcon size={13} />
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** "Blocked" at the end of the line under the title of the Full view. */
export function TaskBlockedLabel({ taskId }: { taskId: string }) {
  const blockers = useTaskBlockers(taskId);
  if (blockers.length === 0) return null;

  return (
    <>
      <span aria-hidden>·</span>
      <span
        className="text-[#f0a0a0]"
        title={`Blocked by ${blockers.join(", ")}`}
      >
        Blocked
      </span>
    </>
  );
}

export function TaskBlockedNote({ taskId }: { taskId: string }) {
  const blockers = useTaskBlockers(taskId);
  if (blockers.length === 0) return null;

  return (
    <p className="my-2 inline-flex max-w-full items-center gap-[7px] rounded-lg border border-[#5a2e33] bg-[#3a1f22] px-[9px] py-1 text-xs text-[#f0a0a0]">
      <LockIcon size={13} className="shrink-0" />
      <span className="truncate">Blocked by {blockers.join(", ")}</span>
    </p>
  );
}
