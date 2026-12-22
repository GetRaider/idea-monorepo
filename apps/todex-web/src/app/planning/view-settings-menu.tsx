"use client";

import type { ReactNode } from "react";
import {
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  cn,
} from "@repo/ui";

import {
  ChevronIcon,
  CounterIcon,
  EllipsisIcon,
  PlusIcon,
  RowsIcon,
  SortIcon,
} from "@components/icons";

import { ProgressStageSettings } from "./board-axes";
import type { BoardListSubmode } from "./task-board-preferences";
import type { ListSortField } from "./task-helpers";

export function ViewSettingsMenu({
  spaceId,
  onCreateEpic,
  creatingEpic = false,
  listSubmode,
  listSort,
  showEpics,
  showTasks,
  onListSubmodeChange,
  onListSortChange,
  onShowEpicsChange,
  onShowTasksChange,
  scheduleCounters,
  onToggleScheduleCounter,
}: ViewSettingsMenuProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="h-8 w-8 text-muted-foreground"
          aria-label="Space view settings"
        >
          <EllipsisIcon size={16} />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-80 rounded-xl border-border bg-panel p-1.5 shadow-lg"
        onInteractOutside={(event) => {
          const target = event.target;
          if (
            target instanceof Element &&
            target.closest("[data-board-settings-select]")
          ) {
            event.preventDefault();
          }
        }}
      >
        {onCreateEpic ? (
          <>
            <button
              type="button"
              disabled={creatingEpic}
              onClick={onCreateEpic}
              className="flex h-10 w-full items-center gap-3 rounded-lg px-2.5 text-left text-sm text-foreground hover:bg-surface disabled:opacity-50"
            >
              <PlusIcon size={16} className="text-muted-foreground" />
              New epic
            </button>
            <div className="mx-2 my-1 h-px bg-border" />
          </>
        ) : null}
        <SettingsRow
          icon={<RowsIcon size={16} />}
          label="Layout"
          control={
            <SettingsChoice
              label={listSubmode === "grouped" ? "Grouped" : "Single"}
              onClick={() =>
                onListSubmodeChange(
                  listSubmode === "grouped" ? "single" : "grouped",
                )
              }
            />
          }
        />
        <SettingsRow
          icon={<SortIcon size={16} />}
          label="Sort"
          control={
            <SettingsChoice
              label={listSort.enabled ? "On" : "Off"}
              pressed={listSort.enabled}
              onClick={() =>
                onListSortChange({ ...listSort, enabled: !listSort.enabled })
              }
            />
          }
        />
        <div className="mx-2 my-1 h-px bg-border" />
        <SettingsRow
          icon={<SortIcon size={16} />}
          label="Sort by"
          control={
            <SettingsSelect
              value={listSort.field}
              disabled={!listSort.enabled}
              options={SORT_FIELD_OPTIONS}
              onValueChange={(field) =>
                onListSortChange({ ...listSort, field })
              }
            />
          }
        />
        <SettingsRow
          icon={<ChevronIcon size={16} className="rotate-90" />}
          label="Order"
          control={
            <SettingsSelect
              value={listSort.direction}
              disabled={!listSort.enabled}
              options={SORT_DIRECTION_OPTIONS}
              onValueChange={(direction) =>
                onListSortChange({ ...listSort, direction })
              }
            />
          }
        />
        {showEpics !== undefined && showTasks !== undefined ? (
          <>
            <div className="mx-2 my-1 h-px bg-border" />
            <SettingsRow
              icon={<RowsIcon size={16} />}
              label="Show epics"
              control={
                <SettingsChoice
                  label={showEpics ? "On" : "Off"}
                  pressed={showEpics}
                  onClick={() => onShowEpicsChange?.(!showEpics)}
                />
              }
            />
            <SettingsRow
              icon={<RowsIcon size={16} />}
              label="Show tasks"
              control={
                <SettingsChoice
                  label={showTasks ? "On" : "Off"}
                  pressed={showTasks}
                  onClick={() => onShowTasksChange?.(!showTasks)}
                />
              }
            />
          </>
        ) : null}
        {spaceId ? (
          <>
            <div className="mx-2 my-1 h-px bg-border" />
            <ProgressStageSettings spaceId={spaceId} />
          </>
        ) : null}
        {scheduleCounters && scheduleCounters.length > 0 ? (
          <>
            <div className="mx-2 my-1 h-px bg-border" />
            <p className="px-2.5 pb-1 pt-2 text-xs font-medium text-muted-foreground">
              Counters
            </p>
            <div className="max-h-64 overflow-auto">
              {scheduleCounters.map((counter) => (
                <SettingsRow
                  key={counter.id}
                  icon={<CounterIcon size={16} />}
                  label={counter.name}
                  control={
                    <SettingsChoice
                      label={counter.visible ? "On" : "Off"}
                      pressed={counter.visible}
                      onClick={() => onToggleScheduleCounter?.(counter.id)}
                    />
                  }
                />
              ))}
            </div>
          </>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

function SettingsRow({ icon, label, control }: SettingsRowProps) {
  return (
    <div className="flex items-center gap-3 px-2.5 py-2">
      <span className="text-muted-foreground">{icon}</span>
      <span className="min-w-0 flex-1 truncate text-sm text-foreground">
        {label}
      </span>
      {control}
    </div>
  );
}

function SettingsChoice({
  label,
  pressed = false,
  onClick,
}: SettingsChoiceProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        "h-8 min-w-[4.75rem] rounded-md border border-border px-3 text-sm text-foreground",
        "hover:bg-surface",
        pressed && "bg-surface",
      )}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function SettingsSelect<Value extends string>({
  value,
  disabled,
  options,
  onValueChange,
}: SettingsSelectProps<Value>) {
  return (
    <Select
      value={value}
      disabled={disabled}
      onValueChange={(next) => onValueChange(next as Value)}
    >
      <SelectTrigger className="h-8 w-[8.25rem] rounded-md border-border bg-transparent px-2.5 text-sm shadow-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-40">
        <SelectValue />
      </SelectTrigger>
      <SelectContent data-board-settings-select="" className="rounded-lg">
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const SORT_FIELD_OPTIONS = [
  { value: "title", label: "Title" },
  { value: "schedule", label: "Schedule" },
  { value: "priority", label: "Priority" },
] as const satisfies ReadonlyArray<SettingsOption<ListSortField>>;

const SORT_DIRECTION_OPTIONS = [
  { value: "asc", label: "Ascending" },
  { value: "desc", label: "Descending" },
] as const satisfies ReadonlyArray<SettingsOption<"asc" | "desc">>;

interface ViewSettingsMenuProps {
  spaceId?: string | null;
  onCreateEpic?: () => void;
  creatingEpic?: boolean;
  listSubmode: BoardListSubmode;
  listSort: {
    enabled: boolean;
    field: ListSortField;
    direction: "asc" | "desc";
  };
  showEpics?: boolean;
  showTasks?: boolean;
  onListSubmodeChange: (next: BoardListSubmode) => void;
  onListSortChange: (next: {
    enabled: boolean;
    field: ListSortField;
    direction: "asc" | "desc";
  }) => void;
  onShowEpicsChange?: (next: boolean) => void;
  onShowTasksChange?: (next: boolean) => void;
  scheduleCounters?: ReadonlyArray<{
    id: string;
    name: string;
    visible: boolean;
  }>;
  onToggleScheduleCounter?: (counterId: string) => void;
}

interface SettingsRowProps {
  icon: ReactNode;
  label: string;
  control: ReactNode;
}

interface SettingsChoiceProps {
  label: string;
  pressed?: boolean;
  onClick: () => void;
}

interface SettingsOption<Value extends string> {
  value: Value;
  label: string;
}

interface SettingsSelectProps<Value extends string> {
  value: Value;
  disabled: boolean;
  options: ReadonlyArray<SettingsOption<Value>>;
  onValueChange: (value: Value) => void;
}
