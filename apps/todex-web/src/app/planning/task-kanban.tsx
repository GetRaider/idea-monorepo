"use client";

import type { ReactNode } from "react";
import { useDndContext } from "@dnd-kit/core";
import { TaskStatus } from "@repo/api/todex";
import type { Task, TaskCalendarPreview } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { ChevronsLeftIcon, PlayIcon } from "@components/icons";

import { BoardColumn } from "./board-column";
import { useBoardPreferences } from "./board-preferences-provider";
import { EpicRows } from "./epic-row";
import { TaskCard } from "./task-card";
import { useTasks } from "./tasks-provider";
import { UpcomingRepeat } from "./upcoming-repeat";
import { BoardDropZone, StatusGlyph } from "./task-board.ui";
import { isOwnPlace, useBoardDrag } from "./task-drag";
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
  spaceNameById,
  showBoardName,
  quickAdd,
  upcoming = [],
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
  spaceNameById: Map<string, string>;
  showBoardName: boolean;
  /** Shown at the top of To Do. */
  quickAdd?: ReactNode;
  /** Listed in To Do, under the quick add. */
  upcoming?: TaskCalendarPreview[];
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
  const drag = useBoardDrag();
  const { collapsedColumns, toggleColumnCollapsed } = useBoardPreferences();

  return (
    <div
      data-task-surface=""
      className={cn(
        "grid grid-cols-1 gap-4 md:grid-cols-2 lg:flex lg:overflow-x-auto",
        layout === "fill" ? "min-h-0 flex-1" : "shrink-0",
      )}
      onClick={(event) => {
        if (!(event.target instanceof Element)) return;
        // Menus and dialogs of a task bubble here from outside the board.
        if (!event.currentTarget.contains(event.target)) return;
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
        const count =
          nodes.length +
          (epicColumns?.[status].epics.length ?? 0) +
          (status === TaskStatus.TODO ? upcoming.length : 0);
        const emptyHint =
          showEmptyHint &&
          !isDragging &&
          status === TaskStatus.IN_PROGRESS &&
          count === 0 ? (
            <InProgressHint />
          ) : null;
        return (
          <BoardColumn
            key={status}
            status={status}
            count={count}
            spaceId={spaceId}
            collapsed={collapsedColumns.includes(status)}
            onExpand={() => toggleColumnCollapsed(status)}
          >
            <section
              className={cn(
                "flex min-w-0 flex-1 flex-col rounded-2xl border border-[#1c1c1f] bg-[#0b0b0d] bg-[linear-gradient(rgba(255,255,255,0.027),transparent_140px)] px-1.5 pb-1.5",
                layout === "fill" && "max-h-full min-h-0",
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
              {status === TaskStatus.TODO
                ? upcoming.map((repeat) => (
                    <UpcomingRepeat
                      key={repeat.occurrenceKey + repeat.seriesId}
                      repeat={repeat}
                      layout="card"
                    />
                  ))
                : null}
              <div
                className={cn(
                  "flex flex-col",
                  layout === "fill" && "min-h-0 flex-1 overflow-auto",
                )}
              >
                {spaceId && epicColumns ? (
                  <EpicRows
                    rows={epicColumns[status].epics}
                    spaceId={spaceId}
                    layout="card"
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
                            ownPlace={isOwnPlace(drag, nodes, index)}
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
                        ownPlace={isOwnPlace(drag, nodes, nodes.length)}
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
          </BoardColumn>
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
