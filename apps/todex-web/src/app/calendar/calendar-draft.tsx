"use client";

import { useEffect, useState, type Ref } from "react";
import { Hourglass, MoveHorizontal } from "lucide-react";

import type { Space } from "@repo/api/todex";

import { Button } from "@components/ui";
import { deviceTimeZone } from "./calendar-datetime";
import {
  EventFieldRows,
  parseEmails,
  sameFields,
  validEmails,
  type EventFields,
} from "./calendar-event-fields";
import {
  AutoscaleSelect,
  LabelRow,
  QuickCard,
  SegmentedTabs,
  TitleField,
  TravelValue,
} from "./calendar-panel-ui";
import { useCalendar, type CalendarTaskCreate } from "./calendar-provider";
import { TaskScopeSection } from "./calendar-task-scope";
import { useNewEventAutoscale } from "./use-new-event-autoscale";

/** New task or event on a selected slot; same frame as the existing-event card. */
export function CalendarDraft({
  ref,
  draft,
  onRange,
  onKind,
  onCancel,
  onDirty,
  onCreate,
}: CalendarDraftProps) {
  const {
    state: { boards, tasks },
  } = useCalendar();
  const newEventAutoscale = useNewEventAutoscale();
  const [initial] = useState<EventFields>(() => ({
    ...EMPTY_FIELDS,
    ...newEventAutoscale,
    ...draftRange(draft),
  }));
  const [initialTaskSpaceId] = useState(() => defaultTaskSpace(boards));
  // The slot stays with the grid, which highlights it; everything else is kept here.
  const [values, setValues] = useState(initial);
  const [taskSpaceId, setTaskSpaceId] = useState(initialTaskSpaceId);
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState(false);
  const isTask = draft.kind === "task";
  const event: EventFields = { ...values, ...draftRange(draft) };
  const fields = isTask
    ? { ...event, spaceId: taskSpaceId, taskScope: [] }
    : event;
  const dirty =
    !sameFields(event, initial) || taskSpaceId !== initialTaskSpaceId;
  const canCreate =
    fields.title.trim().length > 0 &&
    Date.parse(fields.start) < Date.parse(fields.end) &&
    (isTask ? Boolean(taskSpaceId) : validEmails(fields.participants));

  useEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);

  function change(patch: Partial<EventFields>) {
    if (isTask && patch.spaceId !== undefined) {
      setTaskSpaceId(patch.spaceId);
      return;
    }
    setValues((current) => ({ ...current, ...patch }));
    if (
      patch.start !== undefined ||
      patch.end !== undefined ||
      patch.allDay !== undefined
    ) {
      onRange({
        start: new Date(patch.start ?? event.start),
        end: new Date(patch.end ?? event.end),
        allDay: patch.allDay ?? event.allDay,
      });
    }
  }

  function create() {
    if (!canCreate || pending) return;
    setPending(true);
    void onCreate(
      isTask && taskSpaceId
        ? { kind: "task", body: taskBody(fields, taskSpaceId) }
        : { kind: "event", body: eventBody(fields) },
    )
      .catch(() => undefined)
      .finally(() => setPending(false));
  }

  return (
    <QuickCard
      ref={ref}
      className="calendar-draft"
      label={isTask ? "New task" : "New event"}
      position={draft}
      expanded={expanded}
      header={
        <SegmentedTabs
          value={draft.kind}
          options={KIND_OPTIONS}
          onChange={onKind}
        />
      }
      title={
        <TitleField
          autoFocus
          value={fields.title}
          placeholder={isTask ? "Task title" : "Event title"}
          onChange={(title) => change({ title })}
        />
      }
      onClose={onCancel}
      onMore={() => setExpanded(!expanded)}
      onSubmit={create}
      footer={
        <Button
          type="submit"
          size="sm"
          variant="primary"
          loading={pending}
          disabled={!canCreate}
        >
          Create
        </Button>
      }
    >
      <EventFieldRows
        fields={fields}
        boards={boards}
        expanded={expanded}
        isTask={isTask}
        autoscale={
          isTask ? null : (
            <>
              <LabelRow icon={MoveHorizontal} label="Autoscale">
                <AutoscaleSelect
                  value={fields.autoscaleMode}
                  onChange={(autoscaleMode) => change({ autoscaleMode })}
                />
              </LabelRow>
              {expanded ? (
                <LabelRow icon={Hourglass} label="Buffer">
                  <TravelValue
                    before={fields.bufferBeforeMinutes}
                    after={fields.bufferAfterMinutes}
                    onChange={change}
                  />
                </LabelRow>
              ) : null}
            </>
          )
        }
        onChange={change}
      />
      {!isTask && (expanded || fields.spaceId) ? (
        <TaskScopeSection
          className="-mx-4 mt-2 px-4 pb-0 pt-2"
          taskIds={fields.taskScope}
          tasks={tasks}
          spaceId={fields.spaceId}
          locked={false}
          eventWindow={{ start: fields.start, end: fields.end }}
          onChange={(taskScope) => change({ taskScope })}
        />
      ) : null}
    </QuickCard>
  );
}

/** Tasks need a space: the first non-inbox space, else the inbox. */
function defaultTaskSpace(boards: Space[]) {
  return (boards.find((board) => !board.isInbox) ?? boards[0])?.id ?? null;
}

function draftRange(draft: DraftSelection) {
  return {
    start: draft.start.toISOString(),
    end: draft.end.toISOString(),
    allDay: draft.allDay,
  };
}

function taskBody(fields: EventFields, spaceId: string): CalendarTaskCreate {
  return {
    spaceId,
    title: fields.title.trim(),
    startAt: fields.start,
    endAt: fields.end,
    description: fields.description,
    recurrence: fields.recurrence,
  };
}

function eventBody({ autoscaleMode, ...fields }: EventFields) {
  return {
    ...fields,
    title: fields.title.trim(),
    participants: parseEmails(fields.participants),
    timeZone: deviceTimeZone(),
    ...(autoscaleMode ? { autoscaleMode } : {}),
  };
}

const EMPTY_FIELDS = {
  title: "",
  spaceId: null,
  recurrence: null,
  participants: "",
  description: "",
  taskScope: [],
  autoscaleMode: null,
  bufferBeforeMinutes: 0,
  bufferAfterMinutes: 0,
};

const KIND_OPTIONS: { value: DraftKind; label: string }[] = [
  { value: "event", label: "Event" },
  { value: "task", label: "Task" },
];

export type DraftKind = "event" | "task";

export interface DraftRange {
  start: Date;
  end: Date;
  allDay: boolean;
}

export interface DraftSelection extends DraftRange {
  kind: DraftKind;
  left: number;
  top: number;
  maxHeight: number;
}

export type DraftCreate =
  | { kind: "event"; body: ReturnType<typeof eventBody> }
  | { kind: "task"; body: CalendarTaskCreate };

interface CalendarDraftProps {
  ref?: Ref<HTMLFormElement>;
  draft: DraftSelection;
  onRange: (range: DraftRange) => void;
  onKind: (kind: DraftKind) => void;
  onCancel: () => void;
  /** Whether closing now would lose something typed. */
  onDirty: (dirty: boolean) => void;
  onCreate: (created: DraftCreate) => Promise<void>;
}
