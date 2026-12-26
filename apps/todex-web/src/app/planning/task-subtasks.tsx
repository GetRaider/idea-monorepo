"use client";

import { formatEstimation, TaskStatus } from "@repo/api/todex";
import type { Task } from "@repo/api/todex";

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
import {
  TaskDraftLine,
  TaskLine,
  TaskLineNote,
  TaskTextButton,
} from "./task-section.ui";
import { useTasks } from "./tasks-provider";
import type { TaskEditor } from "./use-task-editor";

export function TaskSubtasks({ editor }: { editor: TaskEditor }) {
  const {
    actions: { createTask, updateTask },
  } = useTasks();
  const { task, subtasks, subtaskDraft, setSubtaskDraft } = editor;

  function addDraft(summary: string) {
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
        <TaskDraftLine
          label="New subtask"
          placeholder="Subtask title, then Enter"
          value={subtaskDraft}
          onChange={setSubtaskDraft}
          onAdd={addDraft}
        />
      )}
      {subtasks.map((subtask) => (
        <LinkedTaskLine
          key={subtask.id}
          task={subtask}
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

/** A task inside another item: check it off, change its status or open it. */
export function LinkedTaskLine({
  task,
  removeLabel,
  onRemove,
}: LinkedTaskLineProps) {
  const {
    actions: { setSelectedTaskId, updateTaskStatus },
  } = useTasks();
  return (
    <TaskLine
      title={task.summary}
      done={isClosedStatus(task.status)}
      detail={`${task.taskKey} · ${formatEstimation(task.estimation)}`}
      lead={
        <>
          <Checkbox
            checked={task.status === TaskStatus.DONE}
            aria-label={`Mark "${task.summary}" done`}
            onCheckedChange={() =>
              updateTaskStatus(task.id, statusAfterDoneToggle(task.status))
            }
          />
          <StatusMenu
            status={task.status}
            onSelect={(status) => updateTaskStatus(task.id, status)}
          />
          <span
            title={PRIORITY_LABEL[task.priority]}
            className={`size-2 rounded-full ${PRIORITY_DOT[task.priority]}`}
          />
        </>
      }
      onOpen={() => setSelectedTaskId(task.id)}
      removeLabel={removeLabel}
      onRemove={onRemove}
    />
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

interface LinkedTaskLineProps {
  task: Task;
  removeLabel: string;
  onRemove: () => void;
}
