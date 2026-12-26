"use client";

import { GrowingTextarea } from "./growing-textarea";
import { TaskLineNote } from "./task-section.ui";
import { directSubtasks } from "./task-helpers";
import { LinkedTaskTree } from "./task-subtasks";
import { useTasks } from "./tasks-provider";
import type { EpicEditor } from "./use-epic-editor";

/** The title wraps instead of being cut. Enter saves it. */
export function EpicTitle({ editor, className }: EpicTitleProps) {
  return (
    <GrowingTextarea
      aria-label="Name"
      value={editor.name}
      className={className}
      onChange={(event) => editor.changeName(event.target.value)}
      onBlur={editor.commitName}
      onKeyDown={(event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        event.currentTarget.blur();
      }}
    />
  );
}

export function EpicTasks({ editor }: EpicTasksProps) {
  const {
    state: { tasks },
    actions: { updateTask },
  } = useTasks();
  if (editor.tasks.length === 0) {
    return <TaskLineNote>No tasks yet</TaskLineNote>;
  }
  return editor.tasks.map((task) => (
    <LinkedTaskTree
      key={task.id}
      task={task}
      subtasks={directSubtasks(tasks, task.id)}
      removeLabel={`Take ${task.taskKey} out of the epic`}
      onRemove={() =>
        void updateTask(task.id, { epicId: null }, { quiet: true }).catch(
          () => undefined,
        )
      }
    />
  ));
}

interface EpicTasksProps {
  editor: EpicEditor;
}

interface EpicTitleProps extends EpicTasksProps {
  className?: string;
}
