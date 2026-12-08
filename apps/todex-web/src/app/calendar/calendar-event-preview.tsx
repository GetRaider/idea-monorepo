"use client";

import { useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  Clock,
  Layers,
  MoveHorizontal,
  RefreshCw,
  UserCheck,
} from "lucide-react";
import { Button } from "@repo/ui";
import type {
  AutoscaleMode,
  CalendarEvent,
  CalendarRsvpStatus,
  Task,
  TaskRecurrence,
} from "@repo/api/todex";

import type { CalendarBlock } from "./calendar-blocks";
import {
  AutoscaleSelect,
  DeleteEventButton,
  DateTimeValue,
  LabelRow,
  QuickCard,
  RepeatValue,
  RsvpField,
  SpaceSelect,
  TitleField,
} from "./calendar-panel-ui";
import { JoinMeetingLink } from "./calendar-meeting-link";
import { TaskScopeSection } from "./calendar-task-scope";

/** Quick editor next to a clicked event; same frame as the new-event card. */
export function CalendarEventPreview({
  preview,
  series,
  boards,
  taskScope: initialScope,
  tasks,
  onOpenTask,
  onClose,
  onMore,
  onSave,
  onRsvp,
  canDeleteOne,
  onDelete,
}: {
  preview: EventPreview;
  /** The event row (the series master for an occurrence); null when not loaded. */
  series: CalendarEvent | null;
  boards: { id: string; name: string; color?: string | null }[];
  /** Tasks linked to this event (or occurrence). */
  taskScope: string[];
  tasks: Task[];
  onOpenTask: (taskId: string) => void;
  onClose: () => void;
  onMore: () => void;
  onSave: (body: Record<string, unknown>) => Promise<void>;
  onRsvp: (status: CalendarRsvpStatus) => void;
  /** A single occurrence of a repeating event can be deleted on its own. */
  canDeleteOne: boolean;
  onDelete: (scope: "instance" | "all") => void;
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
  const [taskScope, setTaskScope] = useState(initialScope);
  const [pending, setPending] = useState(false);
  const locked = block.readOnly;
  const scopeChanged = taskScope.join(",") !== initialScope.join(",");
  const recurrenceChanged =
    JSON.stringify(recurrence) !== JSON.stringify(initial.recurrence);
  const othersChanged =
    title.trim() !== block.title ||
    range.start !== initial.start ||
    range.end !== initial.end ||
    spaceId !== initial.spaceId ||
    autoscaleMode !== initial.autoscaleMode ||
    recurrenceChanged;
  const dirty = othersChanged || scopeChanged;
  const canSave =
    !locked &&
    dirty &&
    title.trim().length > 0 &&
    Date.parse(range.start) < Date.parse(range.end);

  function submit(notifyGuests: boolean) {
    if (!canSave || pending) return;
    setPending(true);
    if (!othersChanged) {
      void onSave({
        taskScope,
        ...(notifyGuests ? { notifyGuests: true } : {}),
      }).finally(() => setPending(false));
      return;
    }
    void onSave({
      title: title.trim(),
      start: range.start,
      end: range.end,
      allDay: block.allDay,
      spaceId,
      ...(autoscaleMode !== initial.autoscaleMode ? { autoscaleMode } : {}),
      ...(recurrenceChanged ? { recurrence } : {}),
      ...(scopeChanged ? { taskScope } : {}),
      ...(notifyGuests ? { notifyGuests: true } : {}),
    }).finally(() => setPending(false));
  }
  useSaveAndNotifyShortcut(() => submit(true));

  return (
    <QuickCard
      className="calendar-event-preview"
      position={preview}
      header={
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
          value={title}
          placeholder="Event title"
          disabled={locked}
          onChange={setTitle}
        />
      }
      onClose={onClose}
      onMore={onMore}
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
          {locked ? null : (
            <Button
              type="submit"
              size="sm"
              variant="solid"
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
        meetingUrl={series?.meetingUrl}
        description={series?.description ?? block.description}
        className="mb-2 self-start"
      />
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
      <TaskScopeSection
        className="-mx-4 mt-2 px-4 pb-0 pt-2"
        taskIds={taskScope}
        tasks={tasks}
        spaceId={spaceId}
        locked={locked}
        onChange={setTaskScope}
        onOpen={onOpenTask}
        eventWindow={range}
        occurrenceStart={block.originalStart ?? block.start.toISOString()}
      />
    </QuickCard>
  );
}

export interface EventPreview {
  block: CalendarBlock;
  left: number;
  top: number;
  maxHeight: number;
}

/** ⌘⇧Enter: save the open card or panel and email the guests. */
export function useSaveAndNotifyShortcut(save: () => void) {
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
