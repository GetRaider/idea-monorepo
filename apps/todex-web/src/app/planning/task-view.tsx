"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { Space, Task } from "@repo/api/todex";
import { cn } from "@repo/ui";
import { usePresence } from "@repo/ui/lib/use-presence";

import { spaceCrumb, usePageCrumbs, type Crumb } from "@/components/shell";
import {
  TASK_PANEL_DEFAULT_WIDTH,
  type TaskViewMode,
} from "@/helpers/panel-layout";
import {
  readTaskPanelWidth,
  readTaskViewMode,
  writeTaskViewMode,
} from "@/helpers/task-view-layout";
import { tasksUrlHelper } from "@/helpers/tasks-url.helper";

import { OpenedEpicView } from "./epic-view";
import { TaskPageActions } from "./task-actions";
import { TaskFrame } from "./task-frame";
import { compareTasksForNavigation, parentTaskOf } from "./task-helpers";
import { TaskPage } from "./task-page";
import { TaskPanel } from "./task-panel";
import { useTasks } from "./tasks-provider";
import { useTaskEditor } from "./use-task-editor";

export function TaskView() {
  const pathname = usePathname();
  const openedEpic = openedEpicFromPathname(pathname);
  const {
    state: { selectedTask, tasks, boards },
  } = useTasks();
  usePageCrumbs(
    taskCrumbs(selectedTask, tasks, boards),
    selectedTask
      ? { kind: "task", id: selectedTask.id, task: selectedTask }
      : undefined,
  );
  const isLargeScreen = useMinWidthLg();
  const [mode, setMode] = useState<TaskViewMode>("docked");
  const [panelWidth, setPanelWidth] = useState(TASK_PANEL_DEFAULT_WIDTH);
  const [heldTask, setHeldTask] = useState<Task | null>(null);

  useEffect(() => {
    setMode(readTaskViewMode());
    setPanelWidth(readTaskPanelWidth());
  }, []);

  useEffect(() => {
    if (selectedTask) setHeldTask(selectedTask);
  }, [selectedTask]);

  const visibleTask = selectedTask ?? heldTask;
  const motionClassName = useTaskMotion(visibleTask, tasks);

  function changeMode(nextMode: TaskViewMode) {
    setMode(nextMode);
    writeTaskViewMode(nextMode);
  }

  if (openedEpic) {
    return (
      <OpenedEpicView
        spaceId={openedEpic.spaceId}
        epicId={openedEpic.epicId}
        isLargeScreen={isLargeScreen}
        mode={mode}
        panelWidth={panelWidth}
        onMode={changeMode}
        onWidth={setPanelWidth}
      />
    );
  }
  if (!visibleTask) return null;

  const isDocked = isLargeScreen && mode === "docked";

  return (
    <TaskPresence
      open={selectedTask != null}
      onExited={() => setHeldTask(null)}
    >
      {(state, frameRef) => (
        <TaskFrame
          docked={isDocked}
          state={state}
          width={panelWidth}
          frameRef={frameRef}
          onWidth={setPanelWidth}
        >
          <OpenedTask
            key={visibleTask.id}
            task={visibleTask}
            docked={isDocked}
            canDock={isLargeScreen}
            className={motionClassName}
            onMode={changeMode}
          />
        </TaskFrame>
      )}
    </TaskPresence>
  );
}

function OpenedTask({
  task,
  docked,
  canDock,
  className,
  onMode,
}: OpenedTaskProps) {
  const editor = useTaskEditor(task);
  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", className)}>
      {docked ? (
        <TaskPanel editor={editor} onMode={onMode} />
      ) : (
        <TaskPage
          editor={editor}
          actions={
            <TaskPageActions
              task={task}
              onMode={canDock ? onMode : undefined}
            />
          }
        />
      )}
    </div>
  );
}

function taskCrumbs(
  task: Task | null,
  tasks: Task[],
  spaces: Space[],
): Crumb[] | null {
  const space = task ? spaces.find((item) => item.id === task.spaceId) : null;
  if (!task || !space) return null;
  const parent = parentTaskOf(task, tasks);
  return [
    spaceCrumb(space),
    ...(space.isInbox
      ? []
      : [
          {
            label: "Planning",
            href: tasksUrlHelper.routing.buildBoardUrl(space),
          },
        ]),
    ...(parent
      ? [
          {
            label: parent.summary,
            href: tasksUrlHelper.routing.buildBoardUrl(space, parent.taskKey),
          },
        ]
      : []),
    { label: task.summary },
  ];
}

/** Slides in from the side the pager moves to. */
function useTaskMotion(task: Task | null, tasks: Task[]) {
  const previousTask = useRef<Task | null>(null);
  const motion = useRef<string>(undefined);
  const previous = previousTask.current;
  if (task && previous?.id !== task.id) {
    if (previous && tasks.some((item) => item.id === previous.id)) {
      motion.current = cn(
        "animate-in fade-in duration-base ease-out-soft fill-mode-both motion-reduce:animate-none",
        compareTasksForNavigation(task, previous) >= 0
          ? "slide-in-from-right-4"
          : "slide-in-from-left-4",
      );
    }
    previousTask.current = task;
  }
  return motion.current;
}

function TaskPresence({ open, onExited, children }: TaskPresenceProps) {
  const { state, requestClose, ref } = usePresence({ onExited, exitMs: 200 });

  useEffect(() => {
    if (!open) requestClose();
  }, [open, requestClose]);

  return children(state, ref);
}

function useMinWidthLg() {
  const [matches, setMatches] = useState(true);

  useEffect(() => {
    const media = window.matchMedia(LG_QUERY);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return matches;
}

function openedEpicFromPathname(pathname: string) {
  const path = tasksUrlHelper.routing.parsePathname(pathname);
  return path?.kind === "epic" ? path : null;
}

const LG_QUERY = "(min-width: 1024px)";

interface OpenedTaskProps {
  task: Task;
  docked: boolean;
  /** False on small screens, where a task always opens Full. */
  canDock: boolean;
  className?: string;
  onMode: (mode: TaskViewMode) => void;
}

interface TaskPresenceProps {
  open: boolean;
  onExited: () => void;
  children: (
    state: "open" | "closed",
    frameRef: (node: HTMLElement | null) => void,
  ) => ReactNode;
}
