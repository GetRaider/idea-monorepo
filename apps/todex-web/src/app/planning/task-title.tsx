"use client";

import { cn } from "@repo/ui";

import { GrowingTextarea } from "./growing-textarea";
import { isClosedStatus } from "./task-helpers";
import type { TaskEditor } from "./use-task-editor";

/** The title wraps instead of being cut. Enter saves it, Shift+Enter adds a subtask. */
export function TaskTitle({ editor, className }: TaskTitleProps) {
  return (
    <GrowingTextarea
      aria-label="Title"
      value={editor.summary}
      className={cn(
        className,
        isClosedStatus(editor.task.status) && "text-muted-foreground",
      )}
      onChange={(event) => editor.changeSummary(event.target.value)}
      onBlur={editor.commitSummary}
      onKeyDown={(event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        event.currentTarget.blur();
        if (event.shiftKey && editor.task.parentTaskId === null) {
          editor.setIsAddingSubtask(true);
        }
      }}
    />
  );
}

interface TaskTitleProps {
  editor: TaskEditor;
  className?: string;
}
