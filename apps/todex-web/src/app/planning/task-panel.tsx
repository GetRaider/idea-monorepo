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
import { TaskPanelFields } from "./task-fields";
import { criteriaCount, isClosedStatus } from "./task-helpers";
import {
  TaskReferenceActions,
  TaskReferences,
  useTaskReferences,
} from "./task-references";
import { TaskTitle } from "./task-title";
import { CompactTaskLines, TaskTextButton } from "./task-section.ui";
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

  const canHaveSubtasks = task.parentTaskId == null;
  const hasDependencies = Boolean(dependencies?.length);
  const hasSubtasks = subtasks.length > 0 || editor.subtaskDraft !== null;

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[#0b0b0d] bg-[linear-gradient(rgba(255,255,255,0.027),transparent_140px)] px-1.5">
      <header className="flex h-[46px] shrink-0 items-center gap-2 pl-3 pr-1">
        <span className="flex min-w-0 flex-1 items-center gap-2 text-xs text-muted-foreground">
          {space ? <SpaceTile space={space} size={18} /> : null}
          <span className="truncate">{space?.name}</span>
          <span aria-hidden>›</span>
          <span className="shrink-0 font-mono text-[11.5px]">
            {task.taskKey}
          </span>
        </span>
        <TaskModeSwitch mode="docked" onMode={onMode} />
        <TaskNavigation task={task} />
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto rounded-[10px] border border-[#222226] bg-[#141416] px-[18px] pb-[18px] pt-1">
        <TaskTitle
          editor={editor}
          className="mb-2 mt-2.5 text-[21px] font-[650] leading-[1.3] tracking-[-0.015em]"
        />
        <TaskBlockedNote taskId={task.id} />
        <TaskPanelFields editor={editor} />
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
          <TaskCriteria compact editor={editor} />
        </PanelSection>
        {hasDependencies ? (
          <PanelSection
            title="Dependencies"
            count={dependencies?.length}
            actions={<TaskDependencyActions task={task} />}
          >
            <TaskDependencies taskId={task.id} />
          </PanelSection>
        ) : null}
        {canHaveSubtasks && hasSubtasks ? (
          <PanelSection
            title="Subtasks"
            count={subtasks.length}
            actions={<TaskSubtaskActions editor={editor} />}
          >
            <TaskSubtasks editor={editor} />
          </PanelSection>
        ) : null}
        <PanelSection
          title="References"
          count={references?.length}
          actions={<TaskReferenceActions task={task} />}
        >
          <TaskReferences taskId={task.id} />
        </PanelSection>
        {!hasDependencies || (canHaveSubtasks && !hasSubtasks) ? (
          <div className="flex flex-wrap gap-x-4 gap-y-2 border-b border-[#222226] py-3.5">
            {hasDependencies ? null : <TaskDependencyActions task={task} />}
            {canHaveSubtasks && !hasSubtasks ? (
              <TaskSubtaskActions editor={editor} />
            ) : null}
          </div>
        ) : null}
        <PanelSection
          title="Activity"
          actions={
            <TaskTextButton onClick={() => onMode("fullscreen")}>
              All
            </TaskTextButton>
          }
        >
          <TaskLatestActivity taskId={task.id} />
        </PanelSection>
      </div>
      <footer className="flex shrink-0 items-center justify-between gap-2 px-2.5 py-3">
        <TaskQueueButton taskId={task.id} />
        <TaskExecuteButton taskId={task.id} />
      </footer>
    </div>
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
      <CompactTaskLines>{children}</CompactTaskLines>
    </section>
  );
}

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
