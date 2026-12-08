"use client";

import { useState, type Ref } from "react";
import {
  CalendarDays,
  Clock,
  Layers,
  MoveHorizontal,
  RefreshCw,
} from "lucide-react";
import { Button } from "@repo/ui";
import type { AutoscaleMode, Space, TaskRecurrence } from "@repo/api/todex";

import {
  AutoscaleSelect,
  DateTimeValue,
  LabelRow,
  QuickCard,
  RepeatValue,
  SegmentedTabs,
  SpaceSelect,
  TitleField,
} from "./calendar-panel-ui";

/** New task or event on a selected slot; same frame as the existing-event card. */
export function CalendarDraft({
  ref,
  draft,
  boards,
  onRange,
  onKind,
  onCancel,
  onMore,
  onCreate,
}: {
  ref?: Ref<HTMLFormElement>;
  draft: DraftSelection;
  boards: Space[];
  onRange: (start: Date, end: Date) => void;
  onKind: (kind: DraftKind) => void;
  onCancel: () => void;
  onMore: (fields: DraftFields) => void;
  onCreate: (body: DraftCreate) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [eventSpaceId, setEventSpaceId] = useState<string | null>(null);
  const [taskSpaceId, setTaskSpaceId] = useState<string | null>(() =>
    defaultTaskSpace(boards),
  );
  const [recurrence, setRecurrence] = useState<TaskRecurrence | null>(null);
  const [autoscaleMode, setAutoscaleMode] = useState<AutoscaleMode | null>(
    null,
  );
  const [pending, setPending] = useState(false);
  const isTask = draft.kind === "task";
  const spaceId = isTask ? taskSpaceId : eventSpaceId;
  const startIso = draft.start.toISOString();
  const endIso = draft.end.toISOString();
  const canCreate = title.trim().length > 0 && (!isTask || Boolean(spaceId));

  function changeRange(range: { start: string; end: string }) {
    onRange(new Date(range.start), new Date(range.end));
  }

  return (
    <QuickCard
      ref={ref}
      className="calendar-draft"
      position={draft}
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
          value={title}
          placeholder={isTask ? "Task title" : "Event title"}
          onChange={setTitle}
        />
      }
      onClose={onCancel}
      onMore={() =>
        onMore({
          title: title.trim(),
          taskId: "",
          kind: draft.kind,
          start: startIso,
          end: endIso,
          allDay: draft.allDay,
        })
      }
      onSubmit={() => {
        if (!canCreate || pending) return;
        setPending(true);
        const request =
          isTask && taskSpaceId
            ? onCreate({
                kind: "task",
                title: title.trim(),
                spaceId: taskSpaceId,
                startAt: startIso,
                endAt: endIso,
                recurrence,
              })
            : onCreate({
                kind: "event",
                title: title.trim(),
                start: startIso,
                end: endIso,
                allDay: draft.allDay,
                spaceId: eventSpaceId,
                recurrence,
                autoscaleMode,
              });
        void request.finally(() => setPending(false));
      }}
      footer={
        <Button
          type="submit"
          size="sm"
          variant="solid"
          loading={pending}
          disabled={!canCreate}
        >
          Create
        </Button>
      }
    >
      <LabelRow icon={CalendarDays} label="Date">
        <DateTimeValue
          part="date"
          start={startIso}
          end={endIso}
          allDay={draft.allDay}
          onChange={changeRange}
        />
      </LabelRow>
      {draft.allDay ? null : (
        <LabelRow icon={Clock} label="Time">
          <DateTimeValue
            part="time"
            showDuration
            start={startIso}
            end={endIso}
            allDay={false}
            onChange={changeRange}
          />
        </LabelRow>
      )}
      <LabelRow icon={RefreshCw} label="Repeat">
        <RepeatValue
          recurrence={recurrence}
          start={startIso}
          onChange={setRecurrence}
        />
      </LabelRow>
      <LabelRow icon={Layers} label="Space">
        <SpaceSelect
          boards={boards}
          spaceId={spaceId}
          requireSpace={isTask}
          onChange={isTask ? setTaskSpaceId : setEventSpaceId}
        />
      </LabelRow>
      {isTask ? null : (
        <LabelRow icon={MoveHorizontal} label="Autoscale">
          <AutoscaleSelect value={autoscaleMode} onChange={setAutoscaleMode} />
        </LabelRow>
      )}
    </QuickCard>
  );
}

/** Tasks need a space: the first non-inbox space, else the inbox. */
export function defaultTaskSpace(boards: Space[]) {
  return (boards.find((board) => !board.isInbox) ?? boards[0])?.id ?? null;
}

const KIND_OPTIONS: { value: DraftKind; label: string }[] = [
  { value: "task", label: "Task" },
  { value: "event", label: "Event" },
];

export type DraftKind = "event" | "task";

export interface DraftSelection {
  start: Date;
  end: Date;
  allDay: boolean;
  kind: DraftKind;
  left: number;
  top: number;
  maxHeight: number;
}

export interface DraftFields {
  title: string;
  taskId: string;
  kind: DraftKind;
  start: string;
  end: string;
  allDay: boolean;
}

export type DraftCreate =
  | {
      kind: "event";
      title: string;
      start: string;
      end: string;
      allDay: boolean;
      spaceId: string | null;
      recurrence: TaskRecurrence | null;
      autoscaleMode: AutoscaleMode | null;
    }
  | {
      kind: "task";
      title: string;
      spaceId: string;
      startAt: string;
      endAt: string;
      recurrence: TaskRecurrence | null;
    };
