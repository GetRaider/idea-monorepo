"use client";

import type { ReactNode } from "react";
import { cn } from "@repo/ui";

import type { TaskViewMode } from "@/helpers/panel-layout";

import { GrowingTextarea } from "./growing-textarea";
import {
  TaskExecuteButton,
  TaskModeSwitch,
  TaskNavigation,
  TaskQueueButton,
} from "./task-actions";
import { TaskLatestActivity } from "./task-activity";
import { TaskBlockedNote } from "./task-blocked";
import { TaskCriteria } from "./task-criteria";
import { TaskDependencies, TaskDependencyActions } from "./task-dependencies";
import { TaskFields, type TaskFieldName } from "./task-fields";
import { criteriaCount, isClosedStatus } from "./task-helpers";
import {
  TaskReferenceActions,
  TaskReferences,
  useTaskReferences,
} from "./task-references";
import { TaskTitle } from "./task-title";
import { SpaceTile } from "./space-tile";
import { TaskSubtaskActions, TaskSubtasks } from "./task-subtasks";
import { useTasks } from "./tasks-provider";
import { useTaskRelations } from "./use-task-relations";
import type { TaskEditor } from "./use-task-editor";

/** The open task docked beside the board: the short version of `TaskPage`. */
export function TaskPanel({ editor, onMode }: TaskPanelProps) {
  const {
    state: { boards },
  } = useTasks();
  const { task, subtasks } = editor;
  const { references } = useTaskReferences(task.id);
  const { dependencies } = useTaskRelations(task.id);
  const space = boards.find((board) => board.id === task.spaceId);

  return (
    <>
      <header className="flex h-[52px] shrink-0 items-center gap-2 border-b border-[#222226] pl-4 pr-2">
        <span className="flex min-w-0 flex-1 items-center gap-2 text-[13px] text-muted-foreground">
          {space ? <SpaceTile color={space.color} size={18} /> : null}
          <span className="truncate">{space?.name}</span>
          <span aria-hidden>›</span>
          <span className="shrink-0 tabular-nums">{task.taskKey}</span>
        </span>
        <TaskModeSwitch mode="docked" onMode={onMode} />
        <TaskNavigation task={task} />
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-[18px] pb-[18px]">
        <TaskTitle
          editor={editor}
          className="mb-2 mt-3.5 text-[21px] font-semibold leading-[1.3] tracking-[-0.015em]"
        />
        <TaskBlockedNote taskId={task.id} />
        <TaskFields
          withIcons
          editor={editor}
          names={PANEL_FIELDS}
          className="border-b border-[#222226] pb-2.5"
        />
        <PanelSection title="Outcome">
          <GrowingTextarea
            aria-label="Outcome"
            value={editor.outcome}
            maxLength={500}
            placeholder="What should be true when this task is done?"
            className={cn(
              "text-[13.5px] leading-[1.6] text-[#d6d6da]",
              isClosedStatus(task.status) && "text-muted-foreground",
            )}
            onChange={(event) => editor.changeOutcome(event.target.value)}
            onBlur={editor.flush}
          />
        </PanelSection>
        <PanelSection
          title="Acceptance criteria"
          count={criteriaCount(task.acceptanceCriteria)}
        >
          <TaskCriteria editor={editor} />
        </PanelSection>
        <PanelSection
          title="Dependencies"
          count={dependencies?.length ?? 0}
          actions={<TaskDependencyActions task={task} />}
        >
          <PanelList>
            <TaskDependencies taskId={task.id} />
          </PanelList>
        </PanelSection>
        {task.parentTaskId == null ? (
          <PanelSection
            title="Subtasks"
            count={subtasks.length}
            actions={<TaskSubtaskActions editor={editor} />}
          >
            <PanelList>
              <TaskSubtasks editor={editor} />
            </PanelList>
          </PanelSection>
        ) : null}
        <PanelSection
          title="References"
          count={references?.length ?? 0}
          actions={<TaskReferenceActions task={task} />}
        >
          <PanelList>
            <TaskReferences taskId={task.id} />
          </PanelList>
        </PanelSection>
        <PanelSection title="Activity">
          <PanelList>
            <TaskLatestActivity taskId={task.id} />
          </PanelList>
        </PanelSection>
      </div>
      <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-[#222226] px-4 py-3">
        <TaskQueueButton taskId={task.id} />
        <TaskExecuteButton taskId={task.id} />
      </footer>
    </>
  );
}

function PanelSection({ title, count, actions, children }: PanelSectionProps) {
  return (
    <section
      aria-label={title}
      className="border-b border-[#222226] py-3.5 last:border-b-0"
    >
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="flex items-center gap-2 text-[13.5px] font-semibold">
          {title}
          {count ? (
            <span className="text-xs font-normal tabular-nums text-[#6a6a72]">
              {count}
            </span>
          ) : null}
        </h2>
        {actions ? (
          <div className="ml-auto flex items-center gap-3">{actions}</div>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function PanelList({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-[10px] border border-[#222226] bg-[#141416]">
      {children}
    </div>
  );
}

const PANEL_FIELDS: TaskFieldName[] = [
  "status",
  "stage",
  "priority",
  "estimate",
  "due",
  "schedule",
  "space",
  "section",
  "epic",
  "goal",
  "parent",
  "complexity",
  "events",
  "repeat",
];

interface TaskPanelProps {
  editor: TaskEditor;
  onMode: (mode: TaskViewMode) => void;
}

interface PanelSectionProps {
  title: string;
  count?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}
