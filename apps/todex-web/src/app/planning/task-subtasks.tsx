"use client";

import { formatEstimation, TaskStatus } from "@repo/api/todex";

import { Checkbox } from "@components/ui";
import { LinkIcon, PlusSquareIcon } from "@components/icons";

import { SearchPicker } from "./search-picker";
import { PRIORITY_DOT, StatusGlyph, StatusMenu } from "./task-board.ui";

import {
  isClosedStatus,
  linkableSubtasks,
  PRIORITY_LABEL,
  statusAfterDoneToggle,
} from "./task-helpers";
import { TaskLine, TaskLineNote, TaskTextButton } from "./task-section.ui";
import { useTasks } from "./tasks-provider";
import type { TaskEditor } from "./use-task-editor";

export function TaskSubtasks({ editor }: { editor: TaskEditor }) {
  const {
    actions: { createTask, setSelectedTaskId, updateTask, updateTaskStatus },
  } = useTasks();
  const { task, subtasks, subtaskDraft, setSubtaskDraft } = editor;

  function addDraft() {
    const summary = subtaskDraft?.trim();
    if (!summary) return;
    createTask(summary, task.id, {
      estimation: task.estimation,
      status: TaskStatus.TODO,
      priority: task.priority,
      spaceId: task.spaceId,
      sectionId: task.sectionId,
      epicId: task.epicId,
      scheduleDate: null,
      dueDate: null,
    });
    setSubtaskDraft("");
  }

  return (
    <>
      {subtaskDraft === null ? null : (
        <form
          className="flex min-h-[46px] items-center gap-2.5 px-4"
          onSubmit={(event) => {
            event.preventDefault();
            addDraft();
          }}
        >
          <PlusSquareIcon
            size={14}
            className="shrink-0 text-muted-foreground"
          />
          <input
            autoFocus
            aria-label="New subtask"
            placeholder="Subtask title, then Enter"
            value={subtaskDraft}
            className="min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-[#5b5b62]"
            onChange={(event) => setSubtaskDraft(event.target.value)}
            onBlur={() => {
              if (!subtaskDraft.trim()) setSubtaskDraft(null);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              event.stopPropagation();
              setSubtaskDraft(null);
            }}
          />
        </form>
      )}
      {subtasks.map((subtask) => (
        <TaskLine
          key={subtask.id}
          title={subtask.summary}
          done={isClosedStatus(subtask.status)}
          detail={`${subtask.taskKey} · ${formatEstimation(subtask.estimation)}`}
          lead={
            <>
              <Checkbox
                checked={subtask.status === TaskStatus.DONE}
                aria-label={`Mark "${subtask.summary}" done`}
                onCheckedChange={() =>
                  updateTaskStatus(
                    subtask.id,
                    statusAfterDoneToggle(subtask.status),
                  )
                }
              />
              <StatusMenu
                status={subtask.status}
                onSelect={(status) => updateTaskStatus(subtask.id, status)}
              />
              <span
                title={PRIORITY_LABEL[subtask.priority]}
                className={`size-2 rounded-full ${PRIORITY_DOT[subtask.priority]}`}
              />
            </>
          }
          onOpen={() => setSelectedTaskId(subtask.id)}
          removeLabel={`Remove subtask ${subtask.taskKey}`}
          onRemove={() =>
            void updateTask(
              subtask.id,
              { parentTaskId: null },
              { quiet: true },
            ).catch(() => undefined)
          }
        />
      ))}
      {subtasks.length === 0 && subtaskDraft === null ? (
        <TaskLineNote>No subtasks</TaskLineNote>
      ) : null}
    </>
  );
}

export function TaskSubtaskActions({ editor }: { editor: TaskEditor }) {
  const {
    actions: { updateTask },
  } = useTasks();
  const { task, spaceTasks, setSubtaskDraft } = editor;

  return (
    <>
      <TaskTextButton onClick={() => setSubtaskDraft("")}>
        <PlusSquareIcon size={13} />
        New subtask
      </TaskTextButton>
      <SearchPicker
        trigger={
          <TaskTextButton>
            <LinkIcon size={12} />
            Link existing
          </TaskTextButton>
        }
        hint="Make a task of this Space a subtask"
        placeholder="Search tasks…"
        emptyLabel="No tasks to link"
        items={linkableSubtasks(spaceTasks, task).map((item) => ({
          id: item.id,
          label: item.summary,
          detail: item.taskKey,
          mark: <StatusGlyph status={item.status} />,
        }))}
        onSelect={(taskId) =>
          void updateTask(
            taskId,
            { parentTaskId: task.id },
            { quiet: true },
          ).catch(() => undefined)
        }
      />
    </>
  );
}
