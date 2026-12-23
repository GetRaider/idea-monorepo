"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { DocType, TaskStatus } from "@repo/api/todex";
import type { Task } from "@repo/api/todex";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  cn,
} from "@repo/ui";

import {
  BoxIcon,
  CalendarClockIcon,
  CalendarIcon,
  ClockIcon,
  FolderIcon,
  GaugeIcon,
  GitBranchIcon,
  GoalIcon,
  LayersIcon,
  LinkIcon,
  MilestoneIcon,
  RepeatIcon,
  StatusDoneIcon,
} from "@components/icons";
import { SpaceSwatch } from "@components/space-swatch";
import { todexClient } from "@lib/todex-client";

import { TaskEventsPicker } from "../calendar/calendar-task-events-picker";
import { useBoardAxes } from "./board-axes";
import { StatusGlyph } from "./task-board.ui";
import { PRIORITY_DOT } from "./task-chips";
import {
  dateInputToLocalDayStartIso,
  isoToDateInput,
  PRIORITY_LABEL,
  PRIORITY_ORDER,
  STATUS_LABEL,
  STATUS_ORDER,
} from "./task-helpers";
import { DatePicker, EstimatePicker } from "./task-pickers";
import { TaskRecurrencePicker } from "./task-recurrence-picker";
import { TaskScheduleField } from "./task-schedule-field";
import { useTasks } from "./tasks-provider";
import type { TaskEditor } from "./use-task-editor";

/** Label and value rows. Fields that do not apply to the task are left out. */
export function TaskFields({
  editor,
  names,
  withIcons = false,
  className,
}: TaskFieldsProps) {
  const {
    state: { boards },
  } = useTasks();
  const { task } = editor;
  const isInbox =
    boards.find((board) => board.id === task.spaceId)?.isInbox ?? false;

  return (
    <dl
      className={cn(
        "grid items-start gap-x-3 text-[13px]",
        withIcons
          ? "grid-cols-[116px_minmax(0,1fr)]"
          : "grid-cols-[96px_minmax(0,1fr)]",
        className,
      )}
    >
      {names
        .filter((name) => isApplicable(name, task, isInbox))
        .map((name) => {
          const { label, icon: Icon, control: Control } = FIELDS[name];
          return (
            <div key={name} className="contents">
              <dt className="flex min-h-[34px] items-center gap-2 text-muted-foreground">
                {withIcons ? <Icon size={14} className="shrink-0" /> : null}
                {label}
              </dt>
              <dd className="flex min-h-[34px] min-w-0 items-center">
                <Control editor={editor} />
              </dd>
            </div>
          );
        })}
    </dl>
  );
}

function isApplicable(name: TaskFieldName, task: Task, isInbox: boolean) {
  if (name === "section") return !isInbox;
  if (name === "stage") return task.status === TaskStatus.IN_PROGRESS;
  if (name === "repeat") return task.parentTaskId == null;
  return true;
}

function StatusField({ editor }: FieldProps) {
  const {
    actions: { updateTaskStatus },
  } = useTasks();
  return (
    <FieldSelect
      label="Status"
      value={editor.task.status}
      onChange={(status) =>
        updateTaskStatus(editor.task.id, status as Task["status"])
      }
      options={STATUS_ORDER.map((status) => ({
        value: status,
        label: STATUS_LABEL[status],
        mark: <StatusGlyph status={status} />,
      }))}
    />
  );
}

function PriorityField({ editor }: FieldProps) {
  return (
    <FieldSelect
      label="Priority"
      value={editor.task.priority}
      onChange={(priority) =>
        void editor.save({ priority: priority as Task["priority"] })
      }
      options={PRIORITY_ORDER.map((priority) => ({
        value: priority,
        label: PRIORITY_LABEL[priority],
        mark: (
          <span className={cn("size-2 rounded-full", PRIORITY_DOT[priority])} />
        ),
      }))}
    />
  );
}

function EstimateField({ editor }: FieldProps) {
  return (
    <EstimatePicker
      appearance="plain"
      triggerClassName="h-7 text-[13px]"
      value={editor.estimationText}
      onChange={editor.setEstimationText}
      onCommit={editor.commitEstimation}
    />
  );
}

function DueField({ editor }: FieldProps) {
  return (
    <DatePicker
      appearance="plain"
      emptyLabel="None"
      triggerClassName="h-7 text-[13px]"
      value={isoToDateInput(editor.task.dueDate)}
      onChange={(date) =>
        void editor.save({ dueDate: dateInputToLocalDayStartIso(date) })
      }
    />
  );
}

function ComplexityField({ editor }: FieldProps) {
  return (
    <FieldSelect
      label="Complexity"
      value={editor.task.complexity}
      onChange={(complexity) =>
        void editor.save({ complexity: complexity as Task["complexity"] })
      }
      options={[
        { value: null, label: "None" },
        { value: "low", label: "Low" },
        { value: "medium", label: "Medium" },
        { value: "high", label: "High" },
      ]}
    />
  );
}

function StageField({ editor }: FieldProps) {
  const stages = useBoardAxes(editor.task.spaceId).data?.progressStages ?? [];
  return (
    <FieldSelect
      label="Progress stage"
      value={editor.task.progressStageId}
      onChange={(progressStageId) => void editor.save({ progressStageId })}
      options={[
        { value: null, label: "None" },
        ...stages.map((stage) => ({ value: stage.id, label: stage.name })),
      ]}
    />
  );
}

function SpaceField({ editor }: FieldProps) {
  const {
    state: { boards },
  } = useTasks();
  return (
    <FieldSelect
      label="Space"
      value={editor.task.spaceId}
      onChange={(spaceId) => {
        if (spaceId) void editor.save({ spaceId, epicId: null });
      }}
      options={boards.map((board) => ({
        value: board.id,
        label: board.name,
        mark: <SpaceSwatch color={board.color} />,
      }))}
    />
  );
}

function SectionField({ editor }: FieldProps) {
  const sections = useBoardAxes(editor.task.spaceId).data?.sections ?? [];
  return (
    <FieldSelect
      label="Section"
      value={editor.task.sectionId}
      onChange={(sectionId) => {
        if (sectionId) void editor.save({ sectionId });
      }}
      options={sections.map((section) => ({
        value: section.id,
        label: section.name,
      }))}
    />
  );
}

function EpicField({ editor }: FieldProps) {
  const { spaceId, epicId } = editor.task;
  const epics = useQuery({
    queryKey: ["epics", spaceId],
    queryFn: () => todexClient.epics.list(spaceId),
  }).data;
  return (
    <FieldSelect
      label="Epic"
      value={epicId}
      onChange={(nextEpicId) => void editor.save({ epicId: nextEpicId })}
      options={[
        { value: null, label: "None" },
        ...(epics ?? []).map((epic) => ({ value: epic.id, label: epic.name })),
      ]}
    />
  );
}

function GoalField({ editor }: FieldProps) {
  const { goalId } = editor.task;
  const goals = useQuery({
    queryKey: ["docs", "goal"],
    queryFn: () => todexClient.docs.list({ type: DocType.GOAL }),
  }).data;
  return (
    <>
      <FieldSelect
        label="Goal"
        value={goalId}
        onChange={(nextGoalId) => void editor.save({ goalId: nextGoalId })}
        options={[
          { value: null, label: "None" },
          ...(goals ?? [])
            .toSorted((left, right) => left.title.localeCompare(right.title))
            .map((goal) => ({ value: goal.id, label: goal.title })),
        ]}
      />
      {goalId ? (
        <Link
          href={`/planning/goals/${goalId}`}
          className="ml-1 shrink-0 text-xs text-muted-foreground hover:text-foreground hover:underline"
        >
          Open
        </Link>
      ) : null}
    </>
  );
}

function ParentField({ editor }: FieldProps) {
  const {
    actions: { setSelectedTaskId },
  } = useTasks();
  const { id, parentTaskId } = editor.task;
  if (editor.subtasks.length > 0)
    return (
      <span className="text-muted-foreground" title="It has its own subtasks">
        None
      </span>
    );
  return (
    <>
      <FieldSelect
        label="Parent"
        value={parentTaskId}
        onChange={(nextParentId) =>
          void editor.save({ parentTaskId: nextParentId })
        }
        options={[
          { value: null, label: "None" },
          ...editor.spaceTasks
            .filter((item) => item.id !== id && item.parentTaskId == null)
            .map((item) => ({
              value: item.id,
              label: `${item.taskKey} ${item.summary}`,
            })),
        ]}
      />
      {parentTaskId ? (
        <button
          type="button"
          className="ml-1 shrink-0 text-xs text-muted-foreground hover:text-foreground hover:underline"
          onClick={() => setSelectedTaskId(parentTaskId)}
        >
          Open
        </button>
      ) : null}
    </>
  );
}

function EventsField({ editor }: FieldProps) {
  return (
    <div className="-ml-1.5 min-w-0">
      <TaskEventsPicker task={editor.task} />
    </div>
  );
}

function RepeatField({ editor }: FieldProps) {
  const { task } = editor;
  return (
    <TaskRecurrencePicker
      recurrence={task.recurrence}
      scheduleDate={
        task.scheduleSlots
          .filter((slot) => slot.retiredAt == null)
          .map((slot) => slot.startAt)
          .toSorted()[0] ?? null
      }
      dueDate={task.dueDate}
      onChange={(recurrence) => void editor.save({ recurrence })}
    />
  );
}

function FieldSelect({ label, value, options, onChange }: FieldSelectProps) {
  const selected = options.find((option) => option.value === value);
  return (
    <Select
      value={value ?? NONE}
      onValueChange={(next) => onChange(next === NONE ? null : next)}
    >
      <SelectTrigger
        aria-label={label}
        className="-ml-2 h-7 w-fit min-w-0 max-w-full justify-start gap-1.5 border-0 bg-transparent px-2 text-[13px] shadow-none hover:bg-[#1b1b1e] [&>svg]:size-3 [&>svg]:shrink-0 [&>svg]:opacity-50"
      >
        <SelectValue>
          <span
            className={cn(
              "flex min-w-0 items-center gap-1.5",
              value === null && "text-muted-foreground",
            )}
          >
            {selected?.mark}
            <span className="truncate">{selected?.label ?? "…"}</span>
          </span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value ?? NONE} value={option.value ?? NONE}>
            <span className="flex max-w-80 items-center gap-2">
              {option.mark}
              <span className="truncate">{option.label}</span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const NONE = "none";

const FIELDS = {
  status: { label: "Status", icon: StatusDoneIcon, control: StatusField },
  priority: { label: "Priority", icon: GaugeIcon, control: PriorityField },
  estimate: { label: "Estimate", icon: ClockIcon, control: EstimateField },
  due: { label: "Due", icon: CalendarClockIcon, control: DueField },
  schedule: {
    label: "Schedule",
    icon: CalendarIcon,
    control: TaskScheduleField,
  },
  complexity: {
    label: "Complexity",
    icon: GaugeIcon,
    control: ComplexityField,
  },
  stage: { label: "Stage", icon: MilestoneIcon, control: StageField },
  space: { label: "Space", icon: BoxIcon, control: SpaceField },
  section: { label: "Section", icon: LayersIcon, control: SectionField },
  epic: { label: "Epic", icon: FolderIcon, control: EpicField },
  goal: { label: "Goal", icon: GoalIcon, control: GoalField },
  parent: { label: "Parent", icon: GitBranchIcon, control: ParentField },
  events: { label: "Events", icon: LinkIcon, control: EventsField },
  repeat: { label: "Repeat", icon: RepeatIcon, control: RepeatField },
} as const;

export type TaskFieldName = keyof typeof FIELDS;

interface FieldProps {
  editor: TaskEditor;
}

interface TaskFieldsProps extends FieldProps {
  names: readonly TaskFieldName[];
  withIcons?: boolean;
  className?: string;
}

interface FieldSelectProps {
  label: string;
  value: string | null;
  options: { value: string | null; label: string; mark?: ReactNode }[];
  onChange: (value: string | null) => void;
}
