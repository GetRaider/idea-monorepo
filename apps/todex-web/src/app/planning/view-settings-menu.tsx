"use client";

import type { ReactNode } from "react";
import { Button, Popover, PopoverContent, PopoverTrigger, cn } from "@repo/ui";

import {
  CounterIcon,
  EllipsisIcon,
  PlusIcon,
  RowsIcon,
} from "@components/icons";

import { ProgressStageSettings } from "./board-axes";

export function ViewSettingsMenu({
  spaceId,
  onCreateEpic,
  creatingEpic = false,
  showEpics,
  showTasks,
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
        {showEpics !== undefined && showTasks !== undefined ? (
          <>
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

interface ViewSettingsMenuProps {
  spaceId?: string | null;
  onCreateEpic?: () => void;
  creatingEpic?: boolean;
  showEpics?: boolean;
  showTasks?: boolean;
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
