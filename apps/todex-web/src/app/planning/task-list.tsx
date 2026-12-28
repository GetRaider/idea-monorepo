"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  cn,
} from "@repo/ui";
import { TaskStatus } from "@repo/api/todex";
import type { Task } from "@repo/api/todex";

import { EmptyCard } from "@components/empty-state";
import { Button } from "@components/ui";
import {
  KanbanIcon,
  ChevronIcon,
  FilterIcon,
  PlayIcon,
  RowsIcon,
  SearchIcon,
} from "@components/icons";

import { staleContentClassName } from "@lib/stale-content";
import { withViewTransition } from "@lib/view-transition";
import { todexClient } from "@/lib/todex-client";

import {
  boardCollisionDetection,
  dropStatus,
  resolveTaskDrops,
  type BoardDropData,
  type CombinedSection,
} from "./task-board-dnd";
import { BoardDropZone, StatusGlyph } from "./task-board.ui";
import { TaskBulkBar, TaskBulkBarSpacer } from "./task-bulk-bar";
import { useBoardPreferences } from "./board-preferences-provider";
import type { BoardViewMode, TaskGroupBy } from "./task-board-preferences";
import { BoardAxes, StageNameProvider, useBoardAxes } from "./board-axes";
import { EpicRows } from "./epic-row";
import { SubtaskTreeProvider, useSubtaskTree } from "./subtask-draft";
import {
  BoardDragContext,
  DragPreview,
  IDLE_DRAG,
  isOwnPlace,
  startBoardDrag,
  useBoardDrag,
} from "./task-drag";
import { TaskKanban } from "./task-kanban";
import {
  DEFAULT_TASK_FILTERS,
  filterTaskGroups,
  hasActiveTaskFilters,
} from "./task-filters";
import { QuickAddButton, TaskQuickAdd } from "./task-quick-add";
import { TaskTree } from "./task-tree";
import { TaskToolbar } from "./task-toolbar";
import {
  STATUS_LABEL,
  STATUS_ORDER,
  columnsWithEpics,
  filterStatusGroups,
  openTaskCountBySection,
  sortGroupsByListSort,
  sortNestedTasks,
  type EpicColumn,
  type ListSortState,
  type NestedTask,
} from "./task-helpers";
import { SpaceHeader } from "./space-header";
import { SpaceNewMenu } from "./space-new-menu";
import { orderedTaskIds } from "./task-selection";
import { useTasks } from "./tasks-provider";
import { useUpdateEpic } from "./use-update-epic";
import { useTaskShortcuts } from "./use-task-shortcuts";
import { pageCanvasClassName } from "@/components/shell";
import { SegmentedControl } from "@/components/segmented-control";

export function TaskList() {
  const {
    state: { groups, selectedBoard, boards, search, tasks, selectedTaskIds },
    actions: { createTask, updateTask, moveTask },
    meta: { isTasksStale },
  } = useTasks();
  const updateEpic = useUpdateEpic();
  const [drag, setDrag] = useState(IDLE_DRAG);
  const [areaFilter, setAreaFilter] = useState<string | null>(null);
  const [isAddingTask, setIsAddingTask] = useState(false);
  const boardDetail = useBoardAxes(selectedBoard?.id ?? null);
  const spaceSections = boardDetail.data?.sections ?? [];
  const selectedAreaId =
    spaceSections.find((area) => area.id === areaFilter)?.id ??
    spaceSections.find((area) => area.isDefault)?.id ??
    null;
  const {
    viewMode,
    groupBy,
    listSort,
    filters,
    showEpics,
    setViewMode,
    setFilters,
  } = useBoardPreferences();
  const surfaceRef = useRef<HTMLElement>(null);
  const subtaskTree = useSubtaskTree();
  useTaskShortcuts(surfaceRef, subtaskTree.startSubtask);
  const sensors = useSensors(
    useSensor(BoardPointerSensor, { activationConstraint: { distance: 8 } }),
  );
  const spaceNameById = new Map(boards.map((board) => [board.id, board.name]));
  const visibleGroups = useMemo(() => {
    if (!selectedAreaId) {
      return {
        [TaskStatus.TODO]: [],
        [TaskStatus.IN_PROGRESS]: [],
        [TaskStatus.DONE]: [],
        [TaskStatus.CANCELLED]: [],
      };
    }
    return filterStatusGroups(groups, selectedAreaId);
  }, [groups, selectedAreaId]);
  const filtersActive = hasActiveTaskFilters(filters);
  const sortedGroups = useMemo(
    () =>
      sortGroupsByListSort(
        filterTaskGroups(visibleGroups, filters, new Date()),
        listSort,
      ),
    [filters, listSort, visibleGroups],
  );
  const spaceId = selectedBoard?.id;
  const epicsQuery = useQuery({
    queryKey: ["epics", spaceId],
    queryFn: () => todexClient.epics.list(spaceId ?? ""),
    enabled: Boolean(spaceId),
    placeholderData: keepPreviousData,
  });
  const epicColumns = useMemo(() => {
    if (!spaceId) return null;
    const roots = STATUS_ORDER.flatMap((status) => sortedGroups[status] ?? []);
    const sectionEpics = (epicsQuery.data ?? []).filter(
      (epic) =>
        epic.sectionId === selectedAreaId &&
        (!filtersActive || roots.some((task) => task.epicId === epic.id)),
    );
    return columnsWithEpics(roots, sectionEpics, showEpics, listSort);
  }, [
    epicsQuery.data,
    filtersActive,
    listSort,
    selectedAreaId,
    showEpics,
    sortedGroups,
    spaceId,
  ]);
  const columnTasks = epicColumns
    ? {
        [TaskStatus.TODO]: epicColumns[TaskStatus.TODO].tasks,
        [TaskStatus.IN_PROGRESS]: epicColumns[TaskStatus.IN_PROGRESS].tasks,
        [TaskStatus.DONE]: epicColumns[TaskStatus.DONE].tasks,
        [TaskStatus.CANCELLED]: epicColumns[TaskStatus.CANCELLED].tasks,
      }
    : sortedGroups;
  const reorderEnabled = !search.trim() && !listSort.enabled && !filtersActive;
  const showEmptyHint = !filtersActive && !search.trim();

  const handleDragStart = (event: DragStartEvent) => {
    const surface = surfaceRef.current;
    if (!surface) return;
    const activeId = String(event.active.id);
    if (activeId.startsWith("epic:")) {
      const card = surface.querySelector<HTMLElement>(
        `[data-epic-id="${CSS.escape(activeId.slice("epic:".length))}"]`,
      );
      if (card) setDrag(startBoardDrag([], [card]));
      return;
    }
    const rootIds = new Set(
      tasks.filter((task) => !task.parentTaskId).map((task) => task.id),
    );
    const taskIds = selectedTaskIds.has(activeId)
      ? orderedTaskIds(surface).filter(
          (taskId) => selectedTaskIds.has(taskId) && rootIds.has(taskId),
        )
      : [activeId];
    const elements = [
      activeId,
      ...taskIds.filter((taskId) => taskId !== activeId),
    ].flatMap((taskId) => {
      const element = surface.querySelector<HTMLElement>(
        `[data-task-id="${CSS.escape(taskId)}"]`,
      );
      return element ? [element] : [];
    });
    setDrag(startBoardDrag(taskIds, elements));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setDrag(IDLE_DRAG);
    const drop = event.over?.data.current as BoardDropData | undefined;
    if (!drop || drop.type !== "reorder") return;
    const activeId = String(event.active.id);
    if (activeId.startsWith("epic:")) {
      const epicId = activeId.slice("epic:".length);
      const epic = epicsQuery.data?.find((item) => item.id === epicId);
      if (!epic) return;
      const status = dropStatus(epic.status, drop);
      if (epic.status === status) return;
      updateEpic.mutate({ epicId, body: { status } });
      return;
    }
    const dragged = drag.taskIds.flatMap(
      (taskId) =>
        tasks.find((task) => task.id === taskId && !task.parentTaskId) ?? [],
    );
    if (drop.kind === "epic") {
      const { epicId } = drop;
      if (!epicId) return;
      for (const task of dragged) {
        if (task.epicId === epicId) continue;
        updateTask(task.id, { epicId }, { quiet: true });
      }
      return;
    }
    const moves = resolveTaskDrops({
      tasks: dragged,
      drop,
      columns: columnTasks,
      reorderEnabled,
    });
    if (moves.length === 0) return;
    withViewTransition(() => {
      for (const { taskId, ...move } of moves) moveTask(taskId, move);
    });
  };

  const hasVisibleTasks = epicColumns
    ? STATUS_ORDER.some(
        (status) =>
          epicColumns[status].epics.length > 0 ||
          epicColumns[status].tasks.length > 0,
      )
    : STATUS_ORDER.some((status) => (sortedGroups[status] ?? []).length > 0);

  useEffect(() => {
    setAreaFilter(null);
    setIsAddingTask(false);
  }, [selectedBoard?.id]);

  function renderQuickAdd() {
    if (!isAddingTask) return null;
    return (
      <TaskQuickAdd
        key={spaceId}
        target={STATUS_LABEL[TaskStatus.TODO]}
        layout={viewMode === "kanban" ? "card" : "row"}
        onClose={() => setIsAddingTask(false)}
        onCreate={({ summary, ...draft }) =>
          createTask(summary, null, {
            ...draft,
            spaceId,
            sectionId: selectedAreaId ?? undefined,
          })
        }
      />
    );
  }

  function renderBoardSurface() {
    if (viewMode === "kanban") {
      return (
        <TaskKanban
          groups={columnTasks}
          epicColumns={epicColumns}
          spaceId={spaceId}
          spaceNameById={spaceNameById}
          showBoardName={false}
          reorderEnabled={reorderEnabled}
          quickAdd={renderQuickAdd()}
          onAddTask={() => setIsAddingTask(true)}
          showEmptyHint={showEmptyHint}
        />
      );
    }
    return (
      <div className="flex flex-col gap-3">
        <ListSections
          groupBy={groupBy}
          groups={sortedGroups}
          epicColumns={epicColumns}
          listSort={listSort}
          spaceNameById={spaceNameById}
          showBoardName={false}
          spaceId={spaceId}
          quickAdd={renderQuickAdd()}
          onAddTask={() => setIsAddingTask(true)}
          showEmptyHint={showEmptyHint}
          reorderEnabled={reorderEnabled}
        />
      </div>
    );
  }

  const stageBoardIds = useMemo(
    () => [...new Set(tasks.map((task) => task.spaceId))],
    [tasks],
  );
  const viewSwitch = (
    <ViewModeSwitch
      viewMode={viewMode}
      onViewModeChange={(next) => withViewTransition(() => setViewMode(next))}
    />
  );

  return (
    <StageNameProvider spaceIds={stageBoardIds}>
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <section
          ref={surfaceRef}
          className={cn(
            "flex min-h-0 min-w-0 flex-1 flex-col overflow-auto",
            pageCanvasClassName,
            (isTasksStale || epicsQuery.isPlaceholderData) &&
              staleContentClassName,
          )}
        >
          {selectedBoard ? (
            <SpaceHeader
              space={selectedBoard}
              actions={
                <>
                  {viewSwitch}
                  <SpaceNewMenu
                    space={selectedBoard}
                    sectionId={selectedAreaId}
                    onSectionCreated={setAreaFilter}
                  />
                </>
              }
            >
              <TaskToolbar
                spaceId={selectedBoard.id}
                sections={
                  <BoardAxes
                    spaceId={selectedBoard.id}
                    sectionId={selectedAreaId}
                    openTaskCounts={openTaskCountBySection(tasks)}
                    onAreaId={setAreaFilter}
                  />
                }
              />
            </SpaceHeader>
          ) : null}
          {filtersActive && !hasVisibleTasks ? (
            <EmptyCard
              icon={FilterIcon}
              title="No matching tasks"
              text="No tasks match these filters."
            >
              <Button
                variant="secondary"
                onClick={() => setFilters(DEFAULT_TASK_FILTERS)}
              >
                Clear filters
              </Button>
            </EmptyCard>
          ) : search.trim() && !hasVisibleTasks ? (
            <EmptyCard
              icon={SearchIcon}
              title="No matching tasks"
              text={`No tasks match “${search.trim()}”.`}
            />
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={boardCollisionDetection}
              measuring={{
                droppable: {
                  strategy: MeasuringStrategy.Always,
                  frequency: REMEASURE_MS,
                },
              }}
              autoScroll={{ threshold: { x: 0, y: 0.15 } }}
              onDragStart={handleDragStart}
              onDragCancel={() => setDrag(IDLE_DRAG)}
              onDragEnd={handleDragEnd}
            >
              <BoardDragContext.Provider value={drag}>
                <SubtaskTreeProvider tree={subtaskTree}>
                  {renderBoardSurface()}
                </SubtaskTreeProvider>
              </BoardDragContext.Provider>
              <DragOverlay dropAnimation={null}>
                {drag.previews.length > 0 ? <DragPreview drag={drag} /> : null}
              </DragOverlay>
            </DndContext>
          )}
          <TaskBulkBarSpacer />
        </section>
        <TaskBulkBar />
      </div>
    </StageNameProvider>
  );
}

function ListSections({
  groupBy,
  groups,
  epicColumns,
  listSort,
  spaceNameById,
  showBoardName,
  spaceId,
  quickAdd,
  onAddTask,
  showEmptyHint,
  reorderEnabled,
}: {
  groupBy: TaskGroupBy;
  groups: Record<Task["status"], NestedTask[]>;
  epicColumns?: Record<
    Task["status"],
    { epics: EpicColumn[]; tasks: NestedTask[] }
  > | null;
  listSort: ListSortState;
  spaceNameById: Map<string, string>;
  showBoardName: boolean;
  spaceId?: string;
  quickAdd?: ReactNode;
  onAddTask: () => void;
  showEmptyHint: boolean;
  reorderEnabled: boolean;
}) {
  const sections = (
    groupBy === "openClosed" ? OPEN_CLOSED_SECTIONS : STATUS_SECTIONS
  ).map(({ statuses, ...section }) => ({
    ...section,
    nodes: sortNestedTasks(
      statuses.flatMap((status) =>
        epicColumns ? epicColumns[status].tasks : groups[status],
      ),
      listSort,
    ),
    epics: statuses.flatMap((status) =>
      epicColumns ? epicColumns[status].epics : [],
    ),
  }));

  const {
    actions: { clearTaskSelection },
  } = useTasks();

  return (
    <div
      data-task-surface=""
      className="flex flex-col gap-3"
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
      {sections.map((section) => (
        <ListSection
          key={section.key}
          label={section.label}
          status={section.status}
          nodes={section.nodes}
          epics={section.epics}
          defaultOpen={
            section.status !== TaskStatus.DONE &&
            section.status !== TaskStatus.CANCELLED
          }
          spaceNameById={spaceNameById}
          showBoardName={showBoardName}
          spaceId={spaceId}
          quickAdd={section.status === TaskStatus.TODO ? quickAdd : undefined}
          onAddTask={section.status === TaskStatus.TODO ? onAddTask : undefined}
          showEmptyHint={showEmptyHint}
          reorderEnabled={reorderEnabled && section.combined !== "closed"}
          combined={section.combined}
        />
      ))}
    </div>
  );
}

function ListSection({
  label,
  status,
  nodes,
  epics = [],
  defaultOpen,
  spaceNameById,
  showBoardName,
  spaceId,
  quickAdd,
  onAddTask,
  showEmptyHint,
  reorderEnabled,
  combined,
}: {
  label: string;
  status: Task["status"];
  nodes: NestedTask[];
  epics?: EpicColumn[];
  defaultOpen: boolean;
  spaceNameById: Map<string, string>;
  showBoardName: boolean;
  spaceId?: string;
  quickAdd?: ReactNode;
  /** Opens the quick add; left out where tasks are not added. */
  onAddTask?: () => void;
  showEmptyHint: boolean;
  reorderEnabled: boolean;
  combined?: CombinedSection;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const drag = useBoardDrag();
  const rowSpaceNames = showBoardName ? spaceNameById : undefined;
  const emptyHint =
    showEmptyHint && status === TaskStatus.IN_PROGRESS ? (
      <p className="flex min-h-12 items-center gap-2.5 px-4 text-[13px] text-[#6f6f76]">
        <PlayIcon size={14} className="shrink-0 text-[#ffd60a]/60" />
        Nothing in progress. Start a task in Execution or change its status.
      </p>
    ) : (
      <p className="flex min-h-12 items-center px-4 text-[13px] text-[#6f6f76]">
        No tasks
      </p>
    );
  const trigger = (
    <CollapsibleTrigger className="group/section flex min-h-[46px] w-full items-center gap-2 rounded-t-2xl px-4 text-[15px] font-semibold leading-none">
      {combined ? null : <StatusGlyph status={status} />}
      <span>{label}</span>
      <span className="text-[13px] font-normal tabular-nums text-[#6f6f76]">
        {nodes.length + epics.length}
      </span>
      <ChevronIcon
        size={12}
        className={cn(
          "ml-auto text-[#6f6f76] transition-transform duration-base ease-out-soft group-hover/section:text-foreground motion-reduce:transition-none",
          open && "rotate-90",
        )}
      />
    </CollapsibleTrigger>
  );
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <section
        className={cn(
          "shrink-0 rounded-2xl border border-[#1c1c1f] bg-[#0b0b0d] px-1.5 transition-[padding] duration-base",
          (open || quickAdd) && "pb-1.5",
        )}
      >
        <BoardDropZone
          kind="column"
          status={status}
          index={reorderEnabled ? nodes.length : null}
          spaceId={spaceId}
          combined={combined}
          disabled={open}
        >
          <div className="relative">
            {trigger}
            {onAddTask ? (
              <QuickAddButton
                target={label}
                className="absolute right-9 top-1/2 -translate-y-1/2"
                onClick={onAddTask}
              />
            ) : null}
          </div>
        </BoardDropZone>
        <div
          className={cn(
            "overflow-hidden rounded-[10px] border transition-colors duration-base",
            open || quickAdd
              ? "border-[#222226] bg-[#141416]"
              : "border-transparent",
          )}
        >
          {quickAdd}
          <CollapsibleContent>
            {spaceId && epics.length > 0 ? (
              <div className="border-b border-[#222226] px-1.5 pt-1.5">
                <EpicRows rows={epics} spaceId={spaceId} layout="row" />
              </div>
            ) : null}
            {reorderEnabled ? (
              nodes.length === 0 && epics.length === 0 ? (
                <BoardDropZone
                  kind="empty"
                  status={status}
                  index={0}
                  spaceId={spaceId}
                  combined={combined}
                  compact
                >
                  {emptyHint}
                </BoardDropZone>
              ) : (
                <div className="-mb-px">
                  {nodes.map((node, index) => (
                    <div key={node.id}>
                      <BoardDropZone
                        kind="gap"
                        status={status}
                        index={index}
                        spaceId={spaceId}
                        combined={combined}
                        ownPlace={isOwnPlace(drag, nodes, index)}
                        compact
                      />
                      <BoardDropZone
                        kind="card"
                        status={status}
                        index={index}
                        spaceId={spaceId}
                        combined={combined}
                      >
                        <TaskTree
                          nodes={[node]}
                          spaceNameById={rowSpaceNames}
                          spaceId={spaceId}
                        />
                      </BoardDropZone>
                    </div>
                  ))}
                  <BoardDropZone
                    kind="fill"
                    status={status}
                    index={nodes.length}
                    spaceId={spaceId}
                    combined={combined}
                    ownPlace={isOwnPlace(drag, nodes, nodes.length)}
                    compact
                  />
                </div>
              )
            ) : nodes.length === 0 && epics.length === 0 ? (
              <BoardDropZone
                kind="empty"
                status={status}
                index={null}
                spaceId={spaceId}
                combined={combined}
                compact
              >
                {emptyHint}
              </BoardDropZone>
            ) : (
              <div className="-mb-px">
                <TaskTree
                  nodes={nodes}
                  spaceNameById={rowSpaceNames}
                  spaceId={spaceId}
                  drop={{ status, combined }}
                />
              </div>
            )}
          </CollapsibleContent>
        </div>
      </section>
    </Collapsible>
  );
}

function ViewModeSwitch({
  viewMode,
  onViewModeChange,
}: {
  viewMode: BoardViewMode;
  onViewModeChange: (next: BoardViewMode) => void;
}) {
  return (
    <SegmentedControl
      label="View"
      value={viewMode}
      onChange={onViewModeChange}
      options={[
        { value: "kanban", label: "Board", icon: <KanbanIcon size={14} /> },
        { value: "list", label: "List", icon: <RowsIcon size={14} /> },
      ]}
    />
  );
}

/** Zones move while a placeholder opens, and the pointer may stand still. */
const REMEASURE_MS = 50;

class BoardPointerSensor extends PointerSensor {
  static activators = [
    {
      eventName: "onPointerDown" as const,
      handler: ({ nativeEvent }: { nativeEvent: PointerEvent }) => {
        if (!nativeEvent.isPrimary || nativeEvent.button !== 0) return false;
        if (
          nativeEvent.shiftKey ||
          nativeEvent.metaKey ||
          nativeEvent.ctrlKey
        ) {
          return false;
        }
        const target = nativeEvent.target;
        if (
          target instanceof Element &&
          target.closest(
            "input, textarea, select, option, a, [contenteditable='true'], [data-no-dnd]",
          )
        ) {
          return false;
        }
        return true;
      },
    },
  ];
}

const STATUS_SECTIONS: ListSectionConfig[] = STATUS_ORDER.map((status) => ({
  key: status,
  label: STATUS_LABEL[status],
  status,
  statuses: [status],
}));

const OPEN_CLOSED_SECTIONS: ListSectionConfig[] = [
  {
    key: "open",
    label: "Tasks",
    status: TaskStatus.TODO,
    statuses: [TaskStatus.TODO, TaskStatus.IN_PROGRESS],
    combined: "open",
  },
  {
    key: "closed",
    label: "Done & Cancelled",
    status: TaskStatus.DONE,
    statuses: [TaskStatus.DONE, TaskStatus.CANCELLED],
    combined: "closed",
  },
];

interface ListSectionConfig {
  key: string;
  label: string;
  /** Status a task gets when it is dropped into the section. */
  status: Task["status"];
  statuses: Task["status"][];
  combined?: CombinedSection;
}
