"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { TaskStatus } from "@repo/api/todex";
import type { ExecutionCurrent, Task } from "@repo/api/todex";
import { buttonVariants, cn, Spinner } from "@repo/ui";

import { Checkbox } from "@components/ui";
import { CheckIcon, FileTextIcon, GoalIcon } from "@components/icons";
import { tasksUrlHelper } from "@/helpers/tasks-url.helper";

import { GrowingTextarea } from "../planning/growing-textarea";
import { TaskEstimateChip, TaskPriorityChip } from "../planning/task-chips";
import { TaskCriteria } from "../planning/task-criteria";
import { TaskDescriptionEditor } from "../planning/task-description-editor";
import { criteriaCount } from "../planning/task-helpers";
import { TaskReferences, useTaskReferences } from "../planning/task-references";
import { TaskCard } from "../planning/task-section.ui";
import { TaskSubtasks } from "../planning/task-subtasks";
import { spaceTasksQueryOptions, useTasks } from "../planning/tasks-provider";
import { useTaskEditor } from "../planning/use-task-editor";
import { SessionButton } from "./session-clock";
import { isCountingTime, isFinishedTask } from "./execution-time";

/** The selected task of the running session; `notes` belong to the session. */
export function SessionTask({
  task: current,
  position,
  notes,
  onFinish,
  onCounting,
}: SessionTaskProps) {
  const {
    actions: { updateTaskStatus },
  } = useTasks();
  const spaceTasks = useQuery(spaceTasksQueryOptions(current.spaceId));
  const task = spaceTasks.data?.find((item) => item.id === current.id);
  const parent = spaceTasks.data?.find(
    (item) => item.id === task?.parentTaskId,
  );
  const isCounting = isCountingTime(current);
  const isFinished = isFinishedTask(current);

  return (
    <TaskCard
      title="Details"
      header={
        <>
          <span className="ml-2 text-[13px] tabular-nums text-[#6f6f76]">
            {position}
          </span>
          <Link
            href={tasksUrlHelper.routing.buildBoardUrl(
              current.spaceId,
              current.taskKey,
              parent?.taskKey,
            )}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "ml-auto h-[26px] gap-1.5 rounded-[9px] px-2.5 text-[12.5px]",
            )}
          >
            <FileTextIcon size={13} />
            Open task
          </Link>
        </>
      }
    >
      <div className="px-4 pb-4 pt-[18px]">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <Checkbox
            checked={current.status === TaskStatus.DONE}
            aria-label={`Mark ${current.taskKey} done`}
            className="size-5 rounded-full"
            onCheckedChange={() =>
              isFinished
                ? updateTaskStatus(current.id, TaskStatus.TODO)
                : onFinish()
            }
          />
          <h2
            className={cn(
              "min-w-0 text-lg font-semibold leading-6",
              isFinished && "text-muted-foreground line-through",
            )}
          >
            {current.summary}
          </h2>
          <span className="font-mono text-[13px] text-[#c9c9ce]">
            {current.taskKey}
          </span>
          {isCounting ? (
            <span className="whitespace-nowrap rounded-md border border-[#2c4033] bg-[#1f2a22] px-[7px] py-px text-[11px] text-[#9fd8ae]">
              Time counting
            </span>
          ) : null}
        </div>
        <div className="ml-[30px]">
          {task ? (
            <SessionTaskFields
              key={task.id}
              task={task}
              goalTitle={current.goal?.title ?? null}
            />
          ) : spaceTasks.isError ? (
            <p className="mt-4 text-[13px] text-muted-foreground">
              Could not load the task.
            </p>
          ) : (
            <Spinner delay={150} className="py-8" />
          )}
          <Block title="Notes">{notes}</Block>
          <div className="mt-4 flex items-center gap-2">
            {isFinished ? (
              <span className="text-[13px] text-muted-foreground">Done</span>
            ) : (
              <>
                <button
                  type="button"
                  className="primary-noise flex h-[30px] items-center gap-1.5 rounded-[10px] bg-[#e9e9ea] px-3.5 text-[13px] font-medium text-[#0b0b0c] hover:bg-[#f3f3f4]"
                  onClick={onFinish}
                >
                  <CheckIcon size={12} />
                  Mark done
                </button>
                <SessionButton onClick={() => onCounting(!isCounting)}>
                  {isCounting ? "Stop counting time" : "Count time here too"}
                </SessionButton>
              </>
            )}
          </div>
        </div>
      </div>
    </TaskCard>
  );
}

function SessionTaskFields({
  task,
  goalTitle,
}: {
  task: Task;
  goalTitle: string | null;
}) {
  const editor = useTaskEditor(task);
  const { references, isError: referencesFailed } = useTaskReferences(task.id);

  return (
    <>
      <div className="mt-2.5 flex flex-wrap items-center gap-2.5 text-[13px] text-muted-foreground">
        <TaskPriorityChip
          priority={task.priority}
          onSelect={(priority) => void editor.save({ priority })}
        />
        <TaskEstimateChip
          estimation={task.estimation}
          onSelect={(estimation) => void editor.save({ estimation })}
        />
        {goalTitle ? (
          <span className="flex min-w-0 items-center gap-1.5">
            <GoalIcon size={14} />
            <span className="truncate">{goalTitle}</span>
          </span>
        ) : null}
      </div>
      <Block title="Outcome">
        <GrowingTextarea
          aria-label="Outcome"
          value={editor.outcome}
          maxLength={500}
          placeholder="No outcome"
          className="w-full text-[13.5px] leading-5"
          onChange={(event) => editor.changeOutcome(event.target.value)}
          onBlur={editor.flush}
        />
      </Block>
      {task.description ? (
        <Block title="Description">
          <TaskDescriptionEditor
            appearance="plain"
            contentClassName="min-h-0"
            content={editor.description}
            onChange={editor.changeDescription}
          />
        </Block>
      ) : null}
      {task.acceptanceCriteria.length > 0 ? (
        <Block
          title="Acceptance criteria"
          count={criteriaCount(task.acceptanceCriteria)}
        >
          <TaskCriteria editor={editor} />
        </Block>
      ) : null}
      {editor.subtasks.length > 0 ? (
        <Block title="Subtasks">
          <BlockList>
            <TaskSubtasks editor={editor} />
          </BlockList>
        </Block>
      ) : null}
      {referencesFailed || (references && references.length > 0) ? (
        <Block title="References">
          <BlockList>
            <TaskReferences taskId={task.id} />
          </BlockList>
        </Block>
      ) : null}
    </>
  );
}

function Block({
  title,
  count,
  children,
}: {
  title: string;
  count?: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-[18px]">
      <h3 className="mb-2 text-[13px] font-semibold">
        {title}
        {count ? (
          <span className="ml-1.5 font-normal tabular-nums text-muted-foreground">
            {count}
          </span>
        ) : null}
      </h3>
      {children}
    </section>
  );
}

function BlockList({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-lg border border-[#222226]">
      {children}
    </div>
  );
}

interface SessionTaskProps {
  task: ExecutionCurrent;
  /** "1 of 3" */
  position: string;
  notes: ReactNode;
  onFinish: () => void;
  onCounting: (counting: boolean) => void;
}
