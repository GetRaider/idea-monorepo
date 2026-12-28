"use client";

import { useEffect, useState, type ReactNode } from "react";
import { GripVertical, Link2, Plus, Search, X } from "lucide-react";
import { cn, Popover, PopoverTrigger } from "@repo/ui";
import { TaskStatus, type Task } from "@repo/api/todex";

import { Checkbox, PopoverContent } from "@components/ui";
import { PriorityGlyph, StatusGlyph } from "../planning/task-board.ui";
import { useBesideCard } from "./beside-card";
import { deviceTimeZone } from "./calendar-datetime";
import { scopeLoad, scopeTasksForOccurrence } from "./calendar-task-events";

/**
 * Tasks this event works on, in order: drag the grip to reorder, × to unlink.
 * "Add" opens a searchable list of the space's open tasks with checkboxes.
 * Clicking a linked task opens it.
 */
export function TaskScopeSection({
  taskIds,
  tasks,
  spaceId,
  locked,
  onChange,
  onOpen,
  eventWindow,
  occurrenceStart,
  adding,
  className,
}: {
  taskIds: string[];
  tasks: Task[];
  spaceId: string | null;
  locked: boolean;
  onChange: (taskIds: string[]) => void;
  onOpen?: (taskId: string) => void;
  /** The event's time, to compare against the tasks' estimates. */
  eventWindow?: { start: string; end: string };
  /** The occurrence shown, so a repeating task lists that day's task. */
  occurrenceStart?: string | null;
  /** Starts with the task list open. */
  adding?: boolean;
  className?: string;
}) {
  const [dragging, setDragging] = useState<string | null>(null);
  const rows = scopeTasksForOccurrence(
    taskIds,
    tasks,
    occurrenceStart ?? null,
    deviceTimeZone(),
  );
  const linked = rows.map((row) => row.task);
  const load =
    eventWindow && linked.length > 0
      ? scopeLoad(linked, eventWindow.start, eventWindow.end)
      : null;

  function moveBefore(dragged: string, target: string) {
    if (dragged === target) return;
    const rest = taskIds.filter((id) => id !== dragged);
    const index = rest.indexOf(target);
    const from = taskIds.indexOf(dragged);
    const to = taskIds.indexOf(target);
    // Dropping on a row below puts it after that row, above puts it before.
    rest.splice(from < to ? index + 1 : index, 0, dragged);
    onChange(rest);
  }

  return (
    <section
      className={cn(
        "flex flex-col gap-1.5 border-t border-border px-5 py-3",
        className,
      )}
    >
      <div className="flex items-center gap-2">
        <Link2 size={15} className="text-muted-foreground" aria-hidden />
        <span className="text-sm text-muted-foreground">Task scope</span>
        {linked.length > 0 ? (
          <span className="rounded-full bg-accent px-1.5 text-[11px] tabular-nums text-muted-foreground">
            {linked.length}
          </span>
        ) : null}
        {locked ? null : (
          <TaskScopeAdd
            tasks={tasks}
            spaceId={spaceId}
            value={taskIds}
            startOpen={adding}
            onChange={onChange}
          />
        )}
      </div>
      {load && load.plannedMinutes > 0 ? (
        <p
          className={cn(
            "pl-6 text-xs tabular-nums",
            load.overMinutes > 0 ? "text-amber-500" : "text-muted-foreground",
          )}
        >
          {formatEstimate(load.plannedMinutes)} planned in{" "}
          {formatEstimate(load.eventMinutes)}
          {load.overMinutes > 0
            ? ` · ${formatEstimate(load.overMinutes)} over`
            : ""}
        </p>
      ) : null}
      {linked.length > 0 ? (
        <ul className="flex flex-col" aria-label="Linked tasks">
          {rows.map(({ scopeId, task, upcoming }) => (
            <li
              key={scopeId}
              draggable={!locked}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = "move";
                setDragging(scopeId);
              }}
              onDragOver={(event) => {
                if (dragging) event.preventDefault();
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (dragging) moveBefore(dragging, scopeId);
                setDragging(null);
              }}
              onDragEnd={() => setDragging(null)}
              className={cn(
                "group flex min-w-0 items-center gap-1 rounded-md py-1 pr-1 hover:bg-accent/60",
                dragging === scopeId && "opacity-40",
              )}
            >
              {locked ? (
                <span className="w-4" />
              ) : (
                <GripVertical
                  size={14}
                  className="shrink-0 cursor-grab text-muted-foreground opacity-0 group-hover:opacity-100"
                  aria-hidden
                />
              )}
              {onOpen ? (
                <button
                  type="button"
                  title={`Open ${task.taskKey}`}
                  className="flex min-w-0 flex-1 cursor-pointer text-left"
                  onClick={() => onOpen(task.id)}
                >
                  <TaskLine
                    task={task}
                    showEstimate
                    trailing={upcoming ? <UpcomingTag /> : null}
                  />
                </button>
              ) : (
                <TaskLine
                  task={task}
                  showEstimate
                  trailing={upcoming ? <UpcomingTag /> : null}
                />
              )}
              {locked ? null : (
                <button
                  type="button"
                  aria-label={`Unlink ${task.summary}`}
                  className="shrink-0 rounded p-0.5 text-muted-foreground opacity-0 hover:text-foreground group-hover:opacity-100"
                  onClick={() =>
                    onChange(taskIds.filter((id) => id !== scopeId))
                  }
                >
                  <X size={14} />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="pl-6 text-xs text-muted-foreground">
          No linked tasks yet.
        </p>
      )}
    </section>
  );
}

function TaskScopeAdd({
  tasks,
  spaceId,
  value,
  startOpen = false,
  onChange,
}: {
  tasks: Task[];
  spaceId: string | null;
  value: string[];
  startOpen?: boolean;
  onChange: (taskIds: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const needle = useDebouncedValue(query, 200).trim().toLowerCase();
  const options = tasks.filter((task) => {
    if (task.spaceId !== spaceId) return false;
    const closed =
      task.status === TaskStatus.DONE || task.status === TaskStatus.CANCELLED;
    if (closed && !value.includes(task.id)) return false;
    if (!needle) return true;
    return `${task.taskKey} ${task.summary}`.toLowerCase().includes(needle);
  });

  const [open, setOpen] = useState(false);
  const beside = useBesideCard<HTMLButtonElement>();
  // After mount: the list is placed beside the card, which has to be measured first.
  useEffect(() => {
    if (startOpen) setOpen(true);
  }, [startOpen]);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          ref={beside.triggerRef}
          type="button"
          className="ml-auto flex h-7 items-center gap-1 rounded-md px-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <Plus size={13} />
          Add
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        {...(open ? beside.placement() : null)}
        className="w-96"
        bodyClassName="flex flex-col gap-1"
      >
        {spaceId ? (
          <>
            <label className="flex h-8 items-center gap-2 rounded-md bg-accent/60 px-2">
              <Search size={14} className="text-muted-foreground" aria-hidden />
              <input
                autoFocus
                value={query}
                placeholder="Search tasks"
                aria-label="Search tasks"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <div className="flex max-h-72 flex-col overflow-y-auto">
              {options.length === 0 ? (
                <p className="px-2 py-3 text-xs text-muted-foreground">
                  {needle ? "No matching tasks" : "No open tasks in this space"}
                </p>
              ) : (
                options.map((task) => {
                  const checked = value.includes(task.id);
                  return (
                    <label
                      key={task.id}
                      className="flex min-w-0 cursor-pointer items-center gap-1 rounded-md px-1.5 py-1.5 hover:bg-accent"
                    >
                      <TaskLine
                        task={task}
                        showEstimate
                        trailing={
                          <Checkbox
                            checked={checked}
                            className="ml-2 shrink-0"
                            onCheckedChange={(next) =>
                              onChange(
                                next === true
                                  ? [...value, task.id]
                                  : value.filter((id) => id !== task.id),
                              )
                            }
                          />
                        }
                      />
                    </label>
                  );
                })
              )}
            </div>
          </>
        ) : (
          <p className="px-2 py-3 text-xs text-muted-foreground">
            Pick a Space first to link its tasks.
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}

/** Priority, status, key and title on one line; optional estimate and trailing slot. */
export function TaskLine({
  task,
  showEstimate,
  trailing,
}: {
  task: Pick<
    Task,
    "priority" | "status" | "taskKey" | "summary" | "estimation"
  >;
  showEstimate?: boolean;
  trailing?: ReactNode;
}) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-1.5 text-sm">
      <PriorityGlyph priority={task.priority} />
      <StatusGlyph status={task.status} />
      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
        {task.taskKey}
      </span>
      <span className="min-w-0 flex-1 truncate">{task.summary}</span>
      {showEstimate && task.estimation ? (
        <span className="shrink-0 rounded bg-accent px-1.5 text-[11px] tabular-nums text-muted-foreground">
          {formatEstimate(task.estimation)}
        </span>
      ) : null}
      {trailing}
    </span>
  );
}

/** This occurrence's task of a repeating series isn't created yet. */
function UpcomingTag() {
  return (
    <span
      title="This occurrence's task is created when its day comes"
      className="shrink-0 rounded bg-accent px-1.5 text-[11px] text-muted-foreground"
    >
      Upcoming
    </span>
  );
}

export function formatEstimate(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

export function useDebouncedValue<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timeoutId = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timeoutId);
  }, [value, delayMs]);
  return debounced;
}
