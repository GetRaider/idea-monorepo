"use client";

import { useId, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatEstimation, parseEstimation } from "@repo/api/todex";
import type { ExecutionQueueTask } from "@repo/api/todex";
import { cn, Switch } from "@repo/ui";

import {
  CalendarIcon,
  ClockIcon,
  HourglassIcon,
  PersonIcon,
  PlayIcon,
  SparkleIcon,
} from "@components/icons";
import { formatTimeOfDay } from "@lib/time-format";
import { todexClient } from "@lib/todex-client";
import { useTimeFormat } from "@lib/use-time-format";

import { StatusGlyph } from "../planning/task-board.ui";
import { useCalendarEnabled } from "../settings/use-calendar-enabled";
import { ExecutionSpaceTile, SegmentedControl } from "./execution.ui";
import type { FocusMode } from "./execution-time";
import { useSessionPreferences } from "./session-preferences";

/** Clock and goal of the session about to start with `tasks`, all of one Space. */
export function SessionSetup({
  tasks,
  mode,
  goalMinutes,
  isStarting,
  onMode,
  onGoalMinutes,
  onStart,
  onClear,
}: SessionSetupProps) {
  const [first] = tasks;
  if (!first) return null;
  const estimateMinutes = tasks.reduce((sum, task) => sum + task.estimation, 0);

  return (
    <div className="flex max-w-[620px] flex-col gap-3.5 p-4">
      <div className="flex items-center gap-2.5">
        <ExecutionSpaceTile spaceId={first.spaceId} size={28} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{first.spaceName}</p>
          <p className="text-xs text-[#b8b8bd]">
            {tasks.length} {tasks.length === 1 ? "task" : "tasks"} selected
          </p>
        </div>
      </div>
      <SetupField label="Who executes">
        <SegmentedControl
          label="Who executes"
          value="human"
          options={EXECUTOR_OPTIONS}
          onChange={() => undefined}
        />
      </SetupField>
      <SetupField label="Clock">
        <SegmentedControl
          label="Clock"
          value={mode}
          options={CLOCK_OPTIONS}
          onChange={onMode}
        />
      </SetupField>
      <SetupField label="Goal">
        <GoalChips
          goalMinutes={goalMinutes}
          estimateMinutes={estimateMinutes}
          onGoalMinutes={onGoalMinutes}
        />
      </SetupField>
      <p className="flex items-baseline gap-2 text-[13px] text-muted-foreground">
        <span className="bg-[linear-gradient(180deg,#fff_25%,#a3a3ac_115%)] bg-clip-text text-[34px] font-bold leading-tight tracking-[-0.02em] tabular-nums text-transparent">
          {formatEstimation(goalMinutes ?? estimateMinutes) || "0m"}
        </span>
        {mode === "timer"
          ? "counts down from the goal"
          : "counts up toward the goal"}
      </p>
      <ul className="flex flex-col">
        {tasks.map((task) => (
          <li
            key={task.id}
            className="flex min-h-7 items-center gap-2 text-[13px]"
          >
            <StatusGlyph status={task.status} />
            <span className="min-w-0 flex-1 truncate">{task.summary}</span>
            <span className="tabular-nums text-muted-foreground">
              {formatEstimation(task.estimation)}
            </span>
          </li>
        ))}
      </ul>
      <NextBlock spaceId={first.spaceId} spaceName={first.spaceName} />
      <SessionPreferenceSwitches />
      <button
        type="button"
        disabled={isStarting}
        className="primary-noise flex h-[38px] items-center justify-center gap-2 rounded-[10px] bg-[#e9e9ea] text-[13.5px] font-medium text-[#0b0b0c] hover:bg-[#f3f3f4] disabled:opacity-50"
        onClick={onStart}
      >
        <PlayIcon size={14} />
        Start {mode}
      </button>
      <button
        type="button"
        className="self-center text-[12.5px] text-muted-foreground hover:text-foreground"
        onClick={onClear}
      >
        Clear selection
      </button>
    </div>
  );
}

function SessionPreferenceSwitches() {
  const { preferences, setPreference } = useSessionPreferences();
  const id = useId();

  return (
    <div className="flex flex-col gap-2.5 text-[12.5px] text-muted-foreground">
      {PREFERENCE_SWITCHES.filter(
        ({ key }) => key !== "vibration" || "vibrate" in navigator,
      ).map(({ key, label, hint }) => (
        <div key={key} className="flex items-center justify-between">
          <label
            htmlFor={`${id}-${key}`}
            title={hint}
            className="cursor-pointer"
          >
            {label}
          </label>
          <Switch
            id={`${id}-${key}`}
            checked={preferences[key]}
            onCheckedChange={(value) => setPreference(key, value)}
          />
        </div>
      ))}
    </div>
  );
}

function GoalChips({
  goalMinutes,
  estimateMinutes,
  onGoalMinutes,
}: GoalChipsProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const isPreset = GOAL_PRESETS.some((minutes) => minutes === goalMinutes);
  const customMinutes = isPreset ? null : goalMinutes;

  function commit() {
    if (draft == null) return;
    setDraft(null);
    if (!draft.trim()) {
      if (customMinutes != null) onGoalMinutes(null);
      return;
    }
    const minutes = parseEstimation(draft);
    if (minutes == null || minutes <= 0) return;
    onGoalMinutes(Math.min(MAX_GOAL_MINUTES, minutes));
  }

  return (
    <div role="group" aria-label="Goal" className="flex flex-wrap gap-1.5">
      <GoalChip
        selected={goalMinutes == null}
        onClick={() => onGoalMinutes(null)}
      >
        Estimate · {formatEstimation(estimateMinutes) || "0m"}
      </GoalChip>
      {GOAL_PRESETS.map((minutes) => (
        <GoalChip
          key={minutes}
          selected={goalMinutes === minutes}
          onClick={() => onGoalMinutes(minutes)}
        >
          {formatEstimation(minutes)}
        </GoalChip>
      ))}
      <input
        aria-label="Custom goal, for example 45m or 1h 15m"
        placeholder="Custom"
        value={draft ?? (customMinutes ? formatEstimation(customMinutes) : "")}
        className={cn(
          "h-[26px] w-[92px] rounded-[7px] border border-dashed border-white/15 bg-[#0b0b0d] px-2.5 text-xs outline-none placeholder:text-[#6f6f76] focus:border-solid focus:border-white/25",
          customMinutes != null && "border-solid border-[#e6e6e9]",
        )}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
    </div>
  );
}

function GoalChip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "h-[26px] rounded-[7px] border border-white/[0.07] bg-white/[0.03] px-2.5 text-xs tabular-nums text-muted-foreground hover:text-foreground",
        selected &&
          "border-[#e6e6e9] bg-[#e6e6e9] text-[#080808] hover:text-[#080808]",
      )}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function SetupField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-[11.5px] font-medium text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

function NextBlock({
  spaceId,
  spaceName,
}: {
  spaceId: string;
  spaceName: string;
}) {
  const { enabled } = useCalendarEnabled();
  const timeFormat = useTimeFormat();
  const [now] = useState(() => new Date());
  const dayEnd = new Date(now);
  dayEnd.setHours(24, 0, 0, 0);
  const range = { from: now.toISOString(), to: dayEnd.toISOString() };
  const events = useQuery({
    queryKey: ["calendar-events", range.from, range.to],
    queryFn: () => todexClient.calendar.events.list(range),
    enabled,
  });
  const next = (events.data ?? [])
    .filter(
      (event) =>
        event.spaceId === spaceId &&
        !event.allDay &&
        !event.cancelled &&
        Date.parse(event.start) > now.getTime(),
    )
    .sort((left, right) => Date.parse(left.start) - Date.parse(right.start))[0];
  if (!next) return null;

  return (
    <p className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
      <CalendarIcon size={14} />
      Next {spaceName} block at{" "}
      {formatTimeOfDay(new Date(next.start), timeFormat)}
    </p>
  );
}

const GOAL_PRESETS = [25, 50, 90];
const MAX_GOAL_MINUTES = 24 * 60;

const EXECUTOR_OPTIONS = [
  { value: "human", label: "Human", icon: <PersonIcon /> },
  {
    value: "agent",
    label: "AI Agent",
    icon: <SparkleIcon />,
    badge: "Soon",
    disabledReason: "AI Agent execution is coming soon",
  },
] as const;

const PREFERENCE_SWITCHES = [
  { key: "focusOnStart", label: "Open focus mode on start", hint: undefined },
  {
    key: "sound",
    label: "Sound",
    hint: "A soft chime when a session starts, reaches its goal and ends",
  },
  { key: "vibration", label: "Vibration", hint: "On devices that support it" },
] as const;

const CLOCK_OPTIONS = [
  { value: "stopwatch", label: "Stopwatch", icon: <ClockIcon /> },
  { value: "timer", label: "Timer", icon: <HourglassIcon /> },
] as const;

interface SessionSetupProps {
  tasks: ExecutionQueueTask[];
  mode: FocusMode;
  /** null: the sum of the estimates. */
  goalMinutes: number | null;
  isStarting: boolean;
  onMode: (mode: FocusMode) => void;
  onGoalMinutes: (minutes: number | null) => void;
  onStart: () => void;
  onClear: () => void;
}

interface GoalChipsProps {
  goalMinutes: number | null;
  estimateMinutes: number;
  onGoalMinutes: (minutes: number | null) => void;
}
