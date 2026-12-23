"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { formatEstimation } from "@repo/api/todex";
import {
  cn,
  ConfirmDialog,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/ui";
import { usePresence } from "@repo/ui/lib/use-presence";

import { useExecution } from "@/app/execution/execution-provider";
import {
  formatGoalClock,
  isCountingTime,
  isFinishedTask,
} from "@/app/execution/execution-time";

import {
  ChevronIcon,
  BoltIcon,
  FocusIcon,
  PauseIcon,
  PlayIcon,
  StopIcon,
} from "../icons";

export function SessionPill() {
  const [finishOpen, setFinishOpen] = useState(false);
  const {
    state: { session, tasks },
    actions: { pause, resume, complete, setCounting },
    meta: { tracking, mode, goalMinutes, sessionElapsedSeconds, isCompleting },
  } = useExecution();
  const [heldSession, setHeldSession] = useState(session);

  useEffect(() => {
    if (session) setHeldSession(session);
  }, [session]);

  const shown = session ?? heldSession;
  if (!shown) return null;

  const title = shown.title;
  const goal = formatEstimation(goalMinutes) || "0m";
  const clock = formatGoalClock({
    mode,
    elapsedSeconds: sessionElapsedSeconds,
    goalMinutes,
  });
  const totalMinutes = tasks.reduce((sum, task) => sum + task.estimation, 0);
  const isReached =
    goalMinutes != null && sessionElapsedSeconds >= goalMinutes * 60;
  const tone = isReached
    ? mode === "timer"
      ? PILL_TONES.timeUp
      : PILL_TONES.goalReached
    : tracking
      ? PILL_TONES.running
      : PILL_TONES.paused;

  return (
    <ExecutionStatusPresence
      open={session != null}
      onExited={() => setHeldSession(null)}
    >
      {(state, statusRef) => (
        <>
          <span
            ref={statusRef}
            data-state={state}
            className={cn(
              "mr-2 flex h-[30px] items-center overflow-hidden rounded-[9px] border transition-colors duration-700",
              tone.pill,
              "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:slide-in-from-top-2 data-[state=closed]:slide-out-to-top-2 duration-base data-[state=open]:ease-out-soft data-[state=closed]:ease-in-soft fill-mode-both motion-reduce:animate-none",
            )}
          >
            <button
              type="button"
              title={tracking ? "Pause" : "Resume"}
              aria-label={tracking ? "Pause session" : "Resume session"}
              className={cn(
                "grid h-full w-[30px] shrink-0 place-items-center border-r hover:bg-white/5",
                tone.button,
              )}
              onClick={tracking ? pause : resume}
            >
              {tracking ? <PauseIcon size={13} /> : <PlayIcon size={13} />}
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={`Session menu: ${title}`}
                  className={cn(
                    "flex h-full min-w-0 items-center gap-2 pl-2.5 pr-2 text-[12.5px] hover:bg-white/[0.03]",
                    tone.text,
                  )}
                >
                  <span className="font-mono tabular-nums">{clock}</span>
                  <span className="max-w-[220px] truncate max-md:hidden">
                    {title}
                  </span>
                  <ChevronIcon
                    size={12}
                    className="shrink-0 rotate-90 opacity-60"
                  />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-[290px]">
                <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                  {mode === "timer" ? "Timer" : "Stopwatch"} · goal {goal}
                </DropdownMenuLabel>
                <div className="flex items-baseline gap-2 px-2 pb-2">
                  <span className="font-mono text-2xl tabular-nums">
                    {clock}
                  </span>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {tracking ? "Running" : "Paused"} · total estimate{" "}
                    {formatEstimation(totalMinutes) || "0m"}
                  </span>
                </div>
                <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                  Time counts for
                </DropdownMenuLabel>
                {tasks.map((task) => (
                  <DropdownMenuCheckboxItem
                    key={task.id}
                    checked={isCountingTime(task)}
                    disabled={isFinishedTask(task)}
                    onCheckedChange={(checked) =>
                      setCounting(task.id, checked === true)
                    }
                    onSelect={(event) => event.preventDefault()}
                  >
                    <span className="min-w-0 flex-1 truncate">
                      {task.summary}
                    </span>
                    <span className="ml-2 text-xs tabular-nums text-muted-foreground">
                      {task.taskKey}
                    </span>
                  </DropdownMenuCheckboxItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={tracking ? pause : resume}>
                  {tracking ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
                  {tracking ? "Pause" : "Resume"}
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/execution/session">
                    <BoltIcon size={14} />
                    Open session
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/execution/session?view=focus">
                    <FocusIcon size={14} />
                    Focus mode
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={isCompleting}
                  className="text-destructive focus:text-destructive"
                  onSelect={() => setFinishOpen(true)}
                >
                  <StopIcon size={14} />
                  Finish session
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </span>
          {finishOpen ? (
            <ConfirmDialog
              title="Finish execution"
              description="Unfinished tasks stay as they are. This session is saved to History."
              confirmLabel="Finish"
              onConfirm={() => {
                complete();
                setFinishOpen(false);
              }}
              onClose={() => setFinishOpen(false)}
            />
          ) : null}
        </>
      )}
    </ExecutionStatusPresence>
  );
}

function ExecutionStatusPresence({
  open,
  onExited,
  children,
}: ExecutionStatusPresenceProps) {
  const { state, requestClose, ref } = usePresence({ onExited, exitMs: 200 });

  useEffect(() => {
    if (!open) requestClose();
  }, [open, requestClose]);

  return children(state, ref);
}

const PILL_TONES = {
  running: {
    pill: "border-[#2c4434] bg-[#16201a]",
    button: "border-[#2c4434] text-[#cfeedd]",
    text: "text-[#cfeedd]",
  },
  paused: {
    pill: "border-[#4a4030] bg-[#201c14]",
    button: "border-[#4a4030] text-[#e8c27a]",
    text: "text-[#e8d6b0]",
  },
  goalReached: {
    pill: "border-[#8fe0a8]/55 bg-[#8fe0a8]/10",
    button: "border-[#8fe0a8]/30 text-[#c4f2d2]",
    text: "text-[#c4f2d2]",
  },
  timeUp: {
    pill: "border-[#f0c674]/55 bg-[#f0c674]/10",
    button: "border-[#f0c674]/30 text-[#f3d9a0]",
    text: "text-[#f3d9a0]",
  },
};

interface ExecutionStatusPresenceProps {
  open: boolean;
  onExited: () => void;
  children: (
    state: "open" | "closed",
    statusRef: (node: HTMLElement | null) => void,
  ) => ReactNode;
}
