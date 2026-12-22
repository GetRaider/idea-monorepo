"use client";

import type { CSSProperties, ReactNode } from "react";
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
  allowEpicTasks = true,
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
  allowEpicTasks?: boolean;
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
                className="flex w-full items-center gap-2.5 rounded-lg border border-border bg-panel px-3 py-3.5 text-[13px] font-semibold text-muted-foreground transition-colors hover:border-[#2e2e32] hover:text-foreground lg:h-full lg:max-h-72 lg:min-h-48 lg:flex-col lg:px-0"
                onClick={() => toggleColumnCollapsed(status)}
              >
                <StatusGlyph status={status} />
                <span className="lg:[writing-mode:vertical-rl]">
                  {STATUS_LABEL[status]}
                </span>
                <span className="text-xs font-normal tabular-nums">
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
              "flex min-w-0 flex-col rounded-lg border border-border bg-panel p-2",
              layout === "fill" && "min-h-0",
            )}
          >
            <div className="mb-2 flex items-center gap-2 px-1 py-1 text-sm font-semibold">
              <StatusGlyph status={status} />
              <h2>{STATUS_LABEL[status]}</h2>
              <span className="text-muted-foreground">{count}</span>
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
              <div className="mb-2">{quickAdd}</div>
            ) : null}
            <div
              className={cn(
                "flex min-h-24 flex-col",
                layout === "fill" && "min-h-0 flex-1 overflow-auto",
              )}
            >
              {spaceId && spaceName && epicColumns ? (
                <EpicRows
                  rows={epicColumns[status].epics}
                  spaceName={spaceName}
                  spaceId={spaceId}
                  allowTasks={allowEpicTasks}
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
                  className="flex min-h-24 flex-1 flex-col gap-1"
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
