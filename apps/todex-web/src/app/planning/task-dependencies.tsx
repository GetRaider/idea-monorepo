"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TaskStatus } from "@repo/api/todex";
import type { Task } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { PlusIcon } from "@components/icons";

import { SearchPicker } from "./search-picker";
import { StatusGlyph } from "./task-board.ui";
import { isClosedStatus, type DependencyLabel } from "./task-helpers";
import { TaskLine, TaskLineNote, TaskTextButton } from "./task-section.ui";
import { allTasksQueryOptions, useTasks } from "./tasks-provider";
import { useOpenTask } from "./use-open-task";
import { DEPENDENCY_LABELS, useTaskRelations } from "./use-task-relations";

export function TaskDependencies({ taskId }: { taskId: string }) {
  const openTask = useOpenTask();
  const { dependencies, isError, removeDependency } = useTaskRelations(taskId);

  if (isError) return <TaskLineNote>Could not load dependencies</TaskLineNote>;
  if (dependencies?.length === 0)
    return <TaskLineNote>No dependencies</TaskLineNote>;
  return dependencies?.map((dependency) => {
    const isClosed = isClosedStatus(dependency.status);
    return (
      <TaskLine
        key={dependency.id}
        lead={
          <>
            <span
              className={cn(
                "w-[82px] text-xs",
                dependency.label === "Is blocked by" &&
                  !isClosed &&
                  "text-[#f0a0a0]",
              )}
            >
              {dependency.label}
            </span>
            <StatusGlyph status={dependency.status} />
          </>
        }
        title={dependency.title}
        done={isClosed}
        detail={dependency.taskKey}
        onOpen={() => openTask({ ...dependency, id: dependency.entityId })}
        removeLabel={`Remove dependency ${dependency.taskKey}`}
        onRemove={() => removeDependency.mutate(dependency.id)}
      />
    );
  });
}

export function TaskDependencyActions({ task }: { task: Task }) {
  const {
    state: { boards },
  } = useTasks();
  const { dependencies, addDependency } = useTaskRelations(task.id);
  const [label, setLabel] = useState<DependencyLabel>("Is blocked by");
  const [open, setOpen] = useState(false);
  const { data: tasks } = useQuery({
    ...allTasksQueryOptions(boards),
    enabled: open && boards.length > 0,
  });
  const linkedTaskIds = new Set(
    dependencies?.map((dependency) => dependency.entityId),
  );

  return (
    <SearchPicker
      trigger={
        <TaskTextButton>
          <PlusIcon size={12} />
          Add dependency
        </TaskTextButton>
      }
      hint={`Add dependency to ${task.taskKey}`}
      placeholder="Search tasks in all Spaces…"
      emptyLabel={tasks ? "No other tasks" : "Loading tasks…"}
      header={
        <div
          role="group"
          aria-label="Dependency type"
          className="flex flex-wrap gap-1.5 px-2 pb-2"
        >
          {DEPENDENCY_LABELS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === label}
              className={cn(
                "h-[26px] rounded-full border border-[#2a2a2f] px-2.5 text-xs text-muted-foreground hover:text-foreground",
                option === label &&
                  "border-[#5c5c64] bg-accent text-foreground",
              )}
              onClick={() => setLabel(option)}
            >
              {option}
            </button>
          ))}
        </div>
      }
      items={(tasks ?? [])
        .filter(
          (item) =>
            item.id !== task.id &&
            !linkedTaskIds.has(item.id) &&
            item.status !== TaskStatus.CANCELLED,
        )
        .map((item) => ({
          id: item.id,
          label: item.summary,
          detail: item.taskKey,
          mark: <StatusGlyph status={item.status} />,
        }))}
      onOpenChange={setOpen}
      onSelect={(otherTaskId) => addDependency.mutate({ label, otherTaskId })}
    />
  );
}
