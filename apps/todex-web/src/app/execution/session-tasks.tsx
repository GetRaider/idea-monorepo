"use client";

import { formatEstimation, sumIntervalSeconds } from "@repo/api/todex";
import type { ExecutionSession } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { Checkbox } from "@components/ui";
import { PlusIcon } from "@components/icons";

import { STATUS_LABEL } from "../planning/task-helpers";
import { TaskCard } from "../planning/task-section.ui";
import { ExecutionSpaceTile } from "./execution.ui";
import { useExecution } from "./execution-provider";
import { formatSpent, isCountingTime, isFinishedTask } from "./execution-time";

/** Tasks of the running session with their time, then queued ones that can join. */
export function SessionTasks({
  session,
  selectedTaskId,
  onSelect,
}: SessionTasksProps) {
  const {
    state: { tasks, queue },
    actions: { setCounting, addTask },
    meta: { now },
  } = useExecution();
  const countingCount = tasks.filter(isCountingTime).length;
  const spaceName = tasks[0]?.spaceName;
  const canJoin = queue.filter(
    (item) =>
      item.task.spaceId === session.spaceId &&
      !isFinishedTask(item.task) &&
      !tasks.some((task) => task.id === item.taskId),
  );

  return (
    <TaskCard
      title="In this session"
      header={
        <>
          <span className="ml-2 whitespace-nowrap text-[13px] tabular-nums text-[#6f6f76]">
            {tasks.filter(isFinishedTask).length}/{tasks.length} done
          </span>
          {spaceName ? (
            <span className="ml-auto flex min-w-0 items-center gap-2 pl-3 text-[12.5px]">
              <ExecutionSpaceTile spaceId={session.spaceId} size={16} />
              <span className="truncate">{spaceName}</span>
            </span>
          ) : null}
        </>
      }
    >
      <ul>
        {tasks.map((task) => {
          const isCounting = isCountingTime(task);
          const isFinished = isFinishedTask(task);
          const isSelected = task.id === selectedTaskId;
          return (
            <li
              key={task.id}
              className={cn(
                "flex min-h-14 items-center gap-2.5 border-t border-[#222226] pl-4 pr-3.5 first:border-t-0 hover:bg-[#1c1c20]",
                isSelected && "bg-[#1c1f26] hover:bg-[#1c1f26]",
              )}
            >
              <Checkbox
                checked={isCounting}
                disabled={isFinished}
                aria-label={`Count time for ${task.taskKey}`}
                title={
                  isFinished
                    ? "Done"
                    : isCounting
                      ? "Stop counting time"
                      : "Count time for this task"
                }
                className="data-[state=checked]:border-[#8fe0a8] data-[state=checked]:bg-[#8fe0a8] data-[state=checked]:text-[#0b0b0c]"
                onCheckedChange={(checked) =>
                  setCounting(task.id, checked === true)
                }
              />
              <button
                type="button"
                aria-current={isSelected || undefined}
                className="min-w-0 flex-1 py-2 text-left"
                onClick={() => onSelect(task.id)}
              >
                <span
                  className={cn(
                    "block truncate text-[13.5px] font-medium",
                    isFinished && "text-muted-foreground line-through",
                  )}
                >
                  {task.summary}
                </span>
                <span className="mt-1 block truncate text-xs tabular-nums text-muted-foreground">
                  {task.taskKey} · {STATUS_LABEL[task.status]} ·{" "}
                  {formatEstimation(task.estimation)} est.
                </span>
              </button>
              <span className="whitespace-nowrap font-mono text-[11.5px] tabular-nums text-[#9fd8ae]">
                {formatSpent(sumIntervalSeconds(task.intervals, now))}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="border-t border-[#222226] px-4 py-2.5 text-xs leading-normal text-[#6f6f76]">
        {countingCount > 0
          ? `Time counts for ${countingCount} ${countingCount === 1 ? "task" : "tasks"}. `
          : "No task checked, so time is not counted. "}
        Check every task you are working on right now.
      </p>
      {canJoin.map((item) => (
        <div
          key={item.id}
          className="flex min-h-14 items-center gap-2.5 border-t border-[#222226] py-2 pl-4 pr-3"
        >
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-medium text-muted-foreground">
              {item.task.summary}
            </p>
            <p className="mt-1 text-xs tabular-nums text-muted-foreground">
              In queue · {STATUS_LABEL[item.task.status]} ·{" "}
              {formatEstimation(item.task.estimation)}
            </p>
          </div>
          <button
            type="button"
            aria-label={`Add ${item.task.summary} to the session`}
            title="Add to session"
            className="flex size-[26px] shrink-0 items-center justify-center rounded-[7px] border border-[#2a2a2f] bg-white/[0.04] hover:bg-white/10"
            onClick={() => addTask(item.taskId)}
          >
            <PlusIcon size={14} />
          </button>
        </div>
      ))}
    </TaskCard>
  );
}

interface SessionTasksProps {
  session: ExecutionSession;
  selectedTaskId: string | null;
  onSelect: (taskId: string) => void;
}
