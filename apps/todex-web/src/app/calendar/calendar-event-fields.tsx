"use client";

import type { ReactNode } from "react";
import {
  AlignLeft,
  CalendarDays,
  Clock,
  Layers,
  RefreshCw,
  Sun,
  Users,
} from "lucide-react";
import type { AutoscaleMode, TaskRecurrence } from "@repo/api/todex";

import { withAllDay } from "./calendar-datetime";
import {
  DateTimeValue,
  InlineText,
  LabelRow,
  RepeatValue,
  SpaceSelect,
  Switch,
} from "./calendar-panel-ui";
import { CalendarWhenFields } from "./calendar-when";

/** The rows new and existing events share: the first few, or every field when expanded. */
export function EventFieldRows({
  fields,
  boards,
  expanded,
  locked = false,
  isTask = false,
  customRepeat = false,
  autoscale,
  onChange,
}: EventFieldRowsProps) {
  return (
    <>
      <TimeRows
        fields={fields}
        locked={locked}
        expanded={expanded}
        allowAllDay={!isTask}
        onChange={onChange}
      />
      <LabelRow icon={RefreshCw} label="Repeat">
        <RepeatValue
          recurrence={fields.recurrence}
          start={fields.start}
          disabled={locked}
          readOnlyLabel={customRepeat ? "Custom (Google Calendar)" : null}
          onChange={(recurrence) => onChange({ recurrence })}
        />
      </LabelRow>
      <LabelRow icon={Layers} label="Space">
        <SpaceSelect
          boards={boards}
          spaceId={fields.spaceId}
          disabled={locked}
          requireSpace={isTask || fields.taskScope.length > 0}
          onChange={(spaceId) => {
            if (fields.taskScope.length === 0) return onChange({ spaceId });
            if (window.confirm("Changing space clears the linked tasks."))
              onChange({ spaceId, taskScope: [] });
          }}
        />
      </LabelRow>
      {autoscale}
      {expanded && !isTask ? (
        <LabelRow icon={Users} label="Participants">
          <InlineText
            label="Participants"
            value={fields.participants}
            placeholder="Add people"
            disabled={locked}
            invalid={!validEmails(fields.participants)}
            onChange={(participants) => onChange({ participants })}
          />
        </LabelRow>
      ) : null}
      {expanded ? (
        <div className="grid grid-cols-[1rem_5.5rem_minmax(0,1fr)] gap-x-3 pt-2">
          <AlignLeft size={16} className="mt-0.5 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">Description</span>
          <textarea
            value={fields.description}
            disabled={locked}
            aria-label="Description"
            placeholder="Add description..."
            className="min-h-24 w-full resize-y rounded-md bg-transparent px-1.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-60"
            onChange={(input) => onChange({ description: input.target.value })}
          />
        </div>
      ) : null}
    </>
  );
}

function TimeRows({
  fields,
  locked,
  expanded,
  allowAllDay,
  onChange,
}: TimeRowsProps) {
  const spansDays =
    fields.allDay ||
    Date.parse(fields.end) - Date.parse(fields.start) >= DAY_MS;
  const dateRow = (
    <LabelRow icon={CalendarDays} label="Date">
      <DateTimeValue
        part="date"
        start={fields.start}
        end={fields.end}
        allDay={fields.allDay}
        disabled={locked}
        onChange={onChange}
      />
    </LabelRow>
  );
  const allDayRow =
    expanded && allowAllDay ? (
      <LabelRow icon={Sun} label="All day">
        <Switch
          label="All day"
          checked={fields.allDay}
          disabled={locked}
          onChange={(allDay) =>
            onChange({
              allDay,
              ...withAllDay(fields.start, fields.end, allDay),
            })
          }
        />
      </LabelRow>
    ) : null;
  if (fields.allDay && !expanded) return dateRow;
  if (spansDays) {
    return (
      <>
        <LabelRow icon={Clock} label="Time">
          <div className="flex flex-col gap-1 px-1.5 py-1">
            <CalendarWhenFields
              allDay={fields.allDay}
              start={fields.start}
              end={fields.end}
              disabled={locked}
              onStart={(start) => onChange({ start })}
              onEnd={(end) => onChange({ end })}
            />
          </div>
        </LabelRow>
        {allDayRow}
      </>
    );
  }
  return (
    <>
      {dateRow}
      <LabelRow icon={Clock} label="Time">
        <DateTimeValue
          part="time"
          showDuration
          start={fields.start}
          end={fields.end}
          allDay={false}
          disabled={locked}
          onChange={onChange}
        />
      </LabelRow>
      {allDayRow}
    </>
  );
}

export function parseEmails(text: string) {
  return text
    .split(",")
    .map((email) => email.trim())
    .filter(Boolean);
}

export function validEmails(text: string) {
  return parseEmails(text).every((email) => email.includes("@"));
}

/** Same values, ignoring spaces that saving would trim. */
export function sameFields(left: EventFields, right: EventFields) {
  return comparable(left) === comparable(right);
}

function comparable(fields: EventFields) {
  return JSON.stringify({
    ...fields,
    title: fields.title.trim(),
    participants: parseEmails(fields.participants),
  });
}

const DAY_MS = 24 * 60 * 60_000;

export interface EventFields {
  title: string;
  allDay: boolean;
  start: string;
  end: string;
  spaceId: string | null;
  recurrence: TaskRecurrence | null;
  /** Comma-separated emails, as typed. */
  participants: string;
  description: string;
  taskScope: string[];
  autoscaleMode: AutoscaleMode | null;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
}

export type EventFieldsChange = (change: Partial<EventFields>) => void;

interface EventFieldRowsProps {
  fields: EventFields;
  boards: { id: string; name: string; color?: string | null }[];
  expanded: boolean;
  locked?: boolean;
  isTask?: boolean;
  /** A Google-only repeat rule, which can be shown but not edited. */
  customRepeat?: boolean;
  /** Autoscale, buffer and lock rows; they differ for new and existing events. */
  autoscale?: ReactNode;
  onChange: EventFieldsChange;
}

interface TimeRowsProps {
  fields: EventFields;
  locked: boolean;
  expanded: boolean;
  allowAllDay: boolean;
  onChange: EventFieldsChange;
}
