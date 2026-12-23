"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { formatEstimation } from "@repo/api/todex";
import type { ExecutionSession } from "@repo/api/todex";
import { cn } from "@repo/ui";

import {
  CheckIcon,
  FocusIcon,
  PauseIcon,
  PlayIcon,
  StopIcon,
} from "@components/icons";

import { ExecutionSpaceTile } from "./execution.ui";
import { useExecution } from "./execution-provider";
import {
  formatGoalClock,
  isCountingTime,
  isFinishedTask,
  openEstimateMinutes,
} from "./execution-time";
import { ExtendGoal, SessionButton } from "./session-clock";

/** The running session over the whole window. */
export function ExecutionFocusView({
  session,
  onExit,
  onTaskDone,
  onFinish,
}: ExecutionFocusViewProps) {
  const {
    state: { tasks },
    actions: { pause, resume, setCounting },
    meta: { tracking, mode, goalMinutes, sessionElapsedSeconds, isCompleting },
  } = useExecution();
  const rootRef = useRef<HTMLDivElement>(null);
  const exitRef = useRef(onExit);
  exitRef.current = onExit;

  useEffect(() => {
    const previous = document.activeElement;
    rootRef.current?.focus();
    // Capture: a dialog above is still open when Esc arrives here and keeps it.
    const onKeyDown = (event: KeyboardEvent) => {
      const root = rootRef.current;
      if (!root || hasLayerAbove(root)) return;
      if (event.key === "Escape") {
        event.stopPropagation();
        exitRef.current();
      }
      if (event.key === "Tab") keepFocusInside(root, event);
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);

  const spaceName = tasks[0]?.spaceName;
  const counting = tasks.filter(isCountingTime);
  const [current] = counting;
  const reached =
    goalMinutes != null && sessionElapsedSeconds >= goalMinutes * 60;
  const reachedTone = mode === "timer" ? "text-[#f0c674]" : "text-[#8fe0a8]";
  const totalMinutes = tasks.reduce((sum, task) => sum + task.estimation, 0);

  return createPortal(
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Focus mode"
      tabIndex={-1}
      className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-[#08080a] bg-[radial-gradient(70%_60%_at_50%_35%,#17171b,#08080a)] text-foreground outline-none"
    >
      <header className="flex items-center gap-2 px-6 py-4 text-[13px] text-muted-foreground">
        <ExecutionSpaceTile spaceId={session.spaceId} size={22} />
        <span className="truncate">{spaceName}</span>
        <span aria-hidden>·</span>
        <span className="mr-auto whitespace-nowrap">
          {mode === "timer" ? "Timer" : "Stopwatch"} · goal{" "}
          {formatEstimation(goalMinutes) || "0m"}
        </span>
        <SessionButton onClick={onExit}>
          <FocusIcon size={12} />
          Exit focus
        </SessionButton>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center gap-5 p-6">
        <p className="text-xs uppercase tracking-[0.08em] text-[#8d8d93]">
          {tracking ? "Working on" : "Paused"}
        </p>
        <div className="flex flex-col items-center gap-1.5 text-center">
          {counting.map((task) => (
            <p
              key={task.id}
              className="flex max-w-[640px] items-baseline gap-2.5 text-xl font-semibold"
            >
              <span className="whitespace-nowrap tabular-nums text-[#c9c9ce]">
                {task.taskKey}
              </span>
              <span className="min-w-0 break-words">{task.summary}</span>
            </p>
          ))}
          {counting.length === 0 ? (
            <p className="text-xl font-semibold text-muted-foreground">
              No task checked. Time is not counted.
            </p>
          ) : null}
        </div>
        <p
          role="timer"
          aria-label={mode === "timer" ? "Time remaining" : "Elapsed time"}
          className={cn(
            "bg-[linear-gradient(180deg,#fff_25%,#a3a3ac_115%)] bg-clip-text font-mono text-[clamp(3.25rem,14vw,6rem)] leading-none tracking-[0.02em] tabular-nums text-transparent",
            reached && ["bg-none", reachedTone],
          )}
        >
          {formatGoalClock({
            mode,
            elapsedSeconds: sessionElapsedSeconds,
            goalMinutes,
          })}
        </p>
        {reached ? (
          <div className="flex flex-col items-center">
            <p className={cn("text-sm", reachedTone)}>
              {mode === "timer" ? "Time is up · overtime" : "Goal reached"}
            </p>
            {mode === "timer" ? <ExtendGoal /> : null}
          </div>
        ) : null}
        <p className="flex flex-wrap justify-center gap-x-6 gap-y-1 text-[13.5px] tabular-nums text-muted-foreground">
          <Stat label="Total estimate">
            {formatEstimation(totalMinutes) || "0m"}
          </Stat>
          <Stat label="Left by estimate">
            {formatEstimation(openEstimateMinutes(tasks)) || "0m"}
          </Stat>
          <Stat label="Done">
            {tasks.filter(isFinishedTask).length}/{tasks.length}
          </Stat>
        </p>
        <div className="flex flex-wrap justify-center gap-2.5">
          <SessionButton size="large" onClick={tracking ? pause : resume}>
            {tracking ? <PauseIcon size={13} /> : <PlayIcon size={13} />}
            {tracking ? "Pause" : "Resume"}
          </SessionButton>
          {current ? (
            <button
              type="button"
              className="primary-noise flex h-9 items-center gap-1.5 rounded-[10px] bg-[#e9e9ea] px-4 text-[13.5px] font-medium text-[#0b0b0c] hover:bg-[#f3f3f4]"
              onClick={() => onTaskDone(current.id)}
            >
              <CheckIcon size={13} />
              Done: {current.taskKey}
            </button>
          ) : null}
          <SessionButton
            size="large"
            disabled={isCompleting}
            onClick={onFinish}
          >
            <StopIcon size={13} />
            Finish
          </SessionButton>
        </div>
        <div
          role="group"
          aria-label="Tasks time counts for"
          className="mt-1.5 flex max-w-[640px] flex-wrap justify-center gap-1.5"
        >
          {tasks.map((task) => {
            const isCounting = isCountingTime(task);
            const isFinished = isFinishedTask(task);
            return (
              <button
                key={task.id}
                type="button"
                role="checkbox"
                aria-checked={isCounting}
                title={task.summary}
                disabled={isFinished}
                className={cn(
                  "flex h-[30px] items-center gap-[7px] rounded-lg border border-[#26262b] px-2.5 text-[12.5px] tabular-nums text-muted-foreground enabled:hover:text-foreground",
                  isCounting &&
                    "border-[#3a3a40] bg-white/[0.03] text-foreground",
                  isFinished && "line-through opacity-55",
                )}
                onClick={() => setCounting(task.id, !isCounting)}
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-4 place-items-center rounded-[5px] border-[1.5px] border-[#535359] text-[#080808]",
                    isCounting && "border-[#8fe0a8] bg-[#8fe0a8]",
                  )}
                >
                  {isCounting ? <CheckIcon size={11} /> : null}
                </span>
                {task.taskKey} · {formatEstimation(task.estimation)}
              </button>
            );
          })}
        </div>
      </main>
    </div>,
    document.body,
  );
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span>
      {label}
      <span className="ml-1.5 font-semibold text-foreground">{children}</span>
    </span>
  );
}

function hasLayerAbove(root: HTMLElement) {
  return Array.from(
    document.querySelectorAll('[role="dialog"], [role="menu"]'),
  ).some((layer) => layer !== root);
}

function keepFocusInside(root: HTMLElement, event: KeyboardEvent) {
  const buttons = Array.from(
    root.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"),
  );
  const first = buttons[0];
  const last = buttons[buttons.length - 1];
  const active = document.activeElement;
  const isLeaving =
    !root.contains(active) ||
    active === (event.shiftKey ? first : last) ||
    (event.shiftKey && active === root);
  if (!isLeaving) return;
  event.preventDefault();
  (event.shiftKey ? last : first)?.focus();
}

interface ExecutionFocusViewProps {
  session: ExecutionSession;
  onExit: () => void;
  onTaskDone: (taskId: string) => void;
  onFinish: () => void;
}
