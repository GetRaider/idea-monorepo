"use client";

import { useState, type ReactNode } from "react";
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { TaskStatus } from "@repo/api/todex";
import { Select, SelectValue, Spinner, cn } from "@repo/ui";

import { EmptyState } from "@components/empty-state";
import {
  Checkbox,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@components/ui";
import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";
import {
  FilterIcon,
  PlusIcon,
  SlidersIcon,
  SparkleIcon,
} from "@components/icons";

import { PriorityGlyph } from "../planning/task-board.ui";
import { PRIORITY_LABEL, PRIORITY_ORDER } from "../planning/task-helpers";
import { SubtasksToggle } from "../planning/task-subtasks";
import {
  ColumnNote,
  ExecutionColumn,
  ExecutionSubtaskLine,
  ExecutionTaskMeta,
} from "./execution.ui";
import {
  DEFAULT_SUGGESTION_FILTERS,
  changedFilterCount,
  suggestionAreas,
  suggestionBoards,
  suggestionRows,
  suggestionStages,
  type SuggestionFilters,
  type SuggestionRow,
} from "./execution-suggestions";

export function ExecutionSuggestionsPanel({
  showDone,
  onShowDoneChange,
}: {
  showDone: boolean;
  onShowDoneChange: (show: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const suggestions = useQuery({
    queryKey: ["execution", "suggestions", showDone],
    queryFn: () => todexClient.execution.suggestions(showDone),
  });
  const enqueue = useMutation({
    mutationFn: (taskId: string) => todexClient.execution.enqueue({ taskId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["execution"] }),
    onError: (error) =>
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : "Could not add the task to the queue",
      ),
  });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<SuggestionFilters>(
    DEFAULT_SUGGESTION_FILTERS,
  );
  const spaces = useQuery({
    queryKey: ["spaces"],
    queryFn: () => todexClient.spaces.list(),
  });
  const spaceDetails = useQueries({
    queries: (spaces.data ?? []).map((space) => ({
      queryKey: ["board", space.id],
      queryFn: () => todexClient.spaces.get(space.id),
    })),
  });
  const tasks = suggestions.data ?? [];
  const boards = suggestionBoards(tasks);
  const areas = suggestionAreas(tasks, filters.spaceId);
  const stages = suggestionStages(
    tasks,
    spaceDetails.flatMap((detail) =>
      (detail.data?.progressStages ?? []).map((stage) => stage.name),
    ),
  );
  const sectionMissing =
    filters.sectionName !== "all" && !areas.includes(filters.sectionName);
  const stageMissing =
    filters.stage !== "all" &&
    filters.stage !== "none" &&
    !stages.includes(filters.stage);
  if (sectionMissing || stageMissing) {
    setFilters((current) => ({
      ...current,
      ...(sectionMissing ? { sectionName: "all" } : {}),
      ...(stageMissing ? { stage: "all" } : {}),
    }));
  }
  const rows = suggestionRows(
    showDone ? tasks : tasks.filter((task) => task.status !== TaskStatus.DONE),
    filters,
    new Date(),
  );

  function update(patch: Partial<SuggestionFilters>) {
    setFilters((current) => ({ ...current, ...patch }));
  }

  const changedCount = changedFilterCount(filters) + (showDone ? 1 : 0);

  return (
    <ExecutionColumn
      title="Suggestions"
      count={rows.reduce((count, row) => count + 1 + row.subtasks.length, 0)}
      action={
        <button
          type="button"
          aria-expanded={filtersOpen}
          className={cn(
            "flex h-[26px] items-center gap-1.5 rounded-[9px] border border-[#2a2a2f] bg-white/[0.04] px-2.5 text-xs text-[#e6e6e9] hover:border-[#35353b] hover:bg-white/[0.08]",
            (filtersOpen || changedCount > 0) &&
              "border-[#3a3a41] bg-white/[0.09]",
          )}
          onClick={() => setFiltersOpen((open) => !open)}
        >
          <SlidersIcon size={12} />
          {filtersOpen ? "Hide" : "Filter"}
          {changedCount > 0 ? (
            <span className="flex h-4 min-w-4 items-center justify-center rounded-lg bg-[#dadadd] px-1 text-[10.5px] font-semibold text-[#080808]">
              {changedCount}
            </span>
          ) : null}
        </button>
      }
    >
      {filtersOpen ? (
        <div className="border-b border-[#222226] px-3 pb-2.5 pt-3">
          <div className="grid grid-cols-2 gap-1.5">
            <FilterSelect
              label="Sort"
              value={filters.sort}
              options={SORT_OPTIONS}
              onChange={(sort) =>
                update({ sort: sort as SuggestionFilters["sort"] })
              }
            />
            <FilterSelect
              label="Priority"
              value={filters.priority}
              options={PRIORITY_OPTIONS}
              onChange={(priority) =>
                update({ priority: priority as SuggestionFilters["priority"] })
              }
            />
            <FilterSelect
              label="Space"
              value={filters.spaceId}
              options={[
                { value: "all", label: "Any" },
                ...boards.map((board) => ({
                  value: board.id,
                  label: board.name,
                })),
              ]}
              onChange={(spaceId) => update({ spaceId })}
            />
            {areas.length > 0 ? (
              <FilterSelect
                label="Area"
                value={filters.sectionName}
                options={[
                  { value: "all", label: "Any" },
                  ...areas.map((area) => ({ value: area, label: area })),
                ]}
                onChange={(sectionName) => update({ sectionName })}
              />
            ) : null}
            <FilterSelect
              label="Estimation"
              value={filters.estimation}
              options={ESTIMATION_OPTIONS}
              onChange={(estimation) =>
                update({
                  estimation: estimation as SuggestionFilters["estimation"],
                })
              }
            />
            <FilterSelect
              label="Schedule"
              value={filters.schedule}
              options={SCHEDULE_OPTIONS}
              onChange={(schedule) =>
                update({ schedule: schedule as SuggestionFilters["schedule"] })
              }
            />
            <FilterSelect
              label="Due"
              value={filters.due}
              options={DUE_OPTIONS}
              onChange={(due) =>
                update({ due: due as SuggestionFilters["due"] })
              }
            />
            <FilterSelect
              label="Stage"
              value={filters.stage}
              options={[
                { value: "all", label: "Any" },
                { value: "none", label: "No stage" },
                ...stages.map((stage) => ({ value: stage, label: stage })),
              ]}
              onChange={(stage) => update({ stage })}
            />
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[12.5px] text-muted-foreground">
            <label className="flex cursor-pointer items-center gap-2 hover:text-foreground">
              <Checkbox
                checked={showDone}
                onCheckedChange={(checked) =>
                  onShowDoneChange(checked === true)
                }
              />
              Show completed tasks
            </label>
            <button
              type="button"
              className="hover:text-foreground"
              onClick={() => {
                setFilters(DEFAULT_SUGGESTION_FILTERS);
                onShowDoneChange(false);
              }}
            >
              Reset
            </button>
          </div>
        </div>
      ) : null}
      {suggestions.isLoading ? (
        <Spinner delay={150} className="py-10" />
      ) : suggestions.isError ? (
        <ColumnNote>Could not load suggestions.</ColumnNote>
      ) : rows.length === 0 ? (
        changedCount > 0 ? (
          <EmptyState
            size="lg"
            icon={FilterIcon}
            title="No matching tasks"
            text="No tasks match these filters."
          />
        ) : (
          <EmptyState
            size="lg"
            icon={SparkleIcon}
            title="Nothing to suggest"
            text="Everything planned for today is already in the queue."
          />
        )
      ) : (
        <ol>
          {rows.map((row) => (
            <SuggestionItem
              key={row.task.id}
              row={row}
              isAdding={enqueue.isPending}
              onAdd={(taskId) => enqueue.mutate(taskId)}
            />
          ))}
        </ol>
      )}
    </ExecutionColumn>
  );
}

function SuggestionItem({ row, isAdding, onAdd }: SuggestionItemProps) {
  const { task, subtasks } = row;
  const [expanded, setExpanded] = useState(true);

  return (
    <li className="border-t border-[#222226] first:border-t-0 hover:bg-[#1c1c20]">
      <div className="flex min-h-[60px] items-center gap-2.5 py-2.5 pl-4 pr-3">
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              "truncate text-[13.5px] font-medium",
              task.status === TaskStatus.DONE &&
                "text-muted-foreground line-through",
            )}
          >
            {task.summary}
          </p>
          <ExecutionTaskMeta task={task}>
            {subtasks.length > 0 ? (
              <SubtasksToggle
                expanded={expanded}
                subtasks={subtasks}
                onToggle={() => setExpanded(!expanded)}
              />
            ) : null}
          </ExecutionTaskMeta>
        </div>
        <AddButton task={task} disabled={isAdding} onAdd={onAdd} />
      </div>
      {expanded && subtasks.length > 0 ? (
        <ul aria-label={`Subtasks of ${task.summary}`} className="pb-2 pl-8">
          {subtasks.map((subtask) => (
            <ExecutionSubtaskLine key={subtask.id} subtask={subtask}>
              <AddButton task={subtask} disabled={isAdding} onAdd={onAdd} />
            </ExecutionSubtaskLine>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function AddButton({ task, disabled, onAdd }: AddButtonProps) {
  return (
    <button
      type="button"
      aria-label={`Add ${task.summary} to the queue`}
      title="Add to queue"
      className="flex size-[26px] shrink-0 items-center justify-center rounded-[7px] border border-[#2a2a2f] bg-white/[0.04] hover:bg-white/10 disabled:opacity-40"
      disabled={disabled}
      onClick={() => onAdd(task.id)}
    >
      <PlusIcon size={14} />
    </button>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: ReadonlyArray<{ value: string; label: string; mark?: ReactNode }>;
  onChange: (value: string) => void;
}) {
  const selected = options.find((option) => option.value === value);
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        aria-label={label}
        className="h-8 w-full min-w-0 gap-1.5 rounded-lg border-[#26262b] bg-[#0b0b0d] px-2.5 text-[12.5px] shadow-none hover:border-[#37373b] focus:ring-0 [&>svg]:size-3"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
          <span className="shrink-0 text-muted-foreground">{label}</span>
          {selected?.mark}
          <SelectValue>{selected?.label}</SelectValue>
        </div>
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className="text-xs"
          >
            <span className="flex items-center gap-2">
              {option.mark}
              {option.label}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const SORT_OPTIONS = [
  { value: "priority", label: "Priority" },
  { value: "board", label: "Space" },
  { value: "estimation", label: "Estimation" },
  { value: "schedule", label: "Schedule" },
  { value: "due", label: "Due" },
  { value: "stage", label: "Stage" },
] as const;

const PRIORITY_OPTIONS = [
  { value: "all", label: "Any" },
  ...PRIORITY_ORDER.map((priority) => ({
    value: priority,
    label: PRIORITY_LABEL[priority],
    mark: <PriorityGlyph priority={priority} />,
  })),
];

const ESTIMATION_OPTIONS = [
  { value: "all", label: "Any" },
  { value: "short", label: "≤ 30m" },
  { value: "medium", label: "31m–2h" },
  { value: "long", label: "> 2h" },
] as const;

const SCHEDULE_OPTIONS = [
  { value: "all", label: "Any" },
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
  { value: "later", label: "Later" },
  { value: "unscheduled", label: "Unscheduled" },
] as const;

const DUE_OPTIONS = [
  { value: "all", label: "Any" },
  { value: "overdue", label: "Overdue" },
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
  { value: "none", label: "No due date" },
] as const;

interface SuggestionItemProps {
  row: SuggestionRow;
  isAdding: boolean;
  onAdd: (taskId: string) => void;
}

interface AddButtonProps {
  task: SuggestionRow["task"];
  disabled: boolean;
  onAdd: (taskId: string) => void;
}
