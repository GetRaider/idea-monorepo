"use client";

import { useState, type Ref } from "react";
import { Clock, Layers, ListChecks, Repeat } from "lucide-react";
import { Button } from "@repo/ui";
import type { Space, Task, TaskRecurrence } from "@repo/api/todex";

import { TaskRecurrencePicker } from "../planning/task-recurrence-picker";

import {
  DetailRow,
  QuickCard,
  SegmentedTabs,
  SpaceField,
  TitleField,
  WhenEditor,
} from "./calendar-panel-ui";
import { TaskScopePicker } from "./calendar-task-scope";

/** New-event card on a selected slot; same frame as the existing-event card. */
export function CalendarDraft({
  ref,
  draft,
  tasks,
  boards,
  onRange,
  onKind,
  onCancel,
  onMore,
  onCreate,
}: {
  ref?: Ref<HTMLFormElement>;
  draft: DraftSelection;
  tasks: Task[];
  boards: Space[];
  onRange: (start: Date, end: Date) => void;
  onKind: (kind: DraftKind) => void;
  onCancel: () => void;
  onMore: (fields: DraftFields) => void;
  onCreate: (body: DraftCreate) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [taskId, setTaskId] = useState("");
  const [spaceId, setSpaceId] = useState<string | null>(null);
  const [recurrence, setRecurrence] = useState<TaskRecurrence | null>(null);
  const [pending, setPending] = useState(false);
  const startIso = draft.start.toISOString();
  const endIso = draft.end.toISOString();
  const canCreate =
    draft.kind === "event" ? title.trim().length > 0 : Boolean(taskId);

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
      onClose={onCancel}
      onMore={() =>
        onMore({
          title: title.trim(),
          taskId,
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
          draft.kind === "task"
            ? onCreate({
                kind: "task",
                taskId,
                startAt: startIso,
                endAt: endIso,
              })
            : onCreate({
                kind: "event",
                title: title.trim(),
                start: startIso,
                end: endIso,
                allDay: draft.allDay,
                spaceId,
                recurrence,
              });
        void request.finally(() => setPending(false));
      }}
      footer={
        <Button
          type="submit"
          size="sm"
          variant="solid"
          disabled={!canCreate || pending}
        >
          {draft.kind === "task" ? "Schedule" : "Create"}
        </Button>
      }
    >
      {draft.kind === "event" ? (
        <TitleField autoFocus value={title} onChange={setTitle} />
      ) : (
        <DetailRow icon={ListChecks} label="Task">
          <TaskScopePicker
            boards={boards}
            tasks={tasks}
            value={taskId ? [taskId] : []}
            selection="single"
            onChange={(taskIds) => setTaskId(taskIds[0] ?? "")}
          />
        </DetailRow>
      )}
      <DetailRow icon={Clock} label="When">
        <WhenEditor
          start={startIso}
          end={endIso}
          allDay={draft.allDay}
          onChange={(range) =>
            onRange(new Date(range.start), new Date(range.end))
          }
        />
      </DetailRow>
      {draft.kind === "event" ? (
        <>
          <DetailRow icon={Repeat} label="Repeat">
            <div className="px-2">
              <TaskRecurrencePicker
                recurrence={recurrence}
                scheduleDate={startIso}
                dueDate={null}
                detail=""
                onChange={setRecurrence}
              />
            </div>
          </DetailRow>
          <DetailRow icon={Layers} label="Space">
            <SpaceField
              boards={boards}
              spaceId={spaceId}
              onChange={setSpaceId}
            />
          </DetailRow>
        </>
      ) : null}
    </QuickCard>
  );
}

const KIND_OPTIONS: { value: DraftKind; label: string }[] = [
  { value: "event", label: "Event" },
  { value: "task", label: "Task" },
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
    }
  | {
      kind: "task";
      taskId: string;
      startAt: string;
      endAt: string;
    };
