"use client";

import { useRef, useState, type ReactNode } from "react";
import { formatEstimation } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { pageCanvasClassName } from "@/components/shell";

import { formatDuration } from "../execution/execution-time";
import { GrowingTextarea } from "./growing-textarea";
import { TaskActivityCard } from "./task-activity";
import { TaskBlockedLabel } from "./task-blocked";
import { TaskCriteria } from "./task-criteria";
import { TaskDependencies, TaskDependencyActions } from "./task-dependencies";
import {
  EditorTemplateButton,
  type TemplateTarget,
} from "../knowledge/templates/template-menu";
import { TaskDescriptionEditor } from "./task-description-editor";
import { TaskFields, useSpaceEpics, type TaskFieldName } from "./task-fields";
import { criteriaCount, directSubtaskCounts } from "./task-helpers";
import {
  TaskReferenceActions,
  TaskReferences,
  useTaskReferences,
} from "./task-references";
import { TaskCard, TaskMeter, TaskTabs } from "./task-section.ui";
import { TaskTitle } from "./task-title";
import { SpaceTile } from "./space-tile";
import { TaskSubtaskActions, TaskSubtasks } from "./task-subtasks";
import { useTasks } from "./tasks-provider";
import { useTaskRelations } from "./use-task-relations";
import type { TaskEditor } from "./use-task-editor";

/** The open task over the whole canvas. */
export function TaskPage({ editor, actions }: TaskPageProps) {
  const descriptionRef = useRef<TemplateTarget>(null);
  const {
    state: { boards },
  } = useTasks();
  const { task } = editor;
  const space = boards.find((board) => board.id === task.spaceId);
  const epicName = useSpaceEpics(task.spaceId).find(
    (epic) => epic.id === task.epicId,
  )?.name;

  return (
    <div className={cn("min-h-0 flex-1 overflow-y-auto", pageCanvasClassName)}>
      <header className="-mt-1.5 flex flex-wrap items-start gap-x-6 gap-y-3">
        <TaskTitle
          editor={editor}
          className="min-w-[min(100%,20rem)] flex-1 text-[26px] font-bold leading-[34px] tracking-[-0.022em]"
        />
        {actions}
      </header>
      <div className="mb-6 mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
        <span className="tabular-nums text-[#6f6f76]">{task.taskKey}</span>
        {space ? (
          <>
            <span aria-hidden>·</span>
            <SpaceTile space={space} size={18} />
            {space.name}
          </>
        ) : null}
        {epicName ? (
          <>
            <span aria-hidden>·</span>
            {epicName}
          </>
        ) : null}
        <TaskBlockedLabel taskId={task.id} />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <TaskCard title="Brief">
            <BriefBlock title="Outcome">
              <GrowingTextarea
                aria-label="Outcome"
                value={editor.outcome}
                maxLength={500}
                placeholder="What should be true when this task is done?"
                className="text-[13.5px] leading-[1.6]"
                onChange={(event) => editor.changeOutcome(event.target.value)}
                onBlur={editor.flush}
              />
            </BriefBlock>
            <BriefBlock
              title="Description"
              aside={<EditorTemplateButton editorRef={descriptionRef} />}
            >
              <TaskDescriptionEditor
                ref={descriptionRef}
                appearance="plain"
                contentClassName="min-h-0"
                content={editor.description}
                onChange={editor.changeDescription}
              />
            </BriefBlock>
            <BriefBlock
              title="Acceptance criteria"
              count={criteriaCount(task.acceptanceCriteria)}
            >
              <TaskCriteria editor={editor} />
            </BriefBlock>
          </TaskCard>
          <TaskLinksCard editor={editor} />
          <TaskActivityCard taskId={task.id} />
        </div>
        <TaskContext editor={editor} spaceColor={space?.color ?? "#a5a9b0"} />
      </div>
    </div>
  );
}

function TaskLinksCard({ editor }: { editor: TaskEditor }) {
  const { task, subtasks } = editor;
  const { references } = useTaskReferences(task.id);
  const canHaveSubtasks = task.parentTaskId == null;
  const { dependencies } = useTaskRelations(task.id);
  const [tab, setTab] = useState(canHaveSubtasks ? "Subtasks" : "Dependencies");

  return (
    <TaskCard
      header={
        <TaskTabs
          label="Linked to this task"
          active={tab}
          onChange={setTab}
          tabs={[
            ...(canHaveSubtasks
              ? [{ id: "Subtasks", count: subtasks.length }]
              : []),
            { id: "Dependencies", count: dependencies?.length ?? 0 },
            { id: "References", count: references?.length ?? 0 },
          ]}
        >
          {tab === "Dependencies" ? (
            <TaskDependencyActions task={task} />
          ) : tab === "Subtasks" ? (
            <TaskSubtaskActions editor={editor} />
          ) : (
            <TaskReferenceActions task={task} />
          )}
        </TaskTabs>
      }
    >
      <div role="tabpanel" aria-label={tab}>
        {tab === "Dependencies" ? (
          <TaskDependencies taskId={task.id} />
        ) : tab === "Subtasks" ? (
          <TaskSubtasks editor={editor} />
        ) : (
          <TaskReferences taskId={task.id} />
        )}
      </div>
    </TaskCard>
  );
}

function TaskContext({
  editor,
  spaceColor,
}: {
  editor: TaskEditor;
  spaceColor: string;
}) {
  const { task, subtasks } = editor;
  const criteria = task.acceptanceCriteria;
  const doneCriteria = criteria.filter((item) => item.done).length;
  const counts = directSubtaskCounts(subtasks);
  const subtaskSeconds = subtasks.reduce(
    (total, subtask) => total + subtask.actualTime,
    0,
  );

  return (
    <TaskCard title="Context">
      <TaskFields editor={editor} names={MAIN_FIELDS} className="px-4 py-3" />
      <div className="flex flex-col gap-3.5 border-t border-[#222226] p-4">
        <TaskMeter
          label="Criteria"
          value={`${doneCriteria} of ${criteria.length}`}
          percent={percentOf(doneCriteria, criteria.length)}
          color="#8fe0a8"
        />
        {counts.remaining > 0 ? (
          <TaskMeter
            label="Subtasks"
            value={`${counts.done} of ${counts.remaining}`}
            percent={percentOf(counts.done, counts.remaining)}
            color="#8fe0a8"
          />
        ) : null}
        <div>
          <TaskMeter
            label="Time used"
            value={`${usedTime(task.actualTime)} of ${formatEstimation(task.estimation)}`}
            percent={percentOf(task.actualTime, task.estimation * 60)}
            color={spaceColor}
          />
          {subtaskSeconds > 0 ? (
            <p className="mt-2 text-xs text-[#6f6f76]">
              Subtasks {formatDuration(subtaskSeconds)}
            </p>
          ) : null}
        </div>
      </div>
      <TaskFields
        editor={editor}
        names={PLACE_FIELDS}
        className="border-t border-[#222226] px-4 py-3"
      />
    </TaskCard>
  );
}

function BriefBlock({ title, count, aside, children }: BriefBlockProps) {
  return (
    <div className="border-t border-[#222226] p-4 first:border-t-0">
      <div className="mb-2 flex items-center gap-2.5">
        <h3 className="flex gap-1.5 text-xs text-muted-foreground">
          {title}
          {count ? <span className="text-[#6f6f76]">{count}</span> : null}
        </h3>
        {aside}
      </div>
      {children}
    </div>
  );
}

function usedTime(seconds: number) {
  return seconds > 0 ? formatDuration(seconds) : "0m";
}

function percentOf(part: number, whole: number) {
  return whole > 0 ? (part / whole) * 100 : 0;
}

const MAIN_FIELDS: TaskFieldName[] = [
  "status",
  "stage",
  "priority",
  "due",
  "estimate",
  "complexity",
];

const PLACE_FIELDS: TaskFieldName[] = [
  "space",
  "section",
  "epic",
  "goal",
  "parent",
  "schedule",
  "events",
  "repeat",
];

interface TaskPageProps {
  editor: TaskEditor;
  /** View switch, queue, pager and menu, at the end of the title row. */
  actions: ReactNode;
}

interface BriefBlockProps {
  title: string;
  count?: string;
  aside?: ReactNode;
  children: ReactNode;
}
