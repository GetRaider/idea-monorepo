"use client";

import type { CSSProperties, ReactNode } from "react";
import { useDndContext } from "@dnd-kit/core";
import { TaskStatus } from "@repo/api/todex";
import type { Task } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { ChevronsLeftIcon, PlayIcon } from "@components/icons";

import { useBoardPreferences } from "./board-preferences-provider";
import { EpicRows } from "./epic-row";
import { TaskCard } from "./task-card";
import { useTasks } from "./tasks-provider";
import { BoardDropZone, StatusGlyph } from "./task-board.ui";
import {
  STATUS_LABEL,
  STATUS_ORDER,
  isClosedStatus,
  type EpicColumn,
  type NestedTask,
} from "./task-helpers";

export function TaskKanban({
  groups,
  epicColumns,
  spaceName,
  spaceNameById,
  showBoardName,
  quickAdd,
  showEmptyHint,
  reorderEnabled,
  spaceId,
  layout = "fill",
}: {
  groups: Record<Task["status"], NestedTask[]>;
  epicColumns?: Record<
    Task["status"],
    { epics: EpicColumn[]; tasks: NestedTask[] }
  > | null;
  spaceName?: string;
  spaceNameById: Map<string, string>;
  showBoardName: boolean;
  /** Shown at the top of To Do. */
  quickAdd?: ReactNode;
  /** Off when a filter or search can be what empties the column. */
  showEmptyHint: boolean;
  reorderEnabled: boolean;
  spaceId?: string;
  layout?: "fill" | "stack";
}) {
  const {
    actions: { clearTaskSelection },
  } = useTasks();
  const isDragging = useDndContext().active != null;
  const { collapsedColumns, toggleColumnCollapsed } = useBoardPreferences();
  const columnTemplate = STATUS_ORDER.map((status) =>
    collapsedColumns.includes(status) ? "46px" : "minmax(220px,1fr)",
  ).join(" ");

  return (
    <div
      data-task-surface=""
      className={cn(
        "grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-[var(--board-columns)] lg:overflow-x-auto",
        layout === "fill" ? "min-h-0 flex-1" : "shrink-0",
      )}
      style={{ "--board-columns": columnTemplate } as CSSProperties}
      onClick={(event) => {
        if (!(event.target instanceof Element)) return;
        if (
          event.target.closest(
            "[data-task-id], input, textarea, button, a, [contenteditable='true']",
          )
        ) {
          return;
        }
        clearTaskSelection();
      }}
    >
      {STATUS_ORDER.map((status) => {
        const nodes = groups[status] ?? [];
        const count = nodes.length + (epicColumns?.[status].epics.length ?? 0);
        if (collapsedColumns.includes(status)) {
          return (
            <BoardDropZone
              key={status}
              kind="column"
              status={status}
              index={null}
              spaceId={spaceId}
            >
              <button
                type="button"
                aria-label={`Expand ${STATUS_LABEL[status]}, ${count}`}
                title={`Expand ${STATUS_LABEL[status]}`}
                className="flex w-full items-center gap-2.5 rounded-2xl border border-[#1c1c1f] bg-[#0b0b0d] px-3 py-3.5 text-[13px] font-semibold text-muted-foreground transition-colors hover:border-[#2e2e32] hover:text-foreground lg:min-h-[190px] lg:flex-col lg:px-0"
                onClick={() => toggleColumnCollapsed(status)}
              >
                <StatusGlyph status={status} />
                <span className="lg:[writing-mode:vertical-rl]">
                  {STATUS_LABEL[status]}
                </span>
                <span className="ml-auto text-xs font-normal tabular-nums text-[#6f6f76] lg:ml-0 lg:mt-auto">
                  {count}
                </span>
              </button>
            </BoardDropZone>
          );
        }
        const emptyHint =
          showEmptyHint && status === TaskStatus.IN_PROGRESS && count === 0 ? (
            <InProgressHint />
          ) : null;
        return (
          <section
            key={status}
            className={cn(
              "flex min-w-0 flex-col rounded-2xl border border-[#1c1c1f] bg-[#0b0b0d] bg-[linear-gradient(rgba(255,255,255,0.027),transparent_140px)] px-1.5 pb-1.5",
              layout === "fill" && "max-h-full min-h-0",
              isDragging ? "self-stretch" : "self-start",
            )}
          >
            <div className="flex h-[46px] shrink-0 items-center gap-2 px-4 text-[15px] font-semibold">
              <StatusGlyph status={status} />
              <h2>{STATUS_LABEL[status]}</h2>
              <span className="text-[13px] font-normal tabular-nums text-[#6f6f76]">
                {count}
              </span>
              {isClosedStatus(status) ? (
                <button
                  type="button"
                  aria-label={`Collapse ${STATUS_LABEL[status]}`}
                  title={`Collapse ${STATUS_LABEL[status]}`}
                  className="ml-auto grid size-6 place-items-center rounded-md text-muted-foreground hover:bg-surface hover:text-foreground"
                  onClick={() => toggleColumnCollapsed(status)}
                >
                  <ChevronsLeftIcon size={14} />
                </button>
              ) : null}
            </div>
            {status === TaskStatus.TODO && quickAdd ? (
              <div className="mb-1.5">{quickAdd}</div>
            ) : null}
            <div
              className={cn(
                "flex flex-col",
                layout === "fill" && "min-h-0 flex-1 overflow-auto",
              )}
            >
              {spaceId && spaceName && epicColumns ? (
                <EpicRows
                  rows={epicColumns[status].epics}
                  spaceName={spaceName}
                  spaceId={spaceId}
                />
              ) : null}
              {reorderEnabled ? (
                nodes.length === 0 ? (
                  <BoardDropZone
                    kind="empty"
                    status={status}
                    index={0}
                    spaceId={spaceId}
                  >
                    {emptyHint}
                  </BoardDropZone>
                ) : (
                  <>
                    {nodes.map((node, index) => (
                      <div key={node.id}>
                        <BoardDropZone
                          kind="gap"
                          status={status}
                          index={index}
                          spaceId={spaceId}
                          className={cn(index === 0 && !isDragging && "h-0")}
                        />
                        <BoardDropZone
                          kind="card"
                          status={status}
                          index={index}
                          spaceId={spaceId}
                        >
                          <TaskCard
                            node={node}
                            spaceName={
                              showBoardName
                                ? spaceNameById.get(node.spaceId)
                                : undefined
                            }
                          />
                        </BoardDropZone>
                      </div>
                    ))}
                    <BoardDropZone
                      kind="fill"
                      status={status}
                      index={nodes.length}
                      spaceId={spaceId}
                    />
                  </>
                )
              ) : (
                <BoardDropZone
                  kind="column"
                  status={status}
                  index={null}
                  spaceId={spaceId}
                  className="flex min-h-9 flex-1 flex-col gap-1.5"
                >
                  {emptyHint}
                  {nodes.map((node) => (
                    <TaskCard
                      key={node.id}
                      node={node}
                      spaceName={
                        showBoardName
                          ? spaceNameById.get(node.spaceId)
                          : undefined
                      }
                    />
                  ))}
                </BoardDropZone>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function InProgressHint() {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-xl border border-dashed border-[#26262b] px-3 py-7 text-center text-[12.5px] leading-normal text-[#6f6f76]">
      <PlayIcon size={16} className="text-[#ffd60a]/60" />
      <b className="text-[13px] font-semibold text-muted-foreground">
        Nothing in progress
      </b>
      <span>Move a task here or start one in Execution.</span>
    </div>
  );
}
