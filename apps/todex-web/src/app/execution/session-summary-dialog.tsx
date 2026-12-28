"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { formatEstimation } from "@repo/api/todex";
import { cn, useDialogClose } from "@repo/ui";

import { Button, Dialog } from "@components/ui";
import { StatusDoneIcon, StatusTodoIcon } from "@components/icons";
import { toast } from "@lib/toast";
import { todexClient } from "@lib/todex-client";

import {
  EditorTemplateButton,
  type TemplateTarget,
} from "../knowledge/templates/template-menu";
import { TaskDescriptionEditor } from "../planning/task-description-editor";
import { startOfLocalDay } from "../planning/task-helpers";
import { spaceTasksQueryOptions, useTasks } from "../planning/tasks-provider";
import { ExecutionSpaceTile, SegmentedControl } from "./execution.ui";
import { useExecution } from "./execution-provider";
import { formatSpent } from "./execution-time";
import {
  sessionSummary,
  slotsAfterSession,
  type FinishedSession,
} from "./session-summary";

/** Shown after every Finish, on whatever page the session was finished. */
export function SessionSummaryDialog() {
  const {
    state: { finishedSession },
    actions: { closeSummary },
  } = useExecution();
  if (!finishedSession) return null;

  return (
    <Dialog
      key={finishedSession.session.id}
      title="Session complete"
      maxWidth={460}
      onClose={closeSummary}
    >
      <SessionSummary finished={finishedSession} />
    </Dialog>
  );
}

function SessionSummary({ finished }: { finished: FinishedSession }) {
  const { session, mode, goalMinutes, elapsedSeconds, tasks } = finished;
  const {
    actions: { saveNotes },
  } = useExecution();
  const requestClose = useDialogClose();
  const moveTasks = useMoveUnfinished();
  const [target, setTarget] = useState<MoveTarget>("queue");
  const [isSaving, setIsSaving] = useState(false);
  const noteRef = useRef<TemplateTarget>(null);
  const notesRef = useRef(session.notes);
  const saveNotesRef = useRef(saveNotes);
  saveNotesRef.current = saveNotes;
  const summary = sessionSummary(finished);
  const unfinishedCount = summary.unfinished.length;

  // Skip and Esc keep the note too: only moving the tasks is skipped.
  useEffect(
    () => () => {
      if (notesRef.current === session.notes) return;
      saveNotesRef.current(session.id, notesRef.current);
    },
    [session.id, session.notes],
  );

  async function save() {
    setIsSaving(true);
    const failedKeys =
      target === "queue" ? [] : await moveTasks(summary.unfinished, target);
    if (failedKeys.length > 0) {
      toast.error(`Could not move ${failedKeys.join(", ")}`, {
        description: "Still in the queue.",
      });
    } else {
      toast.success(
        `Session saved · ${formatSpent(elapsedSeconds)}, ${summary.done} of ${summary.total} done`,
      );
    }
    requestClose();
  }

  return (
    <div className="-mt-1 flex flex-col gap-4 text-[13px]">
      <div className="flex items-center gap-3">
        <ExecutionSpaceTile spaceId={session.spaceId} size={30} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">
            {tasks[0]?.spaceName}
          </p>
          <p className="text-xs text-muted-foreground">
            {mode === "timer" ? "Timer" : "Stopwatch"} · goal{" "}
            {formatEstimation(goalMinutes) || "0m"}
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-2 tabular-nums">
        <SummaryTile label="Time" value={formatSpent(elapsedSeconds)} />
        <SummaryTile
          label="Done"
          value={`${summary.done} of ${summary.total}`}
        />
        <SummaryTile
          label="Of goal"
          value={summary.goalPercent == null ? "—" : `${summary.goalPercent}%`}
          highlighted={(summary.goalPercent ?? 0) >= 100}
        />
      </dl>
      <ul className="max-h-[220px] overflow-y-auto border-y border-[#222226]">
        {summary.rows.map((row) => (
          <li
            key={row.id}
            className="flex min-h-9 items-center gap-2.5 border-t border-[#222226] px-0.5 first:border-t-0"
          >
            {row.isFinished ? (
              <StatusDoneIcon size={16} className="shrink-0 text-[#8fe0a8]" />
            ) : (
              <StatusTodoIcon size={16} className="shrink-0 text-[#8d8d93]" />
            )}
            <span
              className={cn(
                "min-w-0 flex-1 truncate",
                row.isFinished && "text-muted-foreground line-through",
              )}
            >
              {row.summary}
            </span>
            <span className="tabular-nums text-muted-foreground">
              {formatSpent(row.seconds)}
            </span>
          </li>
        ))}
      </ul>
      {unfinishedCount > 0 ? (
        <div>
          <p className="mb-1.5 text-xs text-muted-foreground">
            {unfinishedCount} not done. Move{" "}
            {unfinishedCount === 1 ? "it" : "them"} to
          </p>
          <SegmentedControl
            label="Move unfinished tasks to"
            value={target}
            options={MOVE_OPTIONS}
            onChange={setTarget}
          />
        </div>
      ) : null}
      <div role="group" aria-label="Note">
        <div className="mb-1.5 flex items-center justify-between">
          <p className="text-xs text-muted-foreground">Note</p>
          <EditorTemplateButton editorRef={noteRef} />
        </div>
        <TaskDescriptionEditor
          ref={noteRef}
          content={session.notes}
          placeholder="How did it go? Saved to Session history."
          onChange={(notes) => {
            notesRef.current = notes;
          }}
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={isSaving}
          onClick={requestClose}
        >
          Skip
        </Button>
        <Button type="button" loading={isSaving} onClick={() => void save()}>
          Save
        </Button>
      </div>
    </div>
  );
}

function SummaryTile({
  label,
  value,
  highlighted = false,
}: {
  label: string;
  value: string;
  highlighted?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-[10px] border border-[#242428] bg-[#18181b] px-3 py-2.5",
        highlighted && "border-[#8fe0a8]/35 bg-[#8fe0a8]/[0.06]",
      )}
    >
      <dt className="mb-0.5 text-[11.5px] text-muted-foreground">{label}</dt>
      <dd className="text-lg font-semibold leading-6">{value}</dd>
    </div>
  );
}

/** Reschedules the tasks and takes them out of the queue; returns keys that failed. */
function useMoveUnfinished() {
  const queryClient = useQueryClient();
  const {
    actions: { updateTask },
  } = useTasks();

  return async function moveUnfinished(
    tasks: FinishedSession["tasks"],
    target: Exclude<MoveTarget, "queue">,
  ) {
    const failedKeys: string[] = [];
    for (const { id, taskKey, spaceId } of tasks) {
      try {
        const spaceTasks = await queryClient.ensureQueryData(
          spaceTasksQueryOptions(spaceId),
        );
        const task = spaceTasks.find((item) => item.id === id);
        if (!task) throw new Error("Task not found");
        await updateTask(
          id,
          {
            scheduleSlots: slotsAfterSession(task, target, startOfLocalDay(1)),
          },
          { quiet: true, silent: true },
        );
        await todexClient.execution.removeQueued(id);
      } catch {
        failedKeys.push(taskKey);
      }
    }
    await queryClient.invalidateQueries({ queryKey: ["execution"] });
    return failedKeys;
  };
}

const MOVE_OPTIONS = [
  { value: "queue", label: "Keep in queue" },
  { value: "tomorrow", label: "Tomorrow" },
  { value: "backlog", label: "Backlog" },
] as const;

type MoveTarget = (typeof MOVE_OPTIONS)[number]["value"];
