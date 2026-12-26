"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarCheck,
  CalendarDays,
  CalendarX2,
  CheckSquare,
  CircleDot,
  Clock,
  ExternalLink,
  Flag,
  Layers,
  Timer,
  Trash2,
} from "lucide-react";

import { TaskPriority, type Task } from "@repo/api/todex";

import { Button } from "@components/ui";
import { tasksUrlHelper } from "@/helpers/tasks-url.helper";
import { toast } from "@lib/toast";

import { DeleteTaskDialog } from "../planning/delete-task-dialog";
import { ScheduleTimes } from "../planning/schedule-editor";
import { scheduleDraft, slotFromDraft } from "../planning/schedule-slot";
import { PriorityGlyph, StatusGlyph } from "../planning/task-board.ui";
import { STATUS_LABEL, STATUS_ORDER } from "../planning/task-helpers";
import type { CalendarBlock } from "./calendar-blocks";
import { DEFAULT_TASK_MINUTES } from "./calendar-popover";
import type { EventPreview } from "./calendar-event-preview";
import {
  CardKind,
  DateTimeValue,
  InlineSelect,
  LabelRow,
  PanelIconButton,
  QuickCard,
  SpaceSelect,
  TitleField,
} from "./calendar-panel-ui";
import { useCalendar } from "./calendar-provider";
import { sanitizeTaskDescription } from "./calendar-task-description";
import { TaskEventsPicker } from "./calendar-task-events-picker";
import { formatEstimate } from "./calendar-task-scope";
import { taskPatch, type TaskDraft } from "./calendar-task-helpers";

/** Editor next to a clicked task; same frame as the event card. */
export function CalendarTaskPreview({
  preview,
  blocked,
  onClose,
  onDirty,
}: CalendarTaskPreviewProps) {
  const {
    state: { tasks, boards },
    actions: { updateTask, removeTask, removeTaskSlot },
  } = useCalendar();
  const router = useRouter();
  const { block } = preview;
  const task = tasks.find((item) => item.id === block.taskId) ?? null;
  // Read once: a refetch must not change what counts as edited.
  const [initial] = useState(() => taskDraft(block, task));
  const [draft, setDraft] = useState(initial);
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const patch = taskPatch(draft, initial);
  const dirty = Object.keys(patch).length > 0;
  const canSave =
    Boolean(task) &&
    dirty &&
    draft.title.trim().length > 0 &&
    Date.parse(draft.start) < Date.parse(draft.end);

  useEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);

  function change(fields: Partial<TaskDraft>) {
    setDraft((current) => ({ ...current, ...fields }));
  }

  function save() {
    if (!task || !canSave || pending) return;
    setPending(true);
    void updateTask(task.id, { slotId: block.slotId, ...patch })
      .then(onClose)
      .catch(() => undefined)
      .finally(() => setPending(false));
  }

  function removeFromCalendar() {
    if (!task || !block.slotId) return;
    const slot = { startAt: initial.start, endAt: initial.end };
    onClose();
    void removeTaskSlot(task.id, block.slotId)
      .then(() =>
        toast(`${task.taskKey} removed from the calendar`, {
          description: "It stays in Planning.",
          undo: () => void updateTask(task.id, slot).catch(() => undefined),
        }),
      )
      .catch(() => undefined);
  }

  function openInSpace() {
    if (!task || blocked()) return;
    router.push(
      tasksUrlHelper.routing.buildBoardUrl(task.spaceId, task.taskKey),
    );
  }

  return (
    <>
      <QuickCard
        className="calendar-event-preview"
        label="Task"
        position={preview}
        expanded={expanded}
        header={
          <CardKind icon={CheckSquare}>
            {["Task", task?.taskKey, block.slotId ? null : "Not scheduled"]
              .filter(Boolean)
              .join(" · ")}
          </CardKind>
        }
        actions={
          <>
            {task && block.slotId ? (
              <PanelIconButton
                label="Remove from calendar"
                onClick={removeFromCalendar}
              >
                <CalendarX2 size={15} />
              </PanelIconButton>
            ) : null}
            {task && expanded ? (
              <PanelIconButton
                label="Delete task"
                tone="danger"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 size={15} />
              </PanelIconButton>
            ) : null}
          </>
        }
        title={
          <TitleField
            value={draft.title}
            placeholder="Task title"
            onChange={(title) => change({ title })}
          />
        }
        onClose={onClose}
        onMore={() => setExpanded(!expanded)}
        onSubmit={save}
        footer={
          <>
            {task ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="mr-auto"
                onClick={openInSpace}
              >
                <ExternalLink size={14} aria-hidden />
                Open task
              </Button>
            ) : null}
            <Button
              type="submit"
              size="sm"
              variant="primary"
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
          onChange={change}
        />
        {task && expanded ? <TaskDescription html={task.description} /> : null}
      </QuickCard>
      {task && deleteOpen ? (
        <DeleteTaskDialog
          description={`Delete "${task.summary}"?`}
          repeats={Boolean(task.seriesId)}
          onClose={() => setDeleteOpen(false)}
          onDelete={(scope) =>
            removeTask(task.id, scope)
              .then(onClose)
              .catch(() => undefined)
          }
        />
      ) : null}
    </>
  );
}

function TaskFieldRows({
  draft,
  task,
  boards,
  onChange,
}: {
  draft: TaskDraft;
  task: Task | null;
  boards: { id: string; name: string; color?: string | null }[];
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
        <ScheduleTimes
          draft={scheduleDraft({ startAt: draft.start, endAt: draft.end })}
          onChange={(next) => {
            const slot = slotFromDraft(
              next,
              draft.estimation ?? DEFAULT_TASK_MINUTES,
            );
            if (slot) onChange({ start: slot.startAt, end: slot.endAt });
          }}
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
    </>
  );
}

function TaskDescription({ html }: { html: string }) {
  return (
    <div className="flex flex-col gap-1 pt-2">
      <span className="text-sm text-muted-foreground">Description</span>
      {html.trim() ? (
        <div
          className="text-sm leading-relaxed [&_p]:my-1"
          dangerouslySetInnerHTML={{ __html: sanitizeTaskDescription(html) }}
        />
      ) : (
        <p className="text-sm text-muted-foreground">No description</p>
      )}
    </div>
  );
}

function taskDraft(block: CalendarBlock, task: Task | null): TaskDraft {
  return {
    title: task?.summary ?? block.title,
    start: block.start.toISOString(),
    end: block.end.toISOString(),
    status: task?.status ?? "todo",
    priority: task?.priority ?? TaskPriority.MEDIUM,
    spaceId: task?.spaceId ?? null,
    estimation: task?.estimation ?? null,
  };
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

interface CalendarTaskPreviewProps {
  /** Its block has no slot id when the task is not scheduled. */
  preview: EventPreview;
  /** True, with a notice, when unsaved changes keep the popover open. */
  blocked: () => boolean;
  onClose: () => void;
  /** Whether closing now would lose a change. */
  onDirty: (dirty: boolean) => void;
}
