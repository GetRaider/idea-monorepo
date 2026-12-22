"use client";

import { useState } from "react";
import {
  CalendarCheck,
  CalendarDays,
  CheckSquare,
  CircleDot,
  Clock,
  Flag,
  Hash,
  Layers,
  Timer,
} from "lucide-react";
import { Button } from "@repo/ui";
import { TaskPriority, type Task } from "@repo/api/todex";

import { PriorityGlyph, StatusGlyph } from "../planning/task-board.ui";
import { STATUS_LABEL, STATUS_ORDER } from "../planning/task-helpers";
import type { CalendarBlock } from "./calendar-blocks";
import {
  CardKind,
  DateTimeValue,
  InlineSelect,
  LabelRow,
  QuickCard,
  SpaceSelect,
  TitleField,
} from "./calendar-panel-ui";
import { TaskEventsPicker } from "./calendar-task-events-picker";
import { formatEstimate } from "./calendar-task-scope";
import {
  taskPatch,
  type TaskDraft,
  type TaskPatch,
} from "./calendar-task-helpers";

/** Quick editor next to a clicked task block: the event card's frame with task fields. */
export function CalendarTaskPreview({
  position,
  block,
  task,
  boards,
  onClose,
  onMore,
  onSave,
}: {
  position: { left: number; top: number; maxHeight: number };
  block: CalendarBlock;
  task: Task | null;
  boards: { id: string; name: string; color?: string | null }[];
  onClose: () => void;
  onMore: () => void;
  onSave: (patch: TaskPatch) => Promise<void>;
}) {
  const [draft, setDraft] = useState<TaskDraft>(() => ({
    title: task?.summary ?? block.title,
    start: block.start.toISOString(),
    end: block.end.toISOString(),
    status: task?.status ?? "todo",
    priority: task?.priority ?? TaskPriority.MEDIUM,
    spaceId: task?.spaceId ?? null,
    estimation: task?.estimation ?? null,
  }));
  const [pending, setPending] = useState(false);
  const patch = taskPatch(draft, {
    title: task?.summary ?? block.title,
    start: block.start.toISOString(),
    end: block.end.toISOString(),
    status: task?.status ?? draft.status,
    priority: task?.priority ?? draft.priority,
    spaceId: task?.spaceId ?? null,
    estimation: task?.estimation ?? null,
  });
  const canSave =
    Boolean(task) &&
    Object.keys(patch).length > 0 &&
    draft.title.trim().length > 0 &&
    Date.parse(draft.start) < Date.parse(draft.end);

  return (
    <QuickCard
      className="calendar-event-preview"
      label="Task"
      header={<CardKind icon={CheckSquare}>Task</CardKind>}
      position={position}
      title={
        <TitleField
          value={draft.title}
          placeholder="Task title"
          onChange={(title) => setDraft((current) => ({ ...current, title }))}
        />
      }
      onClose={onClose}
      onMore={onMore}
      onSubmit={() => {
        if (!canSave || pending) return;
        setPending(true);
        void onSave(patch).finally(() => setPending(false));
      }}
      footer={
        <>
          {task ? (
            <span className="mr-auto px-1 text-xs tabular-nums text-muted-foreground">
              {task.taskKey}
            </span>
          ) : null}
          <Button
            type="submit"
            size="sm"
            variant="solid"
            loading={pending}
            disabled={!canSave}
          >
            Save
          </Button>
        </>
      }
    >
      <TaskFieldRows
        draft={draft}
        task={task}
        boards={boards}
        onChange={(change) =>
          setDraft((current) => ({ ...current, ...change }))
        }
      />
    </QuickCard>
  );
}

/** Date, Time, Status, Priority, Space and Estimate rows shared by the card and the panel. */
export function TaskFieldRows({
  draft,
  task,
  boards,
  showKey,
  onChange,
}: {
  draft: TaskDraft;
  task: Task | null;
  boards: { id: string; name: string; color?: string | null }[];
  showKey?: boolean;
  onChange: (change: Partial<TaskDraft>) => void;
}) {
  return (
    <>
      <LabelRow icon={CalendarDays} label="Date">
        <DateTimeValue
          part="date"
          start={draft.start}
          end={draft.end}
          allDay={false}
          onChange={onChange}
        />
      </LabelRow>
      <LabelRow icon={Clock} label="Time">
        <DateTimeValue
          part="time"
          showDuration
          start={draft.start}
          end={draft.end}
          allDay={false}
          onChange={onChange}
        />
      </LabelRow>
      <LabelRow icon={CircleDot} label="Status">
        <InlineSelect
          label="Status"
          value={draft.status}
          leading={<StatusGlyph status={draft.status} />}
          options={STATUS_ORDER.map((status) => ({
            value: status,
            label: STATUS_LABEL[status],
          }))}
          onChange={(status) => onChange({ status: status as Task["status"] })}
        />
      </LabelRow>
      <LabelRow icon={Flag} label="Priority">
        <InlineSelect
          label="Priority"
          value={draft.priority}
          leading={<PriorityGlyph priority={draft.priority} />}
          options={PRIORITY_OPTIONS}
          onChange={(priority) =>
            onChange({ priority: priority as Task["priority"] })
          }
        />
      </LabelRow>
      <LabelRow icon={Layers} label="Space">
        <SpaceSelect
          boards={boards}
          spaceId={draft.spaceId}
          disabled={!task}
          requireSpace
          onChange={(spaceId) => {
            if (spaceId) onChange({ spaceId });
          }}
        />
      </LabelRow>
      <LabelRow icon={Timer} label="Estimate">
        <InlineSelect
          label="Estimate"
          value={draft.estimation ? String(draft.estimation) : NO_ESTIMATE}
          disabled={!task}
          options={estimateOptions(draft.estimation)}
          onChange={(value) =>
            onChange({
              estimation: value === NO_ESTIMATE ? null : Number(value),
            })
          }
        />
      </LabelRow>
      {task ? (
        <LabelRow icon={CalendarCheck} label="Events">
          <TaskEventsPicker task={task} />
        </LabelRow>
      ) : null}
      {showKey && task ? (
        <LabelRow icon={Hash} label="Key">
          <span className="flex h-8 items-center px-1.5 text-sm tabular-nums text-muted-foreground">
            {task.taskKey}
          </span>
        </LabelRow>
      ) : null}
    </>
  );
}

const NO_ESTIMATE = "none";
const ESTIMATE_MINUTES = [15, 30, 45, 60, 90, 120, 180, 240, 360, 480];

/** Preset lengths, plus the task's own estimate when it is not one of them. */
function estimateOptions(current: number | null) {
  const minutes =
    current && !ESTIMATE_MINUTES.includes(current)
      ? [...ESTIMATE_MINUTES, current].sort((left, right) => left - right)
      : ESTIMATE_MINUTES;
  return [
    // An estimate can't be cleared once set, so "None" only shows while there is none.
    ...(current ? [] : [{ value: NO_ESTIMATE, label: "None" }]),
    ...minutes.map((value) => ({
      value: String(value),
      label: formatEstimate(value),
    })),
  ];
}

const PRIORITY_OPTIONS = [
  { value: TaskPriority.LOW, label: "Low" },
  { value: TaskPriority.MEDIUM, label: "Medium" },
  { value: TaskPriority.HIGH, label: "High" },
  { value: TaskPriority.CRITICAL, label: "Critical" },
];
