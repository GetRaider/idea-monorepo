"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatEstimation, TaskStatus } from "@repo/api/todex";
import { buttonVariants, cn, Spinner } from "@repo/ui";

import { BoltIcon } from "@components/icons";

import { applyTaskSelection } from "../planning/task-selection";
import { ColumnNote, ExecutionColumn } from "./execution.ui";
import { ExecutionCanvas } from "./execution-canvas";
import { overflowIndex } from "./execution-capacity";
import { useExecution } from "./execution-provider";
import { ExecutionQueueList } from "./execution-queue-list";
import { ExecutionSuggestionsPanel } from "./execution-suggestions-panel";
import { SessionSetup } from "./session-setup";
import { useDayCapacity } from "./use-day-capacity";

export default function ExecutionPage() {
  const {
    state: { session, queue, isLoading, isError },
    actions: { execute, removeQueued, reorder, setMode, setGoalMinutes },
    meta: { isExecuting, mode, goalMinutes },
  } = useExecution();
  const router = useRouter();
  const capacity = useDayCapacity();
  const [selection, setSelection] = useState<QueueSelection>(EMPTY_SELECTION);
  const [showDone, setShowDone] = useState(false);
  const [focusOnStart, setFocusOnStart] = useState(false);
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
  const queuedMinutes = visibleQueue.reduce(
    (total, item) => total + item.task.estimation,
    0,
  );
  const overflowAt =
    capacity.ready && capacity.totalMinutes > 0
      ? overflowIndex(
          visibleQueue.map((item) => item.task.estimation),
          capacity.left,
        )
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
        router.push("/execution/session" + (focusOnStart ? "?view=focus" : "")),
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
                {formatEstimation(queuedMinutes) || "0m"}
              </span>
            }
          >
            {visibleQueue.length === 0 ? (
              <ColumnNote>
                The queue is empty.
                <br />
                Add tasks from Suggestions or from Planning.
              </ColumnNote>
            ) : (
              <ExecutionQueueList
                queue={visibleQueue}
                selectedTaskIds={selectedTasks.map((task) => task.id)}
                selectedSpaceId={selectedSpaceId}
                overflowAt={overflowAt}
                onSelect={select}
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
              <SessionNote
                title="A session is running"
                text="Finish it before you start another one. Queued tasks of its Space can join it."
              >
                <Link
                  href="/execution/session"
                  className={cn(buttonVariants({ size: "sm" }), "mt-3")}
                >
                  Open session
                </Link>
              </SessionNote>
            ) : selectedTasks.length > 0 ? (
              <SessionSetup
                tasks={selectedTasks}
                mode={mode}
                goalMinutes={goalMinutes}
                focusOnStart={focusOnStart}
                isStarting={isExecuting}
                onMode={setMode}
                onGoalMinutes={setGoalMinutes}
                onFocusOnStart={setFocusOnStart}
                onStart={start}
                onClear={() => setSelection(EMPTY_SELECTION)}
              />
            ) : (
              <SessionNote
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

function SessionNote({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center px-6 py-16 text-center">
      <BoltIcon size={22} className="mb-3 text-[#6f6f76]" />
      <p className="text-sm font-semibold">{title}</p>
      <p className="mt-1.5 max-w-[320px] text-[13px] leading-relaxed text-muted-foreground">
        {text}
      </p>
      {children}
    </div>
  );
}

const EMPTY_SELECTION: QueueSelection = { taskIds: new Set(), anchorId: null };

interface QueueSelection {
  taskIds: ReadonlySet<string>;
  anchorId: string | null;
}
