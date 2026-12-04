"use client";

import { useState } from "react";
import {
  CalendarDays,
  Clock,
  Layers,
  MoveHorizontal,
  RefreshCw,
} from "lucide-react";
import { Button } from "@repo/ui";
import type {
  AutoscaleMode,
  CalendarEvent,
  CalendarRsvpStatus,
  TaskRecurrence,
} from "@repo/api/todex";

import type { CalendarBlock } from "./calendar-blocks";
import {
  AutoscaleSelect,
  DateTimeValue,
  LabelRow,
  QuickCard,
  RepeatValue,
  RsvpField,
  SpaceSelect,
  TitleField,
} from "./calendar-panel-ui";

/** Quick editor next to a clicked event; same frame as the new-event card. */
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
  boards: { id: string; name: string; color?: string | null }[];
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
    autoscaleMode: series?.autoscaleMode ?? null,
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
  const [autoscaleMode, setAutoscaleMode] = useState<AutoscaleMode | null>(
    initial.autoscaleMode,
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
    autoscaleMode !== initial.autoscaleMode ||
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
      header={
        block.readOnly || block.rsvpStatus ? (
          <RsvpField value={block.rsvpStatus} onChange={onRsvp} />
        ) : null
      }
      title={
        <TitleField
          value={title}
          placeholder="Event title"
          disabled={locked}
          onChange={setTitle}
        />
      }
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
          ...(autoscaleMode !== initial.autoscaleMode ? { autoscaleMode } : {}),
          ...(recurrenceChanged ? { recurrence } : {}),
        }).finally(() => setPending(false));
      }}
      footer={
        locked ? (
          <span className="mr-auto px-1 text-xs text-muted-foreground">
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
      <LabelRow icon={CalendarDays} label="Date">
        <DateTimeValue
          part="date"
          start={range.start}
          end={range.end}
          allDay={block.allDay}
          disabled={locked}
          onChange={setRange}
        />
      </LabelRow>
      {block.allDay ? null : (
        <LabelRow icon={Clock} label="Time">
          <DateTimeValue
            part="time"
            showDuration
            start={range.start}
            end={range.end}
            allDay={false}
            disabled={locked}
            onChange={setRange}
          />
        </LabelRow>
      )}
      <LabelRow icon={RefreshCw} label="Repeat">
        <RepeatValue
          recurrence={recurrence}
          start={range.start}
          disabled={locked}
          readOnlyLabel={series?.rawRrule ? "Custom (Google Calendar)" : null}
          onChange={setRecurrence}
        />
      </LabelRow>
      <LabelRow icon={Layers} label="Space">
        <SpaceSelect
          boards={boards}
          spaceId={spaceId}
          disabled={locked}
          onChange={setSpaceId}
        />
      </LabelRow>
      <LabelRow icon={MoveHorizontal} label="Autoscale">
        <AutoscaleSelect
          value={autoscaleMode}
          disabled={locked}
          onChange={setAutoscaleMode}
        />
      </LabelRow>
    </QuickCard>
  );
}

export interface EventPreview {
  block: CalendarBlock;
  left: number;
  top: number;
  maxHeight: number;
}
