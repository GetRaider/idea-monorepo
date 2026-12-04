"use client";

import { useState } from "react";
import { Clock, Layers, Repeat } from "lucide-react";
import { Button } from "@repo/ui";
import type {
  CalendarEvent,
  CalendarRsvpStatus,
  TaskRecurrence,
} from "@repo/api/todex";

import { TaskRecurrencePicker } from "../planning/task-recurrence-picker";

import type { CalendarBlock } from "./calendar-blocks";
import {
  DetailRow,
  QuickCard,
  RsvpField,
  SpaceField,
  TitleField,
  WhenEditor,
} from "./calendar-panel-ui";

/** Quick editor shown next to a clicked event; same frame as the new-event card. */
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
  const initial = {
    start: block.start.toISOString(),
    end: block.end.toISOString(),
    spaceId: block.spaceId ?? null,
    recurrence: series?.recurrence ?? null,
  };
  const [title, setTitle] = useState(block.title);
  const [range, setRange] = useState({
    start: initial.start,
    end: initial.end,
  });
  const [spaceId, setSpaceId] = useState<string | null>(initial.spaceId);
  const [recurrence, setRecurrence] = useState<TaskRecurrence | null>(
    initial.recurrence,
  );
  const [pending, setPending] = useState(false);
  const locked = block.readOnly;
  const recurrenceChanged =
    JSON.stringify(recurrence) !== JSON.stringify(initial.recurrence);
  const dirty =
    title.trim() !== block.title ||
    range.start !== initial.start ||
    range.end !== initial.end ||
    spaceId !== initial.spaceId ||
    recurrenceChanged;
  const canSave =
    !locked &&
    dirty &&
    title.trim().length > 0 &&
    Date.parse(range.start) < Date.parse(range.end);

  return (
    <QuickCard
      className="calendar-event-preview"
      position={preview}
      onClose={onClose}
      onMore={onMore}
      onSubmit={() => {
        if (!canSave || pending) return;
        setPending(true);
        void onSave({
          title: title.trim(),
          start: range.start,
          end: range.end,
          allDay: block.allDay,
          spaceId,
          ...(recurrenceChanged ? { recurrence } : {}),
        }).finally(() => setPending(false));
      }}
      footer={
        locked ? (
          <span className="mr-auto text-xs text-muted-foreground">
            Only the organizer can edit this event
          </span>
        ) : (
          <Button
            type="submit"
            size="sm"
            variant="solid"
            disabled={!canSave || pending}
          >
            Save
          </Button>
        )
      }
    >
      <TitleField value={title} disabled={locked} onChange={setTitle} />
      <DetailRow icon={Clock} label="When">
        <WhenEditor
          start={range.start}
          end={range.end}
          allDay={block.allDay}
          disabled={locked}
          onChange={setRange}
        />
      </DetailRow>
      <DetailRow icon={Repeat} label="Repeat">
        {locked || series?.rawRrule ? (
          <span className="px-2 py-1.5 text-sm text-muted-foreground">
            {series?.rawRrule || series?.recurrence
              ? "Repeats (set in Google Calendar)"
              : "Doesn't repeat"}
          </span>
        ) : (
          <div className="px-2">
            <TaskRecurrencePicker
              recurrence={recurrence}
              scheduleDate={range.start}
              dueDate={null}
              detail=""
              onChange={setRecurrence}
            />
          </div>
        )}
      </DetailRow>
      <DetailRow icon={Layers} label="Space">
        <SpaceField
          boards={boards}
          spaceId={spaceId}
          disabled={locked}
          onChange={setSpaceId}
        />
      </DetailRow>
      {block.readOnly || block.rsvpStatus ? (
        <div className="pl-8 pt-1">
          <RsvpField value={block.rsvpStatus} onChange={onRsvp} />
        </div>
      ) : null}
    </QuickCard>
  );
}

export interface EventPreview {
  block: CalendarBlock;
  left: number;
  top: number;
  maxHeight: number;
}
