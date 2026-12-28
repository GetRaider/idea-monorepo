"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { GoalStatus, TaskPriority } from "@repo/api/todex";
import type { DocSummary, Space } from "@repo/api/todex";
import { cn, DropdownMenu, DropdownMenuTrigger } from "@repo/ui";

import { OpenMenu } from "@/components/shell";
import { DropdownMenuContent, DropdownMenuItem } from "@components/ui";

import { SpaceTile } from "../planning/space-tile";
import { TaskPriorityChip } from "../planning/task-chips";
import type { GoalSectionProps } from "./goal-board";
import { formatGoalDate } from "./goal-periods";
import { GOAL_STATUS_LABEL } from "./goal-status";
import { GoalBar, GoalStatusGlyph, GoalStatusPill } from "./goal.ui";
import { useUpdateGoal } from "./use-update-goal";

/** The column names, over the rows given as children. */
export function GoalTable({ showSpace, children }: GoalTableProps) {
  return (
    <div className="overflow-x-auto">
      <div role="table" className="min-w-[760px]">
        <div
          role="row"
          className={cn(
            rowClassName(showSpace),
            "h-9 border-b border-[#222226] text-xs text-[#6f6f76]",
          )}
        >
          <span role="columnheader">Goal</span>
          {showSpace ? <span role="columnheader">Space</span> : null}
          <span role="columnheader">Status</span>
          <span role="columnheader">Priority</span>
          <span role="columnheader">Due date</span>
          <span role="columnheader">Tasks</span>
          <span role="columnheader">Progress</span>
        </div>
        {children}
      </div>
    </div>
  );
}

export function GoalTableRows({
  goals,
  spaceById,
  showSpace,
  currentYear,
}: GoalSectionProps) {
  return goals.map((goal) => (
    <GoalRow
      key={goal.id}
      goal={goal}
      space={spaceById.get(goal.spaceId)}
      showSpace={showSpace}
      currentYear={currentYear}
    />
  ));
}

function GoalRow({ goal, space, showSpace, currentYear }: GoalRowProps) {
  const { mutate: updateGoal } = useUpdateGoal();
  const href = `/goals/${goal.id}`;
  const status = goal.goalStatus ?? GoalStatus.TODO;
  const tasks = goal.goalTasks;
  const percent = goal.progressPercent ?? 0;

  return (
    <OpenMenu
      target={{ href, label: goal.title, spaceColor: space?.color ?? null }}
    >
      <div
        role="row"
        className={cn(
          rowClassName(showSpace),
          "relative min-h-12 border-t border-[#222226] py-1.5 text-[13px] first:border-t-0 hover:bg-[#1c1c20]",
        )}
      >
        <span role="cell" className="min-w-0">
          {/* The link covers the row; the menus lie above it. */}
          <Link
            href={href}
            title={goal.title}
            className="block truncate text-[13.5px] font-medium outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-white/30"
          >
            {goal.title}
          </Link>
        </span>
        {showSpace ? (
          <span
            role="cell"
            className="flex min-w-0 items-center gap-2 text-muted-foreground"
          >
            {space ? (
              <>
                <SpaceTile space={space} size={18} />
                <span className="truncate">{space.name}</span>
              </>
            ) : null}
          </span>
        ) : null}
        <span role="cell" className="relative z-[1] justify-self-start">
          <StatusMenu
            status={status}
            onSelect={(next) => updateGoal({ goalId: goal.id, status: next })}
          />
        </span>
        <span role="cell" className="relative z-[1] justify-self-start">
          <TaskPriorityChip
            priority={goal.goalPriority ?? TaskPriority.MEDIUM}
            onSelect={(priority) => updateGoal({ goalId: goal.id, priority })}
          />
        </span>
        <span role="cell" className="tabular-nums text-muted-foreground">
          {goal.goalDeadline
            ? formatGoalDate(goal.goalDeadline, currentYear)
            : "—"}
        </span>
        <span role="cell" className="tabular-nums text-muted-foreground">
          {tasks && tasks.total > 0 ? `${tasks.done} of ${tasks.total}` : "—"}
        </span>
        <span role="cell" className="flex items-center gap-3">
          <GoalBar
            percent={percent}
            color={space?.color ?? "#a5a9b0"}
            className="flex-1"
          />
          <span className="w-9 text-right tabular-nums">{percent}%</span>
        </span>
      </div>
    </OpenMenu>
  );
}

function StatusMenu({ status, onSelect }: StatusMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Status: ${GOAL_STATUS_LABEL[status]}`}
          className="flex rounded-full outline-none hover:brightness-125 focus-visible:ring-2 focus-visible:ring-white/30"
        >
          <GoalStatusPill status={status} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-44">
        {Object.values(GoalStatus).map((option) => (
          <DropdownMenuItem key={option} onSelect={() => onSelect(option)}>
            <GoalStatusGlyph status={option} />
            {GOAL_STATUS_LABEL[option]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function rowClassName(showSpace: boolean) {
  return cn(
    "grid items-center gap-x-4 px-4",
    showSpace
      ? "grid-cols-[minmax(160px,1fr)_minmax(90px,140px)_112px_92px_92px_60px_140px]"
      : "grid-cols-[minmax(160px,1fr)_112px_92px_92px_60px_150px]",
  );
}

interface GoalTableProps {
  showSpace: boolean;
  children: ReactNode;
}

interface GoalRowProps {
  goal: DocSummary;
  space: Space | undefined;
  showSpace: boolean;
  currentYear: number;
}

interface StatusMenuProps {
  status: GoalStatus;
  onSelect: (status: GoalStatus) => void;
}
