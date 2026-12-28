"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Repeat, Search } from "lucide-react";
import { Popover, PopoverTrigger } from "@repo/ui";

import { Checkbox, PopoverContent } from "@components/ui";
import { formatTimeOfDay } from "@lib/time-format";
import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";
import { useTimeFormat } from "@lib/use-time-format";
import type { CalendarTaskLink, TimeFormat } from "@repo/api/todex";

import { deviceTimeZone } from "./calendar-datetime";
import {
  eventLinkOptions,
  linkedEventPatch,
  taskEventLabel,
  type EventLinkOption,
  type TaskRef,
} from "./calendar-task-events";
import { useDebouncedValue } from "./calendar-task-scope";

/**
 * Links a task to calendar events from the task's side: the button names the linked
 * events, the popover lists them checked plus the next weeks' events it can join.
 * Changes save at once; a linked task then shows inside the event instead of the grid.
 */
export function TaskEventsPicker({
  task,
  disabled,
}: {
  task: TaskRef;
  disabled?: boolean;
}) {
  const queryClient = useQueryClient();
  const timeFormat = useTimeFormat();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const needle = useDebouncedValue(query, 200);
  const [from] = useState(startOfToday);
  const linksQuery = useQuery({
    queryKey: ["calendar-events", "task-links"],
    queryFn: todexClient.calendar.events.taskLinks,
  });
  const candidatesQuery = useQuery({
    queryKey: ["calendar-events", "link-candidates", from.toISOString()],
    queryFn: () =>
      todexClient.calendar.events.list({
        from: from.toISOString(),
        to: new Date(from.getTime() + CANDIDATE_DAYS * DAY_MS).toISOString(),
      }),
    enabled: open,
  });
  const toggle = useMutation({
    mutationFn: async (input: { eventId: string; link: boolean }) => {
      const event = await todexClient.calendar.events.get(input.eventId);
      return todexClient.calendar.events.update(
        input.eventId,
        linkedEventPatch(event, task, input.link),
      );
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["calendar-events"] }),
        // Linking moves the task onto the event's time on the server.
        queryClient.invalidateQueries({ queryKey: ["calendar-tasks"] }),
        queryClient.invalidateQueries({ queryKey: ["tasks"] }),
      ]),
    onError: () => toast.error("Could not update the event"),
  });
  const links = linksQuery.data ?? [];
  const linked = links.filter((link) => link.taskId === task.id);
  const options = eventLinkOptions(
    task,
    candidatesQuery.data ?? [],
    links,
    needle,
  );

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
          type="button"
          disabled={disabled}
          className="flex h-8 min-w-0 items-center rounded-md px-1.5 text-sm hover:bg-accent disabled:opacity-60 disabled:hover:bg-transparent"
        >
          <span className="truncate">
            {triggerLabel(task.id, linked, timeFormat)}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-96"
        bodyClassName="flex flex-col gap-1"
      >
        <label className="flex h-8 items-center gap-2 rounded-md bg-accent/60 px-2">
          <Search size={14} className="text-muted-foreground" aria-hidden />
          <input
            autoFocus
            value={query}
            placeholder="Search events"
            aria-label="Search events"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className="flex max-h-72 flex-col overflow-y-auto">
          {options.length === 0 ? (
            <p className="px-2 py-3 text-xs text-muted-foreground">
              {candidatesQuery.isLoading
                ? "Loading events…"
                : emptyLabel(needle)}
            </p>
          ) : (
            options.map((option) => (
              <EventOption
                key={option.eventId}
                option={option}
                pending={
                  toggle.isPending &&
                  toggle.variables?.eventId === option.eventId
                }
                onToggle={(link) =>
                  toggle.mutate({ eventId: option.eventId, link })
                }
              />
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function EventOption({
  option,
  pending,
  onToggle,
}: {
  option: EventLinkOption;
  pending: boolean;
  onToggle: (link: boolean) => void;
}) {
  const timeFormat = useTimeFormat();
  return (
    <label className="flex min-w-0 cursor-pointer items-center gap-2 rounded-md px-1.5 py-1.5 text-sm hover:bg-accent">
      <span className="min-w-0 flex-1 truncate">{option.title}</span>
      {option.recurring ? (
        <Repeat
          size={12}
          className="shrink-0 text-muted-foreground"
          aria-label="Repeats"
        />
      ) : null}
      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
        {formatWhen(option, timeFormat)}
      </span>
      <Checkbox
        checked={option.linked}
        disabled={pending}
        className="ml-1 shrink-0"
        onCheckedChange={(next) => onToggle(next === true)}
      />
    </label>
  );
}

/** "In: Review · Tue 10:00", plus how many other events also list the task. */
function triggerLabel(
  taskId: string,
  linked: CalendarTaskLink[],
  timeFormat: TimeFormat,
) {
  const label = taskEventLabel(
    taskId,
    linked,
    new Date(),
    deviceTimeZone(),
    timeFormat,
  );
  if (!label) return "None";
  const more = linked.length > 1 ? ` +${linked.length - 1}` : "";
  return `In: ${label}${more}`;
}

function emptyLabel(needle: string) {
  return needle.trim()
    ? "No matching events"
    : `No events in the next ${CANDIDATE_DAYS} days`;
}

function formatWhen(option: EventLinkOption, timeFormat: TimeFormat) {
  if (option.recurring) return "Repeats";
  const start = new Date(option.start);
  const day = start.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  return `${day}, ${formatTimeOfDay(start, timeFormat)}`;
}

function startOfToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

const DAY_MS = 86_400_000;
const CANDIDATE_DAYS = 30;
