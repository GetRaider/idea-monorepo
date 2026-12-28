"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useDndContext, useDraggable, useDroppable } from "@dnd-kit/core";
import { TaskStatus } from "@repo/api/todex";
import type { Epic } from "@repo/api/todex";
import { Collapsible, CollapsibleContent, cn } from "@repo/ui";

import { ChevronIcon, EpicIcon } from "@components/icons";
import { tasksUrlHelper } from "@/helpers/tasks-url.helper";

import { useSubtasksOf } from "./subtask-draft";
import type { BoardDropData } from "./task-board-dnd";
import { InlineTitle } from "./task-board.ui";
import { TaskCard } from "./task-card";
import { TaskPriorityChip } from "./task-chips";
import type { EpicColumn } from "./task-helpers";
import { QuickAddButton, TaskQuickAdd } from "./task-quick-add";
import { TaskTree } from "./task-tree";
import { useTasks } from "./tasks-provider";
import { useUpdateEpic } from "./use-update-epic";

export function EpicRows({ rows, spaceId, layout }: EpicRowsProps) {
  if (rows.length === 0) return null;
  return (
    <div className="mb-1.5 flex flex-col gap-1.5">
      {rows.map((row) => (
        <EpicRow
          key={row.epic.id}
          row={row}
          spaceId={spaceId}
          layout={layout}
        />
      ))}
    </div>
  );
}

function EpicRow({ row, spaceId, layout }: EpicRowProps) {
  const router = useRouter();
  const {
    state: { tasks },
  } = useTasks();
  // Kept with the unfolded tasks, so opening a task leaves the epic open.
  const { expanded: open, toggleExpanded } = useSubtasksOf(row.epic.id);
  const [isAddingTask, setIsAddingTask] = useState(false);
  const { active } = useDndContext();
  const draggingSelf = active?.id === `epic:${row.epic.id}`;
  const draggable = useDraggable({
    id: `epic:${row.epic.id}`,
    data: { epicId: row.epic.id },
  });
  const dropData: BoardDropData = {
    type: "reorder",
    kind: "epic",
    status: row.epic.status,
    index: null,
    spaceId,
    epicId: row.epic.id,
  };
  const droppable = useDroppable({
    id: `drop-epic:${spaceId}:${row.epic.id}`,
    disabled: open || draggingSelf,
    data: dropData,
  });
  const updateEpic = useUpdateEpic();
  const assigned = tasks.filter((task) => task.epicId === row.epic.id);
  const completedTasks = assigned.filter(
    (task) => task.status === TaskStatus.DONE,
  ).length;

  function setCardRef(node: HTMLDivElement | null) {
    draggable.setNodeRef(node);
    droppable.setNodeRef(node);
  }

  function openEpic() {
    router.push(tasksUrlHelper.routing.buildEpicUrl(spaceId, row.epic.id));
  }

  return (
    <div
      ref={setCardRef}
      data-epic-id={row.epic.id}
      className={cn(
        "cursor-pointer rounded-[10px] border border-[#222226] bg-gradient-to-b from-[#17171a] to-[#141416] px-3 py-2.5 transition-colors duration-150 hover:border-[#34343a]",
        draggable.isDragging && "opacity-40",
        droppable.isOver && "bg-surface",
      )}
      onClick={openEpic}
      {...draggable.attributes}
      {...draggable.listeners}
    >
      <div
        className="flex items-center gap-2"
        aria-busy={updateEpic.isPending || undefined}
      >
        <EpicIcon size={15} className="shrink-0 text-[#8d8d93]" />
        <div className="flex min-w-0 flex-1">
          <InlineTitle
            value={row.epic.name}
            className="text-[13.5px] font-medium"
            onSave={(name) =>
              updateEpic.mutate({ epicId: row.epic.id, body: { name } })
            }
          />
        </div>
        <TaskPriorityChip
          priority={row.epic.priority}
          onSelect={(priority) =>
            updateEpic.mutate({ epicId: row.epic.id, body: { priority } })
          }
        />
        <QuickAddButton
          target={row.epic.name}
          className="-mx-0.5"
          onClick={() => {
            if (!open) toggleExpanded();
            setIsAddingTask(true);
          }}
        />
        <button
          type="button"
          aria-expanded={open}
          aria-label={open ? "Collapse epic" : "Expand epic"}
          className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors duration-150 hover:text-foreground"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            setIsAddingTask(false);
            toggleExpanded();
          }}
        >
          <ChevronIcon
            size={14}
            className={cn(
              "transition-transform duration-base ease-out-soft motion-reduce:transition-none",
              open && "rotate-90",
            )}
          />
        </button>
      </div>
      <EpicProgress done={completedTasks} total={assigned.length} />
      <Collapsible open={open}>
        <CollapsibleContent className={cn(layout === "row" && "-mx-3 -mb-2.5")}>
          <div
            className={cn(
              "mt-3 flex flex-col",
              layout === "card" ? "gap-2" : "border-t border-[#222226]",
            )}
            onClick={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
          >
            {isAddingTask ? (
              <EpicQuickAdd
                epic={row.epic}
                layout={layout}
                onClose={() => setIsAddingTask(false)}
              />
            ) : null}
            {layout === "card" ? (
              row.tasks.map((task) => (
                <TaskCard key={task.id} node={task} showStatus />
              ))
            ) : (
              <TaskTree nodes={row.tasks} spaceId={spaceId} showStatus />
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}

/** Adds tasks straight into the epic. */
export function EpicQuickAdd({ epic, layout, onClose }: EpicQuickAddProps) {
  const {
    actions: { createTask },
  } = useTasks();
  return (
    <TaskQuickAdd
      target={epic.name}
      layout={layout}
      onClose={onClose}
      onCreate={({ summary, ...draft }) =>
        createTask(summary, null, {
          ...draft,
          spaceId: epic.spaceId,
          sectionId: epic.sectionId,
          epicId: epic.id,
        })
      }
    />
  );
}

function EpicProgress({ done, total }: { done: number; total: number }) {
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  return (
    <div className="mt-2.5 flex items-center gap-3">
      <div className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-surface">
        <div
          className="h-full rounded-full bg-[#8fe0a8] transition-[width] duration-slow ease-out-soft"
          style={{ width: `${percent}%` }}
        />
      </div>
      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
        {done} of {total}
      </span>
    </div>
  );
}

interface EpicRowsProps {
  rows: EpicColumn[];
  spaceId: string;
  /** Cards on the board, rows in the list. */
  layout: "card" | "row";
}

interface EpicRowProps extends Omit<EpicRowsProps, "rows"> {
  row: EpicColumn;
}

interface EpicQuickAddProps {
  epic: Epic;
  layout: "card" | "row";
  onClose: () => void;
}
