"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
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
import type { Task, TaskCalendarPreview } from "@repo/api/todex";

import { EmptyCard } from "@components/empty-state";
import { Button } from "@components/ui";
import {
  KanbanIcon,
  ChevronIcon,
  FilterIcon,
  LayersIcon,
  PlayIcon,
  RowsIcon,
  SearchIcon,
  SunIcon,
} from "@components/icons";
import { NewButton } from "@components/new-button";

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
import {
  CountersScheduleBlock,
  useScheduledCounters,
} from "./counters/counters-schedule-block";
import {
  useCollapsedScheduleBoards,
  useScheduleCounterPreferences,
  type BoardViewMode,
  type TaskGroupBy,
} from "./task-board-preferences";
import { ScheduleBoards } from "./schedule-boards";
import { BoardAxes, StageNameProvider, useBoardAxes } from "./board-axes";
import { EpicRows } from "./epic-row";
import {
  SubtaskDraftInput,
  SubtaskTreeProvider,
  useSubtaskTree,
  useSubtasksOf,
} from "./subtask-draft";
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
import { TaskQuickAdd } from "./task-quick-add";
import { TaskRow } from "./task-row";
import { TaskToolbar } from "./task-toolbar";
import {
  STATUS_LABEL,
  STATUS_ORDER,
  columnsWithEpics,
  filterStatusGroups,
  localDayScheduleQuery,
  openTaskCountBySection,
  scheduleBoards,
  sortGroupsByListSort,
  sortNestedTasks,
  type EpicColumn,
  type ListSortState,
  type NestedTask,
} from "./task-helpers";
import { SpaceHeader } from "./space-header";
import { SpaceNewMenu } from "./space-new-menu";
import { orderedTaskIds } from "./task-selection";
import { useSpaceDialogs } from "./space-dialogs";
import { upcomingRepeatsQueryOptions, useTasks } from "./tasks-provider";
import { UpcomingRepeat } from "./upcoming-repeat";
import { useUpdateEpic } from "./use-update-epic";
import { useTaskShortcuts } from "./use-task-shortcuts";
import { PageHeader, pageCanvasClassName } from "@/components/shell";
import { SegmentedControl } from "@/components/segmented-control";

export function TaskList() {
  const {
    state: {
      groups,
      createBoardId,
      view,
      selectedBoard,
      boards,
      search,
      tasks,
      selectedTaskIds,
    },
    actions: { createTask, updateTask, moveTask },
    meta: { createInputRef, isTasksStale },
  } = useTasks();
  const { openCreateSpace } = useSpaceDialogs();
  const updateEpic = useUpdateEpic();
  const [drag, setDrag] = useState(IDLE_DRAG);
  const [areaFilter, setAreaFilter] = useState<string | null>(null);
  const boardDetail = useBoardAxes(
    view.kind === "board" ? (selectedBoard?.id ?? null) : null,
  );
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
  const scheduleContextKey =
    view.kind === "schedule" ? `schedule:${view.schedule}` : null;
  const { collapsedBoardIds, toggleBoardCollapsed } =
    useCollapsedScheduleBoards(scheduleContextKey);
  const scheduledCounters = useScheduledCounters(
    view.kind === "schedule" ? view.schedule : null,
  );
  const {
    hiddenCounterIds,
    countersCollapsed,
    toggleCounterVisible,
    toggleCountersCollapsed,
  } = useScheduleCounterPreferences(scheduleContextKey);
  const visibleScheduleCounters = scheduledCounters.counters.filter(
    (counter) => !hiddenCounterIds.has(counter.id),
  );
  const visibleGroups = useMemo(() => {
    if (view.kind !== "board") return groups;
    if (!selectedAreaId) {
      return {
        [TaskStatus.TODO]: [],
        [TaskStatus.IN_PROGRESS]: [],
        [TaskStatus.DONE]: [],
        [TaskStatus.CANCELLED]: [],
      };
    }
    return filterStatusGroups(groups, selectedAreaId);
  }, [groups, selectedAreaId, view.kind]);
  const filtersActive = hasActiveTaskFilters(filters);
  const sortedGroups = useMemo(
    () =>
      sortGroupsByListSort(
        filterTaskGroups(visibleGroups, filters, new Date()),
        listSort,
      ),
    [filters, listSort, visibleGroups],
  );
  const spaceId = view.kind === "board" ? selectedBoard?.id : undefined;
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
  const scheduleDay =
    view.kind === "schedule"
      ? localDayScheduleQuery(view.schedule === "today" ? 0 : 1)
      : null;
  const { data: upcomingRepeats } = useQuery({
    ...upcomingRepeatsQueryOptions(scheduleDay),
    enabled: scheduleDay !== null,
  });
  const scheduleSections = useMemo(() => {
    if (view.kind !== "schedule") return [];
    const roots = STATUS_ORDER.flatMap((status) => groups[status] ?? []);
    const query = search.trim().toLowerCase();
    const upcoming = (upcomingRepeats ?? []).filter((repeat) =>
      repeat.title.toLowerCase().includes(query),
    );
    return scheduleBoards(boards, roots, upcoming).map((section) => ({
      ...section,
      groups: sortGroupsByListSort(
        filterTaskGroups(section.groups, filters, new Date()),
        listSort,
      ),
      // A repeat has no status or priority of its own for a filter to match.
      upcoming: filtersActive ? [] : section.upcoming,
    }));
  }, [
    boards,
    filters,
    filtersActive,
    groups,
    listSort,
    search,
    upcomingRepeats,
    view.kind,
  ]);
  const title =
    view.kind === "schedule" && view.schedule === "tomorrow"
      ? "Tomorrow"
      : "Today";
  const reorderEnabled =
    (view.kind === "board" || view.kind === "schedule") &&
    !search.trim() &&
    !listSort.enabled &&
    !filtersActive;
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
    const fromSpace = dragged.filter(
      (task) => !drop.spaceId || drop.spaceId === task.spaceId,
    );
    if (drop.kind === "epic") {
      const { epicId } = drop;
      if (!epicId) return;
      for (const task of fromSpace) {
        if (task.epicId === epicId) continue;
        updateTask(task.id, { epicId }, { quiet: true });
      }
      return;
    }
    for (const task of dragged) {
      if (fromSpace.includes(task)) continue;
      updateTask(
        task.id,
        { spaceId: drop.spaceId, status: dropStatus(task.status, drop) },
        { quiet: true },
      );
    }
    const moves = resolveTaskDrops({
      tasks: fromSpace,
      drop,
      columns: columnTasks,
      reorderEnabled,
    });
    if (moves.length === 0) return;
    withViewTransition(() => {
      for (const { taskId, ...move } of moves) moveTask(taskId, move);
    });
  };

  const showEmptySchedule =
    view.kind === "schedule" && scheduleSections.length === 0 && !search.trim();
  const isBoard = view.kind === "board";
  const space = isBoard ? selectedBoard : null;
  const hasVisibleTasks = epicColumns
    ? STATUS_ORDER.some(
        (status) =>
          epicColumns[status].epics.length > 0 ||
          epicColumns[status].tasks.length > 0,
      )
    : STATUS_ORDER.some((status) => (sortedGroups[status] ?? []).length > 0) ||
      scheduleSections.some((section) => section.upcoming.length > 0);

  useEffect(() => {
    setAreaFilter(null);
  }, [selectedBoard?.id]);

  function focusQuickAdd() {
    createInputRef.current?.focus();
  }

  function renderQuickAdd(quickAddSpaceId?: string, isFirst = true) {
    return (
      <TaskQuickAdd
        key={quickAddSpaceId}
        target={STATUS_LABEL[TaskStatus.TODO]}
        layout={viewMode === "kanban" ? "card" : "row"}
        defaultWhen={view.kind === "schedule" ? view.schedule : undefined}
        inputRef={isFirst ? createInputRef : undefined}
        onCreate={({ summary, ...draft }) =>
          createTask(summary, null, {
            ...draft,
            spaceId: quickAddSpaceId,
            sectionId: selectedAreaId ?? undefined,
          })
        }
      />
    );
  }

  function renderBoardSurface() {
    if (view.kind === "schedule") {
      return (
        <ScheduleBoards
          sections={scheduleSections}
          collapsedBoardIds={collapsedBoardIds}
          onToggleBoard={toggleBoardCollapsed}
          renderBoard={(section) => {
            const quickAdd = renderQuickAdd(
              section.board.id,
              section.board.id === scheduleSections[0]?.board.id,
            );
            return viewMode === "kanban" ? (
              <TaskKanban
                groups={section.groups}
                spaceNameById={spaceNameById}
                showBoardName={false}
                reorderEnabled={reorderEnabled}
                spaceId={section.board.id}
                layout="stack"
                quickAdd={quickAdd}
                upcoming={section.upcoming}
                showEmptyHint={showEmptyHint}
              />
            ) : (
              <div className="flex flex-col gap-3">
                <ListSections
                  groupBy={groupBy}
                  groups={section.groups}
                  listSort={listSort}
                  spaceNameById={spaceNameById}
                  showBoardName={false}
                  spaceId={section.board.id}
                  quickAdd={quickAdd}
                  upcoming={section.upcoming}
                  showEmptyHint={showEmptyHint}
                  reorderEnabled={reorderEnabled}
                />
              </div>
            );
          }}
        />
      );
    }
    if (viewMode === "kanban") {
      return (
        <TaskKanban
          groups={columnTasks}
          epicColumns={epicColumns}
          spaceId={selectedBoard?.id}
          spaceNameById={spaceNameById}
          showBoardName={false}
          reorderEnabled={reorderEnabled}
          quickAdd={isBoard ? renderQuickAdd(selectedBoard?.id) : undefined}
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
          spaceId={selectedBoard?.id}
          quickAdd={isBoard ? renderQuickAdd(selectedBoard?.id) : undefined}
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
          {space ? (
            <SpaceHeader
              space={space}
              actions={
                <>
                  {viewSwitch}
                  <SpaceNewMenu
                    space={space}
                    sectionId={selectedAreaId}
                    onSectionCreated={setAreaFilter}
                  />
                </>
              }
            >
              <TaskToolbar
                spaceId={space.id}
                sections={
                  <BoardAxes
                    spaceId={space.id}
                    sectionId={selectedAreaId}
                    openTaskCounts={openTaskCountBySection(tasks)}
                    onAreaId={setAreaFilter}
                  />
                }
              />
            </SpaceHeader>
          ) : (
            <PageHeader
              title={title}
              actions={
                <>
                  {viewSwitch}
                  <NewButton
                    onClick={() => {
                      const nextSpaceId = scheduleSections[0]?.board.id;
                      if (!nextSpaceId) return;
                      if (collapsedBoardIds.has(nextSpaceId)) {
                        flushSync(() => toggleBoardCollapsed(nextSpaceId));
                      }
                      focusQuickAdd();
                    }}
                    disabled={!createBoardId}
                  />
                </>
              }
            >
              <TaskToolbar
                showSchedule={isBoard}
                counters={
                  scheduledCounters.enabled
                    ? scheduledCounters.counters.map((counter) => ({
                        id: counter.id,
                        name: counter.name,
                        visible: !hiddenCounterIds.has(counter.id),
                      }))
                    : []
                }
                onToggleCounter={toggleCounterVisible}
              />
            </PageHeader>
          )}
          {view.kind === "schedule" && boards.length === 0 ? (
            <EmptyCard
              icon={LayersIcon}
              title="No Spaces yet"
              text="Tasks live in Spaces. Create the first one to plan your day."
            >
              <Button onClick={() => openCreateSpace()}>New Space</Button>
            </EmptyCard>
          ) : filtersActive && !hasVisibleTasks && !showEmptySchedule ? (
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
          ) : search.trim() && !hasVisibleTasks && !showEmptySchedule ? (
            <EmptyCard
              icon={SearchIcon}
              title="No matching tasks"
              text={`No tasks match “${search.trim()}”.`}
            />
          ) : showEmptySchedule ? (
            <EmptyCard
              icon={SunIcon}
              title="Nothing scheduled"
              text="Give a task this date and it shows up here."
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
          {view.kind === "schedule" ? (
            <CountersScheduleBlock
              counters={visibleScheduleCounters}
              isError={scheduledCounters.isError}
              collapsed={countersCollapsed}
              onToggleCollapsed={toggleCountersCollapsed}
            />
          ) : null}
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
  upcoming,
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
  upcoming?: TaskCalendarPreview[];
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
          upcoming={section.status === TaskStatus.TODO ? upcoming : undefined}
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
  upcoming = [],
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
  upcoming?: TaskCalendarPreview[];
  showEmptyHint: boolean;
  reorderEnabled: boolean;
  combined?: CombinedSection;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const drag = useBoardDrag();
  const emptyHint =
    showEmptyHint && status === TaskStatus.IN_PROGRESS ? (
      <p className="flex min-h-12 items-center gap-2.5 px-4 text-[13px] text-[#6f6f76]">
        <PlayIcon size={14} className="shrink-0 text-[#ffd60a]/60" />
        Nothing in progress. Start a task in Execution or change its status.
      </p>
    ) : upcoming.length > 0 ? null : (
      <p className="flex min-h-12 items-center px-4 text-[13px] text-[#6f6f76]">
        No tasks
      </p>
    );
  const trigger = (
    <CollapsibleTrigger className="group/section flex min-h-[46px] w-full items-center gap-2 rounded-t-2xl px-4 text-[15px] font-semibold leading-none">
      {combined ? null : <StatusGlyph status={status} />}
      <span>{label}</span>
      <span className="text-[13px] font-normal tabular-nums text-[#6f6f76]">
        {nodes.length + epics.length + upcoming.length}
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
          {trigger}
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
            {upcoming.map((repeat) => (
              <UpcomingRepeat
                key={repeat.occurrenceKey + repeat.seriesId}
                repeat={repeat}
                layout="row"
              />
            ))}
            {spaceId && epics.length > 0 ? (
              <div className="border-b border-[#222226] px-1.5 pt-1.5">
                <EpicRows rows={epics} spaceId={spaceId} />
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
                          spaceNameById={spaceNameById}
                          showBoardName={showBoardName}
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
                  spaceNameById={spaceNameById}
                  showBoardName={showBoardName}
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

function TaskTree({
  nodes,
  spaceNameById,
  showBoardName,
  spaceId,
  drop,
  depth = 0,
}: {
  nodes: NestedTask[];
  spaceNameById: Map<string, string>;
  showBoardName: boolean;
  spaceId?: string;
  drop?: Pick<BoardDropData, "status" | "combined">;
  depth?: number;
}) {
  return (
    <ul>
      {nodes.map((node) => (
        <TaskTreeItem
          key={node.id}
          node={node}
          spaceNameById={spaceNameById}
          showBoardName={showBoardName}
          spaceId={spaceId}
          drop={drop}
          depth={depth}
        />
      ))}
    </ul>
  );
}

function TaskTreeItem({
  node,
  spaceNameById,
  showBoardName,
  spaceId,
  drop,
  depth,
}: {
  node: NestedTask;
  spaceNameById: Map<string, string>;
  showBoardName: boolean;
  spaceId?: string;
  drop?: Pick<BoardDropData, "status" | "combined">;
  depth: number;
}) {
  const { expanded } = useSubtasksOf(node.id);
  return (
    <li>
      <TaskRow
        node={node}
        spaceName={showBoardName ? spaceNameById.get(node.spaceId) : undefined}
        spaceId={spaceId}
        depth={depth}
        drop={drop}
      />
      {expanded ? (
        <div className="animate-in fade-in slide-in-from-top-1 duration-base ease-out-soft">
          {node.children.length > 0 ? (
            <TaskTree
              nodes={node.children}
              spaceNameById={spaceNameById}
              showBoardName={showBoardName}
              spaceId={spaceId}
              depth={depth + 1}
            />
          ) : null}
          <SubtaskDraftInput
            parentTaskId={node.id}
            className="min-h-11 border-b border-[#222226] pl-[36px] pr-4"
          />
        </div>
      ) : null}
    </li>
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
