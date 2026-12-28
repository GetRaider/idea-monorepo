"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { GoalStatus } from "@repo/api/todex";
import type { DocSummary, Space } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { OpenMenu } from "@/components/shell";
import { GoalIcon, PlusIcon } from "@components/icons";

import { SpaceTile } from "../planning/space-tile";
import { formatGoalDate } from "./goal-periods";
import { GOAL_STATUS_TONE, goalsByStatus } from "./goal-status";
import { GoalPriorityLabel, GoalStatusPill } from "./goal.ui";
import { newGoalUrl } from "./new-goal-url";
import { useUpdateGoal } from "./use-update-goal";

/** A column per status; dropping a goal on another one changes its status. */
export function GoalBoard({
  goals,
  spaceById,
  showSpace,
  currentYear,
  newGoal,
}: GoalBoardProps) {
  const updateGoal = useUpdateGoal();
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  );
  const dragged = goals.find((goal) => goal.id === draggedId);

  function drop({ active, over }: DragEndEvent) {
    setDraggedId(null);
    const goal = goals.find((item) => item.id === active.id);
    const status = Object.values(GoalStatus).find((item) => item === over?.id);
    if (!goal || !status || goal.goalStatus === status) return;
    updateGoal.mutate({ goalId: goal.id, status });
  }

  function card(goal: DocSummary) {
    const space = spaceById.get(goal.spaceId);
    return (
      <GoalCard
        goal={goal}
        space={showSpace ? space : undefined}
        currentYear={currentYear}
      />
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={({ active }) => setDraggedId(String(active.id))}
      onDragCancel={() => setDraggedId(null)}
      onDragEnd={drop}
    >
      <div className="flex gap-2.5 overflow-x-auto p-2.5">
        {goalsByStatus(goals).map((column) => (
          <GoalColumn
            key={column.status}
            status={column.status}
            count={column.goals.length}
          >
            {column.goals.map((goal) => (
              <DraggableGoal
                key={goal.id}
                goal={goal}
                spaceColor={spaceById.get(goal.spaceId)?.color ?? null}
              >
                {card(goal)}
              </DraggableGoal>
            ))}
            {newGoal ? (
              <Link
                href={newGoalUrl({ ...newGoal, status: column.status })}
                className="flex h-9 items-center gap-2 rounded-lg px-2.5 text-[13px] text-[color:var(--goal-tone)] opacity-75 outline-none hover:bg-white/[0.04] hover:opacity-100 focus-visible:ring-2 focus-visible:ring-white/30"
              >
                <PlusIcon size={13} />
                New goal
              </Link>
            ) : null}
          </GoalColumn>
        ))}
      </div>
      <DragOverlay>
        {dragged ? (
          <div
            className={cn(
              "rounded-[10px] bg-[#141416] shadow-[0_16px_40px_-12px_rgba(0,0,0,0.9)]",
              GOAL_STATUS_TONE[dragged.goalStatus ?? GoalStatus.TODO],
            )}
          >
            {card(dragged)}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

function GoalColumn({ status, count, children }: GoalColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section
      ref={setNodeRef}
      className={cn(
        "flex min-h-[132px] min-w-[208px] flex-1 flex-col gap-2 rounded-xl bg-[color-mix(in_srgb,var(--goal-tone)_6%,transparent)] p-2",
        GOAL_STATUS_TONE[status],
        isOver && "ring-1 ring-inset ring-[color:var(--goal-tone)]",
      )}
    >
      <h3 className="flex h-7 items-center gap-2 px-1">
        <GoalStatusPill status={status} />
        <span className="text-[13px] font-normal tabular-nums text-[color:var(--goal-tone)]">
          {count}
        </span>
      </h3>
      {children}
    </section>
  );
}

function DraggableGoal({ goal, spaceColor, children }: DraggableGoalProps) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: goal.id });
  const href = `/goals/${goal.id}`;
  return (
    <OpenMenu target={{ href, label: goal.title, spaceColor }}>
      <Link
        ref={setNodeRef}
        href={href}
        draggable={false}
        className={cn(
          "rounded-[10px] outline-none hover:brightness-125 focus-visible:ring-2 focus-visible:ring-white/30",
          isDragging && "opacity-40",
        )}
        {...listeners}
      >
        {children}
      </Link>
    </OpenMenu>
  );
}

function GoalCard({ goal, space, currentYear }: GoalCardProps) {
  const percent = goal.progressPercent ?? 0;
  return (
    <span className="flex flex-col gap-2 rounded-[10px] border border-white/[0.05] bg-[color-mix(in_srgb,var(--goal-tone)_11%,transparent)] px-3 py-2.5">
      <span className="flex items-start gap-2 text-[13.5px] font-medium leading-[19px]">
        <GoalIcon
          size={15}
          className="mt-0.5 shrink-0 text-[color:var(--goal-tone)]"
        />
        <span className="min-w-0 break-words">{goal.title}</span>
      </span>
      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tabular-nums text-muted-foreground">
        {space ? (
          <>
            <SpaceTile space={space} size={16} />
            <span className="-ml-1 max-w-[140px] truncate">{space.name}</span>
          </>
        ) : null}
        <GoalPriorityLabel priority={goal.goalPriority} />
        {goal.goalQuarter ? <span>Q{goal.goalQuarter}</span> : null}
        {goal.goalDeadline ? (
          <span>Due {formatGoalDate(goal.goalDeadline, currentYear)}</span>
        ) : null}
        <span>{percent}%</span>
      </span>
    </span>
  );
}

export interface GoalSectionProps {
  goals: DocSummary[];
  spaceById: Map<string, Space>;
  showSpace: boolean;
  currentYear: number;
}

interface GoalBoardProps extends GoalSectionProps {
  /** Where a goal added in a column goes; null when it cannot be. */
  newGoal: { spaceId?: string; year?: number } | null;
}

interface GoalColumnProps {
  status: GoalStatus;
  count: number;
  children: ReactNode;
}

interface DraggableGoalProps {
  goal: DocSummary;
  spaceColor: string | null;
  children: ReactNode;
}

interface GoalCardProps {
  goal: DocSummary;
  space: Space | undefined;
  currentYear: number;
}
