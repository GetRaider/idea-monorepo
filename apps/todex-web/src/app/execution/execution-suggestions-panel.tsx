"use client";

import { useState } from "react";
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { formatEstimation, TaskStatus } from "@repo/api/todex";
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

import {
  ColumnNote,
  ExecutionColumn,
  ExecutionSpaceTile,
} from "./execution.ui";
import {
  DEFAULT_SUGGESTION_FILTERS,
  applySuggestionFilters,
  changedFilterCount,
  suggestionAreas,
  suggestionBoards,
  suggestionStages,
  type SuggestionFilters,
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
  const visible = applySuggestionFilters(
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
      count={visible.length}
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
      ) : visible.length === 0 ? (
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
          {visible.map((task) => (
            <li
              key={task.id}
              className="flex min-h-[60px] items-center gap-2.5 border-t border-[#222226] py-2.5 pl-4 pr-3 first:border-t-0 hover:bg-[#1c1c20]"
            >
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
                <p className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                  <ExecutionSpaceTile spaceId={task.spaceId} size={16} />
                  <span className="truncate">{task.spaceName}</span>
                  <span className="text-[#55555b]">·</span>
                  <span className="tabular-nums">
                    {formatEstimation(task.estimation)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                aria-label={`Add ${task.summary} to the queue`}
                title="Add to queue"
                className="flex size-[26px] shrink-0 items-center justify-center rounded-[7px] border border-[#2a2a2f] bg-white/[0.04] hover:bg-white/10 disabled:opacity-40"
                disabled={enqueue.isPending}
                onClick={() => enqueue.mutate(task.id)}
              >
                <PlusIcon size={14} />
              </button>
            </li>
          ))}
        </ol>
      )}
    </ExecutionColumn>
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
  options: ReadonlyArray<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        aria-label={label}
        className="h-8 w-full min-w-0 gap-1.5 rounded-lg border-[#26262b] bg-[#0b0b0d] px-2.5 text-[12.5px] shadow-none hover:border-[#37373b] focus:ring-0 [&>svg]:size-3"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
          <span className="shrink-0 text-muted-foreground">{label}</span>
          <SelectValue />
        </div>
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className="text-xs"
          >
            {option.label}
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
  { value: "critical", label: "Critical" },
  { value: "high", label: "High" },
  { value: "medium", label: "Medium" },
  { value: "low", label: "Low" },
] as const;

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
