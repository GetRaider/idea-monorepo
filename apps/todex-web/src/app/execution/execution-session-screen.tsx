"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ConfirmDialog, Spinner } from "@repo/ui";

import { ExecutionCanvas } from "./execution-canvas";
import { ExecutionFocusView } from "./execution-focus-view";
import { useExecution } from "./execution-provider";
import { readSelectedTask, writeSelectedTask } from "./execution-selection";
import { isFinishedTask } from "./execution-time";
import { SessionClock } from "./session-clock";
import { SessionNotes } from "./session-notes";
import { SessionTask } from "./session-task";
import { SessionTasks } from "./session-tasks";
import { useFinishSessionTask } from "./use-finish-session-task";

export function ExecutionSessionScreen() {
  return (
    <Suspense fallback={<Spinner delay={150} className="flex-1" />}>
      <SessionScreenBody />
    </Suspense>
  );
}

function SessionScreenBody() {
  const router = useRouter();
  const params = useSearchParams();
  const {
    state: { session, tasks, focused, isLoading },
    actions: { complete, setCounting },
  } = useExecution();

  const finishTask = useFinishSessionTask();
  const [finishOpen, setFinishOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const sessionId = session?.id;
  const isFocusView = params.get("view") === "focus";

  const firstTask =
    tasks.find((task) => task.id === params.get("task")) ??
    focused ??
    tasks.find((task) => !isFinishedTask(task)) ??
    tasks[0] ??
    null;
  const selectedTask =
    tasks.find((task) => task.id === selectedTaskId) ?? firstTask;

  // Chosen once per session: starting or stopping time must not switch the task.
  const firstTaskId = firstTask?.id ?? null;
  useEffect(() => {
    if (!sessionId) return;
    const stored = readSelectedTask();
    setSelectedTaskId(
      params.has("task") || stored?.sessionId !== sessionId
        ? firstTaskId
        : (stored.taskId ?? firstTaskId),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  useEffect(() => {
    if (isLoading || session) return;
    router.replace("/execution");
  }, [isLoading, session, router]);

  function setFocusView(enabled: boolean) {
    const next = new URLSearchParams(params.toString());
    if (enabled) next.set("view", "focus");
    else next.delete("view");
    router.replace(
      "/execution/session" + (next.size ? "?" + next.toString() : ""),
    );
  }

  function select(taskId: string) {
    if (!session) return;
    setSelectedTaskId(taskId);
    writeSelectedTask(session.id, taskId);
    const next = new URLSearchParams(params.toString());
    next.set("task", taskId);
    router.replace("/execution/session?" + next.toString());
  }

  async function finishAndGoOn(taskId: string) {
    const next = await finishTask(taskId);
    if (next) select(next.id);
  }

  if (!session) return <Spinner delay={150} className="flex-1" />;

  const finishDialog = finishOpen ? (
    <ConfirmDialog
      title="Finish execution"
      description="Unfinished tasks stay as they are. This session is saved to History."
      confirmLabel="Finish"
      onConfirm={() => complete()}
      onClose={() => setFinishOpen(false)}
    />
  ) : null;

  if (isFocusView) {
    return (
      <>
        <ExecutionFocusView
          session={session}
          onExit={() => setFocusView(false)}
          onTaskDone={(taskId) => void finishAndGoOn(taskId)}
          onFinish={() => setFinishOpen(true)}
        />
        {finishDialog}
      </>
    );
  }

  return (
    <ExecutionCanvas>
      <div className="grid items-start gap-3.5 min-[1181px]:grid-cols-[minmax(0,1fr)_340px]">
        {selectedTask ? (
          <SessionTask
            task={selectedTask}
            position={`${tasks.indexOf(selectedTask) + 1} of ${tasks.length}`}
            notes={<SessionNotes key={session.id} session={session} />}
            onFinish={() => void finishAndGoOn(selectedTask.id)}
            onCounting={(counting) => setCounting(selectedTask.id, counting)}
          />
        ) : null}
        <div className="flex min-w-0 flex-col gap-3.5">
          <SessionClock
            onFocus={() => setFocusView(true)}
            onFinish={() => setFinishOpen(true)}
          />
          <SessionTasks
            session={session}
            selectedTaskId={selectedTask?.id ?? null}
            onSelect={select}
          />
        </div>
      </div>
      {finishDialog}
    </ExecutionCanvas>
  );
}
