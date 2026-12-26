"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { DocType, TaskStatus } from "@repo/api/todex";
import type { Epic, Task } from "@repo/api/todex";
import { Select, SelectValue, cn } from "@repo/ui";

import { SelectContent, SelectItem, SelectTrigger } from "@components/ui";
import {
  CalendarIcon,
  ClockIcon,
  EpicIcon,
  EstimateIcon,
  GaugeIcon,
  GitBranchIcon,
  GoalIcon,
  LayersIcon,
  LinkIcon,
  MilestoneIcon,
  RepeatIcon,
  StatusDoneIcon,
} from "@components/icons";
import { todexClient } from "@lib/todex-client";

import { formatDuration } from "../execution/execution-time";
import { TaskEventsPicker } from "../calendar/calendar-task-events-picker";
import { useBoardAxes } from "./board-axes";
import { PRIORITY_DOT, StatusGlyph } from "./task-board.ui";
import { SpaceTile } from "./space-tile";
import { TaskPriorityChip } from "./task-chips";
import {
  dateInputToLocalDayStartIso,
  isoToDateInput,
  STATUS_LABEL,
  STATUS_ORDER,
} from "./task-helpers";
import { DatePicker, EstimatePicker } from "./task-pickers";
import { TaskRecurrencePicker } from "./task-recurrence-picker";
import { TaskScheduleField } from "./task-schedule-field";
import { useTasks } from "./tasks-provider";
import type { TaskEditor } from "./use-task-editor";

/** Label and value rows of the Full view. Fields that do not apply are left out. */
export function TaskFields({ editor, names, className }: TaskFieldsProps) {
  const isInbox = useIsInboxTask(editor.task);

  return (
    <dl className={cn(pageFieldsClassName, className)}>
      {names
        .filter((name) => isApplicable(name, editor.task, isInbox))
        .map((name) => {
          const { label, control: Control } = FIELDS[name];
          return (
            <PageField key={name} label={label}>
              <Control editor={editor} />
            </PageField>
          );
        })}
    </dl>
  );
}

/** The short list of fields: icon and label left, value right. */
export function TaskPanelFields({ editor }: FieldProps) {
  const { task } = editor;
  const isInbox = useIsInboxTask(task);

  return (
    <dl className={panelFieldsClassName}>
      {PANEL_FIELDS.filter((name) => isApplicable(name, task, isInbox)).map(
        (name) => {
          const { label, icon: Icon, control: Control } = FIELDS[name];
          return (
            <PanelField
              key={name}
              label={label}
              className={cn(name === "status" && "[&_svg]:hidden")}
              icon={
                name === "status" ? (
                  <StatusGlyph status={task.status} />
                ) : name === "priority" ? (
                  <PriorityFieldMark priority={task.priority} />
                ) : (
                  <Icon size={15} />
                )
              }
            >
              <Control editor={editor} />
              {name === "estimate" && task.actualTime > 0 ? (
                <span className="shrink-0 text-xs text-[#6f6f76]">
                  · {formatDuration(task.actualTime)} used
                </span>
              ) : null}
              {name === "space" && !isInbox ? (
                <span className="flex max-w-48 shrink-0 items-center gap-1 text-xs text-[#6f6f76] [&_button]:mx-0 [&_button]:px-0 [&_button]:text-xs [&_button]:text-[#8d8d93]">
                  ·
                  <SectionField editor={editor} />
                </span>
              ) : null}
            </PanelField>
          );
        },
      )}
    </dl>
  );
}

/** A row of the Full view's fields: label left, value next to it. */
export function PageField({ label, children }: PageFieldProps) {
  return (
    <div className="contents">
      <dt className="flex min-h-[34px] items-center text-muted-foreground">
        {label}
      </dt>
      <dd className="flex min-h-[34px] min-w-0 items-center">{children}</dd>
    </div>
  );
}

/** A row of the Short view's fields: icon and label left, value right. */
export function PanelField({
  icon,
  label,
  className,
  children,
}: PanelFieldProps) {
  return (
    <div className="grid min-h-[34px] grid-cols-[132px_minmax(0,1fr)] items-center">
      <dt className="flex items-center gap-2.5 text-muted-foreground">
        <span className="grid size-[15px] shrink-0 place-items-center">
          {icon}
        </span>
        {label}
      </dt>
      <dd
        className={cn(
          "flex min-w-0 items-center justify-end gap-1 text-right",
          className,
        )}
      >
        {children}
      </dd>
    </div>
  );
}

export function PriorityFieldMark({ priority }: Pick<Task, "priority">) {
  return <span className={cn("size-3 rounded-full", PRIORITY_DOT[priority])} />;
}

function useIsInboxTask(task: Task) {
  const {
    state: { boards },
  } = useTasks();
  return boards.find((board) => board.id === task.spaceId)?.isInbox ?? false;
}

function isApplicable(name: TaskFieldName, task: Task, isInbox: boolean) {
  if (name === "section") return !isInbox;
  if (name === "stage") return task.status === TaskStatus.IN_PROGRESS;
  if (name === "repeat") return task.parentTaskId == null;
  return true;
}

export function StatusSelect({ status, onSelect }: StatusSelectProps) {
  return (
    <FieldSelect
      label="Status"
      value={status}
      onChange={(next) => onSelect(next as Task["status"])}
      options={STATUS_ORDER.map((option) => ({
        value: option,
        label: STATUS_LABEL[option],
        mark: <StatusGlyph status={option} />,
      }))}
    />
  );
}

function StatusField({ editor }: FieldProps) {
  const {
    actions: { updateTaskStatus },
  } = useTasks();
  return (
    <StatusSelect
      status={editor.task.status}
      onSelect={(status) => updateTaskStatus(editor.task.id, status)}
    />
  );
}

function PriorityField({ editor }: FieldProps) {
  return (
    <TaskPriorityChip
      priority={editor.task.priority}
      onSelect={(priority) => void editor.save({ priority })}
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
      emptyLabel="Empty"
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
        mark: <SpaceTile space={board} size={16} />,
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

export function useSpaceEpics(spaceId: string): Epic[] {
  const { data } = useQuery({
    queryKey: ["epics", spaceId],
    queryFn: () => todexClient.epics.list(spaceId),
  });
  return data ?? [];
}

function EpicField({ editor }: FieldProps) {
  const { spaceId, epicId } = editor.task;
  const epics = useSpaceEpics(spaceId);
  return (
    <FieldSelect
      label="Epic"
      value={epicId}
      onChange={(nextEpicId) => void editor.save({ epicId: nextEpicId })}
      options={[
        { value: null, label: "None" },
        ...epics.map((epic) => ({ value: epic.id, label: epic.name })),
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
      <span className="text-[#5f5f68]" title="It has its own subtasks">
        Empty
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
    <div className="-mx-1.5 min-w-0 [&_button]:text-[13px]">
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

/** A value that opens the list of what it can be. */
export function FieldSelect({
  label,
  value,
  options,
  onChange,
}: FieldSelectProps) {
  const selected = options.find((option) => option.value === value);
  return (
    <Select
      value={value ?? NONE}
      onValueChange={(next) => onChange(next === NONE ? null : next)}
    >
      <SelectTrigger
        aria-label={label}
        className="-mx-1.5 h-7 w-fit min-w-0 max-w-full justify-start gap-1.5 border-0 bg-transparent px-1.5 text-[13px] shadow-none hover:bg-[#202023] [&>svg]:hidden"
      >
        <SelectValue>
          <span
            className={cn(
              "flex min-w-0 items-center gap-1.5",
              value === null && "text-[#5f5f68]",
            )}
          >
            {selected?.mark}
            <span className="truncate">
              {value === null ? "Empty" : (selected?.label ?? "…")}
            </span>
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

export const pageFieldsClassName =
  "grid grid-cols-[96px_minmax(0,1fr)] items-start gap-x-3 text-[13px]";

export const panelFieldsClassName =
  "flex flex-col border-b border-[#222226] pb-2.5 pt-2 text-[13px]";

const NONE = "none";

const FIELDS = {
  status: { label: "Status", icon: StatusDoneIcon, control: StatusField },
  priority: { label: "Priority", icon: GaugeIcon, control: PriorityField },
  estimate: { label: "Estimate", icon: EstimateIcon, control: EstimateField },
  due: { label: "Due", icon: CalendarIcon, control: DueField },
  schedule: {
    label: "Schedule",
    icon: ClockIcon,
    control: TaskScheduleField,
  },
  complexity: {
    label: "Complexity",
    icon: GaugeIcon,
    control: ComplexityField,
  },
  stage: { label: "Stage", icon: MilestoneIcon, control: StageField },
  space: { label: "Space", icon: LayersIcon, control: SpaceField },
  section: { label: "Section", icon: LayersIcon, control: SectionField },
  epic: { label: "Epic", icon: EpicIcon, control: EpicField },
  goal: { label: "Goal", icon: GoalIcon, control: GoalField },
  parent: { label: "Parent", icon: GitBranchIcon, control: ParentField },
  events: { label: "Events", icon: LinkIcon, control: EventsField },
  repeat: { label: "Repeat", icon: RepeatIcon, control: RepeatField },
} as const;

/** The rest is only in the Full view. */
const PANEL_FIELDS: TaskFieldName[] = [
  "status",
  "stage",
  "priority",
  "estimate",
  "due",
  "schedule",
  "space",
  "epic",
  "goal",
  "repeat",
];

export type TaskFieldName = keyof typeof FIELDS;

interface FieldProps {
  editor: TaskEditor;
}

interface TaskFieldsProps extends FieldProps {
  names: readonly TaskFieldName[];
  className?: string;
}

interface FieldSelectProps {
  label: string;
  value: string | null;
  options: { value: string | null; label: string; mark?: ReactNode }[];
  onChange: (value: string | null) => void;
}

interface PageFieldProps {
  label: string;
  children: ReactNode;
}

interface PanelFieldProps extends PageFieldProps {
  icon: ReactNode;
  className?: string;
}

interface StatusSelectProps {
  status: Task["status"];
  onSelect: (status: Task["status"]) => void;
}
