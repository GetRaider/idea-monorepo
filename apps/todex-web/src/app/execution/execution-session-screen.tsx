"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { TaskStatus } from "@repo/api/todex";
import { ConfirmDialog, Spinner } from "@repo/ui";

import { ExecutionCanvas } from "./execution-canvas";
import { ExecutionFocusView } from "./execution-focus-view";
import { useExecution } from "./execution-provider";
import { readSelectedTask, writeSelectedTask } from "./execution-selection";
import {
  extendGoalMinutes,
  isFinishedTask,
  sessionClockSeconds,
} from "./execution-time";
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
    actions: { pause, resume, complete, setGoalMinutes, setCounting },
    meta: { tracking, mode, goalMinutes, sessionElapsedSeconds, isCompleting },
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

  function select(taskId: string, openDetails = false) {
    if (!session) return;
    setSelectedTaskId(taskId);
    writeSelectedTask(session.id, taskId);
    const next = new URLSearchParams(params.toString());
    next.set("task", taskId);
    if (openDetails) next.set("view", "workspace");
    router.replace("/execution/session?" + next.toString());
  }

  async function finishSelected() {
    if (!selectedTask) return;
    const next = await finishTask(selectedTask.id);
    if (next) select(next.id);
  }

  function extend(minutes: number) {
    if (goalMinutes == null) return;
    setGoalMinutes(
      extendGoalMinutes({
        goalMinutes,
        elapsedSeconds: sessionElapsedSeconds,
        addMinutes: minutes,
      }),
    );
  }

  if (!session) return <Spinner delay={150} className="flex-1" />;

  const sessionTitle = session.title;
  const clockSeconds = sessionClockSeconds({
    mode,
    elapsedSeconds: sessionElapsedSeconds,
    goalMinutes,
  });
  const completedTasks = tasks.filter(
    (task) => task.status === TaskStatus.DONE,
  ).length;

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
          sessionTitle={sessionTitle}
          tasks={tasks}
          activeTask={selectedTask}
          mode={mode}
          goalMinutes={goalMinutes}
          clockSeconds={clockSeconds}
          elapsedSeconds={sessionElapsedSeconds}
          tracking={tracking}
          isCompleting={isCompleting}
          completedTasks={completedTasks}
          onExit={() => setFocusView(false)}
          onOpenDetails={(taskId) => select(taskId, true)}
          onSwitchTask={(taskId) => {
            if (taskId) select(taskId);
          }}
          onExtend={extend}
          onPause={pause}
          onResume={resume}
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
            onFinish={() => void finishSelected()}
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
