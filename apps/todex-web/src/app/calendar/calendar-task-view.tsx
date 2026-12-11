"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Trash2 } from "lucide-react";
import { Button } from "@repo/ui";
import type { Task } from "@repo/api/todex";

import { tasksUrlHelper } from "@/helpers/tasks-url.helper";

import { useCalendar } from "./calendar-provider";
import {
  EVENT_PANEL_ASIDE,
  PanelIconButton,
  SidePanel,
  TitleField,
} from "./calendar-panel-ui";
import { DeleteTaskDialog } from "../planning/delete-task-dialog";
import { TaskFieldRows } from "./calendar-task-card";
import { sanitizeTaskDescription } from "./calendar-task-description";
import { taskPatch, type TaskDraft } from "./calendar-task-helpers";

/** Full view of a task opened from the calendar: the event panel's layout with task fields. */
export function CalendarTaskView() {
  const {
    state: { selectedEvent, selectedTaskId, selectedTask },
  } = useCalendar();
  if (selectedEvent || !selectedTaskId) return null;
  if (!selectedTask) return <MissingTask />;
  return (
    <TaskEditor
      key={`${selectedTask.id}:${selectedTask.version}`}
      task={selectedTask}
    />
  );
}

function TaskEditor({ task }: { task: Task }) {
  const {
    state: { boards },
    actions: { closeTask, updateTask, removeTask },
  } = useCalendar();
  const router = useRouter();
  const slot = task.scheduleSlots
    .filter((item) => item.retiredAt == null)
    .sort(
      (left, right) => Date.parse(left.startAt) - Date.parse(right.startAt),
    )[0];
  // Fixed at open: an unscheduled task's default time must not drift each render.
  const [saved] = useState(() => savedDraft(task, slot));
  const [draft, setDraft] = useState<TaskDraft>(saved);
  const [pending, setPending] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const patch = taskPatch(draft, saved);
  const dirty = Object.keys(patch).length > 0;
  const canSave =
    dirty &&
    draft.title.trim().length > 0 &&
    Date.parse(draft.start) < Date.parse(draft.end);
  const href = tasksUrlHelper.routing.buildBoardUrl(task.spaceId, task.taskKey);

  function save() {
    if (!canSave || pending) return;
    setPending(true);
    void updateTask(task.id, { slotId: slot?.id ?? null, ...patch })
      .then(() => closeTask())
      .catch(() => undefined)
      .finally(() => setPending(false));
  }

  return (
    <SidePanel
      className={EVENT_PANEL_ASIDE}
      header={
        <TitleField
          value={draft.title}
          placeholder="Task title"
          onChange={(title) => setDraft((current) => ({ ...current, title }))}
        />
      }
      actions={
        <>
          <PanelIconButton
            label="Delete task"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 size={15} />
          </PanelIconButton>
          <PanelIconButton
            label="Open in Tasks"
            onClick={() => router.push(href)}
          >
            <ExternalLink size={15} />
          </PanelIconButton>
        </>
      }
      onClose={closeTask}
      footer={
        <>
          <Button type="button" size="sm" variant="ghost" onClick={closeTask}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            variant="solid"
            loading={pending}
            disabled={!canSave}
            onClick={save}
          >
            Save
          </Button>
        </>
      }
    >
      <form
        className="flex min-h-full flex-1 flex-col"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <div className="flex flex-col gap-0.5 px-5 py-3">
          <TaskFieldRows
            draft={draft}
            task={task}
            boards={boards}
            showKey
            onChange={(change) =>
              setDraft((current) => ({ ...current, ...change }))
            }
          />
        </div>
        <div className="flex-1 border-t border-border px-5 py-4">
          {task.description.trim() ? (
            <div
              className="text-sm leading-relaxed [&_p]:my-1"
              dangerouslySetInnerHTML={{
                __html: sanitizeTaskDescription(task.description),
              }}
            />
          ) : (
            <p className="text-sm text-muted-foreground">No description</p>
          )}
        </div>
      </form>
      {deleteOpen ? (
        <DeleteTaskDialog
          description={`Delete "${task.summary}"?`}
          repeats={Boolean(task.seriesId)}
          onClose={() => setDeleteOpen(false)}
          onDelete={(scope) =>
            removeTask(task.id, scope).then(() => closeTask())
          }
        />
      ) : null}
    </SidePanel>
  );
}

function MissingTask() {
  const {
    actions: { closeTask },
  } = useCalendar();
  return (
    <SidePanel className={EVENT_PANEL_ASIDE} title="Task" onClose={closeTask}>
      <p className="px-5 py-4 text-sm text-muted-foreground">
        This task could not be found.
      </p>
    </SidePanel>
  );
}

function savedDraft(
  task: Task,
  slot: { startAt: string; endAt: string } | undefined,
): TaskDraft {
  const start = slot?.startAt ?? new Date().toISOString();
  const end =
    slot?.endAt ??
    new Date(
      Date.parse(start) + (task.estimation ?? 30) * 60_000,
    ).toISOString();
  return {
    title: task.summary,
    start,
    end,
    status: task.status,
    priority: task.priority,
    spaceId: task.spaceId,
    estimation: task.estimation ?? null,
  };
}
