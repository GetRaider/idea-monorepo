"use client";

import type { CSSProperties, ReactNode } from "react";
import { formatEstimation } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { FocusIcon } from "@components/icons";

import { TaskCard } from "../planning/task-section.ui";
import { highlightedCardClassName } from "./execution.ui";
import { useExecution } from "./execution-provider";
import {
  extendGoalMinutes,
  formatGoalClock,
  openEstimateMinutes,
  sessionRingProgress,
} from "./execution-time";

export function SessionClock({ onFocus, onFinish }: SessionClockProps) {
  const {
    state: { tasks },
    actions: { pause, resume },
    meta: { tracking, mode, goalMinutes, sessionElapsedSeconds, isCompleting },
  } = useExecution();
  const isTimer = mode === "timer";
  const goal = formatEstimation(goalMinutes) || "0m";
  const reached =
    goalMinutes != null && sessionElapsedSeconds >= goalMinutes * 60;
  const percent =
    sessionRingProgress({
      mode,
      elapsedSeconds: sessionElapsedSeconds,
      goalMinutes,
    }) * 100;
  const totalMinutes = tasks.reduce((sum, task) => sum + task.estimation, 0);

  return (
    <TaskCard
      title={isTimer ? "Timer" : "Stopwatch"}
      contentClassName={highlightedCardClassName}
      header={
        <span className="ml-auto rounded-full border border-white/25 px-3 py-1 text-[12.5px]">
          {tracking ? "Running" : "Paused"}
        </span>
      }
    >
      <div className="px-4 py-[18px] text-center">
        <p
          className={cn(
            "mb-1.5 text-xs text-muted-foreground",
            reached && (isTimer ? "text-[#f0c674]" : "text-[#8fe0a8]"),
          )}
        >
          {goalLabel({ isTimer, reached, goal })}
        </p>
        <p
          role="timer"
          className={cn(
            "font-mono text-[40px] font-medium leading-tight tabular-nums",
            reached && (isTimer ? "text-[#f0c674]" : "text-[#c4f2d2]"),
          )}
        >
          {formatGoalClock({
            mode,
            elapsedSeconds: sessionElapsedSeconds,
            goalMinutes,
          })}
        </p>
        <div
          role="progressbar"
          aria-label="Share of the goal"
          aria-valuenow={Math.round(percent)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mb-2.5 mt-3 h-1.5 overflow-hidden rounded-[3px] bg-[#26262b]"
        >
          <div
            className={cn(
              "h-full w-[var(--goal-share)] rounded-[3px] bg-[#d8d8dc]",
              reached && (isTimer ? "bg-[#f0c674]" : "bg-[#8fe0a8]"),
            )}
            style={{ "--goal-share": `${percent}%` } as CSSProperties}
          />
        </div>
        <p className="flex justify-center gap-4 text-[12.5px] tabular-nums text-muted-foreground">
          <Total label="Total estimate" minutes={totalMinutes} />
          <Total label="Left" minutes={openEstimateMinutes(tasks)} />
        </p>
        {reached && isTimer ? <ExtendGoal /> : null}
        <div className="mt-3.5 flex flex-wrap justify-center gap-2">
          <SessionButton onClick={tracking ? pause : resume}>
            {tracking ? "Pause" : "Resume"}
          </SessionButton>
          <SessionButton onClick={onFocus}>
            <FocusIcon size={13} />
            Focus mode
          </SessionButton>
          <SessionButton disabled={isCompleting} onClick={onFinish}>
            Finish
          </SessionButton>
        </div>
      </div>
    </TaskCard>
  );
}

export function ExtendGoal() {
  const {
    actions: { setGoalMinutes },
    meta: { goalMinutes, sessionElapsedSeconds },
  } = useExecution();

  return (
    <div className="mt-3 flex items-center justify-center gap-2 text-[12.5px] text-muted-foreground">
      Extend
      {EXTEND_MINUTES.map((minutes) => (
        <SessionButton
          key={minutes}
          onClick={() =>
            setGoalMinutes(
              extendGoalMinutes({
                goalMinutes: goalMinutes ?? 0,
                elapsedSeconds: sessionElapsedSeconds,
                addMinutes: minutes,
              }),
            )
          }
        >
          +{minutes}m
        </SessionButton>
      ))}
    </div>
  );
}

export function SessionButton({
  size = "small",
  disabled,
  onClick,
  children,
}: {
  size?: "small" | "large";
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      className={cn(
        "flex h-[26px] items-center gap-1.5 rounded-[9px] border border-[#2a2a2f] bg-[linear-gradient(180deg,#232327,#1a1a1d)] px-2.5 text-[12.5px] text-[#e6e6e9] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] hover:border-[#35353b] hover:text-white disabled:opacity-50",
        size === "large" && "h-9 rounded-[10px] px-4 text-[13.5px] font-medium",
      )}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function Total({ label, minutes }: { label: string; minutes: number }) {
  return (
    <span>
      {label}{" "}
      <span className="ml-0.5 font-semibold text-foreground">
        {formatEstimation(minutes) || "0m"}
      </span>
    </span>
  );
}

function goalLabel({
  isTimer,
  reached,
  goal,
}: {
  isTimer: boolean;
  reached: boolean;
  goal: string;
}) {
  if (isTimer)
    return reached ? "Time is up · overtime" : `Remaining of ${goal}`;
  return reached ? `Goal of ${goal} reached` : `Elapsed · goal ${goal}`;
}

const EXTEND_MINUTES = [15, 30];

interface SessionClockProps {
  onFocus: () => void;
  onFinish: () => void;
}
