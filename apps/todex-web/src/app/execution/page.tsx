"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatEstimation, TaskStatus } from "@repo/api/todex";
import { buttonVariants, cn, Spinner } from "@repo/ui";

import { EmptyState } from "@components/empty-state";
import { BoltIcon, RowsIcon } from "@components/icons";

import { applyTaskSelection } from "../planning/task-selection";
import { ExecutionColumn } from "./execution.ui";
import { ExecutionCanvas } from "./execution-canvas";
import { overflowIndex } from "./execution-capacity";
import { useExecution } from "./execution-provider";
import { ExecutionQueueList } from "./execution-queue-list";
import { ExecutionSuggestionsPanel } from "./execution-suggestions-panel";
import { countedEstimates, totalEstimateMinutes } from "./execution-time";
import { readSessionPreferences } from "./session-preferences";
import { SessionSetup } from "./session-setup";
import { useDayCapacity } from "./use-day-capacity";
import { useEnqueueTask } from "./use-enqueue-task";

export default function ExecutionPage() {
  const {
    state: { session, queue, isLoading, isError },
    actions: { execute, removeQueued, reorder, setMode, setGoalMinutes },
    meta: { isExecuting, mode, goalMinutes },
  } = useExecution();
  const router = useRouter();
  const capacity = useDayCapacity();
  const enqueue = useEnqueueTask();
  const [selection, setSelection] = useState<QueueSelection>(EMPTY_SELECTION);
  const [showDone, setShowDone] = useState(false);
  const visibleQueue = showDone
    ? queue
    : queue.filter((item) => item.task.status !== TaskStatus.DONE);
  const selectedTasks = visibleQueue
    .filter(
      (item) =>
        selection.taskIds.has(item.taskId) &&
        item.task.status !== TaskStatus.DONE,
    )
    .map((item) => item.task);
  const selectedSpaceId = selectedTasks[0]?.spaceId ?? null;
  const queuedTasks = visibleQueue.map((item) => item.task);
  const overflowAt =
    capacity.ready && capacity.totalMinutes != null
      ? overflowIndex(countedEstimates(queuedTasks), capacity.left)
      : null;

  function select(taskId: string, event: { shiftKey: boolean }) {
    const spaceId = queue.find((item) => item.taskId === taskId)?.task.spaceId;
    const next = applyTaskSelection({
      selectedIds: new Set(selectedTasks.map((task) => task.id)),
      anchorId: selection.anchorId,
      taskId,
      orderedIds: visibleQueue
        .filter(
          (item) =>
            item.task.spaceId === spaceId &&
            item.task.status !== TaskStatus.DONE,
        )
        .map((item) => item.taskId),
      shift: event.shiftKey,
      toggle: true,
    });
    setSelection({ taskIds: next.selectedIds, anchorId: next.anchorId });
  }

  function reorderVisible(taskIds: string[]) {
    const hidden = queue
      .map((item) => item.taskId)
      .filter((taskId) => !taskIds.includes(taskId));
    reorder([...taskIds, ...hidden]);
  }

  function start() {
    execute(
      selectedTasks.map((task) => task.id),
      () =>
        router.push(
          "/execution/session" +
            (readSessionPreferences().focusOnStart ? "?view=focus" : ""),
        ),
    );
  }

  return (
    <ExecutionCanvas>
      {isLoading ? (
        <Spinner delay={150} className="flex-1" />
      ) : isError ? (
        <p className="text-sm text-muted-foreground">
          Could not load execution.
        </p>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3.5 md:grid-cols-2 min-[1181px]:grid-cols-3">
          <ExecutionSuggestionsPanel
            showDone={showDone}
            onShowDoneChange={setShowDone}
          />
          <ExecutionColumn
            title="Queue"
            count={visibleQueue.length}
            action={
              <span
                className={cn(
                  "text-xs tabular-nums text-muted-foreground",
                  capacity.over > 0 && "text-[#f0a0a0]",
                )}
              >
                {formatEstimation(totalEstimateMinutes(queuedTasks)) || "0m"}
              </span>
            }
          >
            {visibleQueue.length === 0 ? (
              <EmptyState
                size="lg"
                icon={RowsIcon}
                title="The queue is empty"
                text="Add tasks from Suggestions or from Planning to work on them today."
              />
            ) : (
              <ExecutionQueueList
                queue={visibleQueue}
                selectedTaskIds={selectedTasks.map((task) => task.id)}
                selectedSpaceId={selectedSpaceId}
                overflowAt={overflowAt}
                onSelect={select}
                isAdding={enqueue.isPending}
                onAdd={enqueue.mutate}
                onRemove={removeQueued}
                onReorder={reorderVisible}
              />
            )}
          </ExecutionColumn>
          <ExecutionColumn
            title="Session"
            highlighted={selectedTasks.length > 0 && !session}
            className="md:col-span-2 min-[1181px]:col-span-1"
          >
            {session ? (
              <EmptyState
                size="lg"
                icon={BoltIcon}
                title="A session is running"
                text="Finish it before you start another one. Queued tasks of its Space can join it."
              >
                <Link
                  href="/execution/session"
                  className={cn(buttonVariants({ size: "sm" }), "mt-3")}
                >
                  Open session
                </Link>
              </EmptyState>
            ) : selectedTasks.length > 0 ? (
              <SessionSetup
                tasks={selectedTasks}
                mode={mode}
                goalMinutes={goalMinutes}
                isStarting={isExecuting}
                onMode={setMode}
                onGoalMinutes={setGoalMinutes}
                onStart={start}
                onClear={() => setSelection(EMPTY_SELECTION)}
              />
            ) : (
              <EmptyState
                size="lg"
                icon={BoltIcon}
                title="No tasks selected"
                text="Pick tasks in the queue to start a session. A session runs tasks from one Space."
              />
            )}
          </ExecutionColumn>
        </div>
      )}
    </ExecutionCanvas>
  );
}

const EMPTY_SELECTION: QueueSelection = { taskIds: new Set(), anchorId: null };

interface QueueSelection {
  taskIds: ReadonlySet<string>;
  anchorId: string | null;
}
