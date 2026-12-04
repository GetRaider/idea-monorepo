"use client";

import { useState } from "react";
import { Button } from "@repo/ui";
import type {
  CalendarEvent,
  CalendarRsvpStatus,
  TaskRecurrence,
} from "@repo/api/todex";

import { CloseIcon } from "@components/icons";
import {
  combineLocalDateAndTime,
  isoToDateInput,
  isoToLocalTimeInput,
} from "../planning/task-helpers";
import { TaskRecurrencePicker } from "../planning/task-recurrence-picker";

import type { CalendarBlock } from "./calendar-blocks";
import { formatDurationLabel } from "./calendar-datetime";

const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120, 180, 240] as const;
const FIELD =
  "h-8 min-w-0 rounded-md border border-border bg-transparent px-2 text-sm disabled:opacity-40";

/** Quick editor shown next to a clicked event: when, space and repeat in one compact card. */
export function CalendarEventPreview({
  preview,
  series,
  boards,
  onClose,
  onMore,
  onSave,
  onRsvp,
}: {
  preview: EventPreview;
  /** The event row (the series master for an occurrence); null when not loaded. */
  series: CalendarEvent | null;
  boards: { id: string; name: string }[];
  onClose: () => void;
  onMore: () => void;
  onSave: (body: Record<string, unknown>) => Promise<void>;
  onRsvp: (status: CalendarRsvpStatus) => void;
}) {
  const block = preview.block;
  const [title, setTitle] = useState(block.title);
  const [start, setStart] = useState(block.start.toISOString());
  const [end, setEnd] = useState(block.end.toISOString());
  const [spaceId, setSpaceId] = useState<string | null>(block.spaceId ?? null);
  const [recurrence, setRecurrence] = useState<TaskRecurrence | null>(
    series?.recurrence ?? null,
  );
  const [pending, setPending] = useState(false);
  const locked = block.readOnly;
  const timeLocked = locked || block.allDay;
  const minutes = Math.max(
    15,
    Math.round((Date.parse(end) - Date.parse(start)) / 60_000),
  );
  const durationChoices = DURATION_OPTIONS.some((option) => option === minutes)
    ? DURATION_OPTIONS
    : [minutes, ...DURATION_OPTIONS].sort((left, right) => left - right);
  const canSave =
    title.trim().length > 0 && Date.parse(start) < Date.parse(end);
  const recurrenceChanged =
    JSON.stringify(recurrence) !== JSON.stringify(series?.recurrence ?? null);

  function moveStart(dateValue: string, timeValue: string) {
    const iso = combineLocalDateAndTime(dateValue, timeValue || "00:00");
    if (!iso) return;
    const nextStart = new Date(iso);
    setStart(nextStart.toISOString());
    setEnd(new Date(nextStart.getTime() + minutes * 60_000).toISOString());
  }

  function moveEnd(timeValue: string) {
    const iso = combineLocalDateAndTime(isoToDateInput(start), timeValue);
    if (!iso) return;
    let nextEnd = new Date(iso);
    // An end before the start means the event runs past midnight.
    if (nextEnd.getTime() <= Date.parse(start)) {
      nextEnd = new Date(nextEnd.getTime() + 24 * 60 * 60_000);
    }
    setEnd(nextEnd.toISOString());
  }

  return (
    <form
      className="calendar-event-preview absolute z-30 flex w-[20rem] max-w-[calc(100%-1rem)] flex-col gap-2 overflow-y-auto rounded-xl border border-border bg-popover p-3 shadow-lg"
      style={{
        left: preview.left,
        top: preview.top,
        maxHeight: preview.maxHeight,
      }}
      onMouseDown={(event) => event.stopPropagation()}
      onSubmit={(event) => {
        event.preventDefault();
        if (!canSave || pending || locked) return;
        setPending(true);
        void onSave({
          title: title.trim(),
          start,
          end,
          allDay: block.allDay,
          spaceId,
          ...(recurrenceChanged ? { recurrence } : {}),
        }).finally(() => setPending(false));
      }}
    >
      <div className="flex items-center gap-1">
        <input
          value={title}
          aria-label="Event title"
          disabled={locked}
          placeholder="Title"
          className="h-8 min-w-0 flex-1 rounded-md bg-transparent px-1 text-base font-medium outline-none hover:bg-accent/50 focus:bg-accent/50"
          onChange={(event) => setTitle(event.target.value)}
        />
        <button
          type="button"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent"
          aria-label="Close"
          onClick={onClose}
        >
          <CloseIcon size={14} />
        </button>
      </div>
      <input
        type="date"
        aria-label="Date"
        disabled={locked}
        value={isoToDateInput(start)}
        className={FIELD}
        onChange={(event) =>
          moveStart(event.target.value, isoToLocalTimeInput(start))
        }
      />
      {block.allDay ? null : (
        <div className="flex items-center gap-1">
          <input
            type="time"
            aria-label="Start"
            disabled={timeLocked}
            value={isoToLocalTimeInput(start)}
            className={`${FIELD} flex-1`}
            onChange={(event) =>
              moveStart(isoToDateInput(start), event.target.value)
            }
          />
          <span className="text-muted-foreground">–</span>
          <input
            type="time"
            aria-label="End"
            disabled={timeLocked}
            value={isoToLocalTimeInput(end)}
            className={`${FIELD} flex-1`}
            onChange={(event) => moveEnd(event.target.value)}
          />
          <select
            aria-label="Duration"
            disabled={timeLocked}
            value={minutes}
            className={`${FIELD} w-[5.5rem]`}
            onChange={(event) =>
              setEnd(
                new Date(
                  Date.parse(start) + Number(event.target.value) * 60_000,
                ).toISOString(),
              )
            }
          >
            {durationChoices.map((choice) => (
              <option key={choice} value={choice}>
                {formatDurationLabel(choice)}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="grid grid-cols-2 gap-1">
        <select
          aria-label="Space"
          disabled={locked}
          value={spaceId ?? ""}
          className={FIELD}
          onChange={(event) => setSpaceId(event.target.value || null)}
        >
          <option value="">No space</option>
          {boards.map((board) => (
            <option key={board.id} value={board.id}>
              {board.name}
            </option>
          ))}
        </select>
        {locked || series?.rawRrule ? (
          <span className="flex h-8 items-center truncate px-2 text-sm text-muted-foreground">
            {series?.rawRrule || series?.recurrence ? "Repeats" : "Once"}
          </span>
        ) : (
          <TaskRecurrencePicker
            recurrence={recurrence}
            scheduleDate={start}
            dueDate={null}
            detail=""
            onChange={setRecurrence}
          />
        )}
      </div>
      {block.readOnly || block.rsvpStatus ? (
        <div className="flex gap-1" aria-label="Going?">
          {RSVP.map((option) => (
            <button
              key={option.status}
              type="button"
              className={
                block.rsvpStatus === option.status
                  ? "flex-1 rounded-md bg-accent px-2 py-1 text-xs font-medium"
                  : "flex-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-accent"
              }
              onClick={() => onRsvp(option.status)}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
      <div className="flex items-center justify-between pt-1">
        <button type="button" className="text-sm text-primary" onClick={onMore}>
          More options
        </button>
        <Button
          type="submit"
          size="sm"
          variant="solid"
          disabled={!canSave || pending || locked}
        >
          Save
        </Button>
      </div>
    </form>
  );
}

const RSVP: { status: CalendarRsvpStatus; label: string }[] = [
  { status: "yes", label: "Yes" },
  { status: "no", label: "No" },
  { status: "maybe", label: "Maybe" },
];

export interface EventPreview {
  block: CalendarBlock;
  left: number;
  top: number;
  maxHeight: number;
}
