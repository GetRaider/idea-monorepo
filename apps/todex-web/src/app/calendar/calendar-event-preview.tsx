"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays, UserCheck } from "lucide-react";

import type { CalendarEvent, CalendarRsvpStatus } from "@repo/api/todex";

import { Button } from "@components/ui";
import { CalendarAutoscaleRows } from "./calendar-autoscale";
import { blockTaskScope, type CalendarBlock } from "./calendar-blocks";
import { deviceTimeZone } from "./calendar-datetime";
import {
  EventFieldRows,
  parseEmails,
  sameFields,
  validEmails,
  type EventFields,
} from "./calendar-event-fields";
import { JoinMeetingLink } from "./calendar-meeting-link";
import {
  CardKind,
  DeleteEventButton,
  QuickCard,
  RsvpField,
  TitleField,
} from "./calendar-panel-ui";
import { useCalendar } from "./calendar-provider";
import { TaskScopeSection } from "./calendar-task-scope";

/** Editor next to a clicked event; same frame as the new-event card. */
export function CalendarEventPreview({
  preview,
  canDeleteOne,
  onOpenTask,
  onClose,
  onDirty,
  onSave,
  onRsvp,
  onDelete,
}: CalendarEventPreviewProps) {
  const {
    state: { events, tasks, boards },
  } = useCalendar();
  const block = preview.block;
  // Read once: a refetch must not change what counts as edited, and the grid
  // may move to dates that no longer load this event.
  const [{ event, series, initial }] = useState(() =>
    openedEvent(block, events),
  );
  const [fields, setFields] = useState(initial);
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState(false);
  const locked = block.readOnly;
  const dirty = !locked && !sameFields(fields, initial);
  const canSave =
    dirty &&
    fields.title.trim().length > 0 &&
    Date.parse(fields.start) < Date.parse(fields.end) &&
    validEmails(fields.participants);
  const occurrenceStart = block.originalStart ?? block.start.toISOString();

  useEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);

  function change(patch: Partial<EventFields>) {
    setFields((current) => ({ ...current, ...patch }));
  }

  function submit(notifyGuests: boolean) {
    if (!canSave || pending) return;
    setPending(true);
    void onSave(eventEdit(fields, initial, event, notifyGuests))
      .catch(() => undefined)
      .finally(() => setPending(false));
  }
  useSaveAndNotifyShortcut(() => submit(true));

  return (
    <QuickCard
      className="calendar-event-preview"
      label="Event"
      position={preview}
      expanded={expanded}
      header={<CardKind icon={CalendarDays}>Event</CardKind>}
      actions={
        locked ? null : (
          <DeleteEventButton
            repeating={block.series}
            canDeleteOne={canDeleteOne}
            onDelete={onDelete}
          />
        )
      }
      title={
        <TitleField
          value={fields.title}
          placeholder="Event title"
          disabled={locked}
          onChange={(title) => change({ title })}
        />
      }
      onClose={onClose}
      onMore={() => setExpanded(!expanded)}
      onSubmit={() => submit(false)}
      footer={
        <>
          <span className="mr-auto flex items-center gap-1.5">
            <UserCheck
              size={14}
              className="text-muted-foreground"
              aria-hidden
            />
            <span className="text-xs text-muted-foreground">Going?</span>
            <RsvpField size="sm" value={block.rsvpStatus} onChange={onRsvp} />
          </span>
          {locked ? (
            <span className="text-xs text-muted-foreground">
              Only the organizer can edit
            </span>
          ) : (
            <Button
              type="submit"
              size="sm"
              variant="primary"
              loading={pending}
              disabled={!canSave}
            >
              Save
            </Button>
          )}
        </>
      }
    >
      <JoinMeetingLink
        meetingUrl={event?.meetingUrl ?? series?.meetingUrl}
        description={initial.description}
        className="mb-2 self-start"
      />
      <EventFieldRows
        fields={fields}
        boards={boards}
        expanded={expanded}
        locked={locked}
        customRepeat={Boolean(series?.rawRrule)}
        autoscale={
          event ? (
            <CalendarAutoscaleRows
              event={event}
              occurrence={block.originalStart}
              fields={fields}
              expanded={expanded}
              locked={locked}
              onChange={change}
            />
          ) : null
        }
        onChange={change}
      />
      <TaskScopeSection
        className="-mx-4 mt-2 px-4 pb-0 pt-2"
        taskIds={fields.taskScope}
        tasks={tasks}
        spaceId={fields.spaceId}
        locked={locked}
        onChange={(taskScope) => change({ taskScope })}
        onOpen={onOpenTask}
        eventWindow={{ start: fields.start, end: fields.end }}
        occurrenceStart={occurrenceStart}
        adding={preview.addTasks}
      />
    </QuickCard>
  );
}

function openedEvent(block: CalendarBlock, events: CalendarEvent[]) {
  const event = events.find((item) => item.id === block.eventId) ?? null;
  // The series master for an occurrence; the event itself when it does not repeat.
  const series =
    events.find((item) => item.id === (block.seriesEventId ?? block.eventId)) ??
    event;
  const initial: EventFields = {
    title: block.title,
    allDay: block.allDay,
    start: block.start.toISOString(),
    end: block.end.toISOString(),
    spaceId: block.spaceId ?? null,
    recurrence: series?.recurrence ?? null,
    participants: event?.participants.join(", ") ?? "",
    description: event?.description ?? "",
    taskScope: blockTaskScope(block, events),
    autoscaleMode: event?.autoscaleMode ?? null,
    bufferBeforeMinutes: series?.bufferBeforeMinutes ?? 0,
    bufferAfterMinutes: series?.bufferAfterMinutes ?? 0,
  };
  return { event, series, initial };
}

/** What to send: buffers go to the whole series, the rest to the chosen occurrences. */
function eventEdit(
  fields: EventFields,
  initial: EventFields,
  event: CalendarEvent | null,
  notifyGuests: boolean,
): EventEdit {
  const buffers = {
    bufferBeforeMinutes: fields.bufferBeforeMinutes,
    bufferAfterMinutes: fields.bufferAfterMinutes,
  };
  const initialBuffers = {
    bufferBeforeMinutes: initial.bufferBeforeMinutes,
    bufferAfterMinutes: initial.bufferAfterMinutes,
  };
  const scopeChanged =
    fields.taskScope.join(",") !== initial.taskScope.join(",");
  const othersChanged = !sameFields(
    { ...fields, ...initialBuffers, taskScope: initial.taskScope },
    initial,
  );
  const changed = <Key extends keyof EventFields>(key: Key) =>
    JSON.stringify(fields[key]) === JSON.stringify(initial[key])
      ? {}
      : { [key]: fields[key] };
  const notify = notifyGuests ? { notifyGuests: true } : {};
  // A scope-only change lets a repeating event ask whether new tasks repeat.
  const scopeBody = scopeChanged ? { taskScope: fields.taskScope } : {};
  const othersBody = othersChanged
    ? {
        title: fields.title.trim(),
        start: fields.start,
        end: fields.end,
        allDay: fields.allDay,
        spaceId: fields.spaceId,
        timeZone: event?.timeZone || deviceTimeZone(),
        ...changed("recurrence"),
        ...changed("description"),
        ...changed("autoscaleMode"),
        ...(fields.participants === initial.participants
          ? {}
          : { participants: parseEmails(fields.participants) }),
      }
    : {};
  return {
    body:
      scopeChanged || othersChanged
        ? { ...othersBody, ...scopeBody, ...notify }
        : null,
    buffers:
      JSON.stringify(buffers) === JSON.stringify(initialBuffers)
        ? null
        : { ...buffers, ...notify },
  };
}

/** ⌘⇧Enter: save the open card and email the guests. */
function useSaveAndNotifyShortcut(save: () => void) {
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Enter" || !event.shiftKey) return;
      if (!(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      saveRef.current();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
}

export interface EventPreview {
  block: CalendarBlock;
  /** Opened to link tasks: the task list is open from the start. */
  addTasks?: boolean;
  left: number;
  top: number;
  maxHeight: number;
}

export interface EventEdit {
  /** null when only the buffers changed. */
  body: Record<string, unknown> | null;
  buffers: {
    bufferBeforeMinutes: number;
    bufferAfterMinutes: number;
    notifyGuests?: boolean;
  } | null;
}

interface CalendarEventPreviewProps {
  preview: EventPreview;
  /** A single occurrence of a repeating event can be deleted on its own. */
  canDeleteOne: boolean;
  onOpenTask: (taskId: string) => void;
  onClose: () => void;
  /** Whether closing now would lose a change. */
  onDirty: (dirty: boolean) => void;
  onSave: (edit: EventEdit) => Promise<void>;
  onRsvp: (status: CalendarRsvpStatus) => void;
  onDelete: (scope: "instance" | "all") => void;
}
