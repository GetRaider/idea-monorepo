"use client";

import { TaskStatus } from "@repo/api/todex";
import { Checkbox, cn } from "@repo/ui";

import { GrowingTextarea } from "./growing-textarea";
import { isClosedStatus, statusAfterDoneToggle } from "./task-helpers";
import { useTasks } from "./tasks-provider";
import type { TaskEditor } from "./use-task-editor";

/** The done checkbox and the title, which wraps instead of being cut. */
export function TaskTitle({ editor, className }: TaskTitleProps) {
  const {
    actions: { updateTaskStatus },
  } = useTasks();
  const { task } = editor;

  return (
    <div className={cn("flex min-w-0 items-start gap-3", className)}>
      <span className="flex h-[1lh] shrink-0 items-center">
        <Checkbox
          checked={task.status === TaskStatus.DONE}
          aria-label="Mark task done"
          onCheckedChange={() =>
            updateTaskStatus(task.id, statusAfterDoneToggle(task.status))
          }
        />
      </span>
      <GrowingTextarea
        aria-label="Title"
        value={editor.summary}
        className={cn(
          "flex-1",
          isClosedStatus(task.status) && "text-muted-foreground",
        )}
        onChange={(event) => editor.changeSummary(event.target.value)}
        onBlur={editor.commitSummary}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          event.currentTarget.blur();
        }}
      />
    </div>
  );
}

interface TaskTitleProps {
  editor: TaskEditor;
  className?: string;
}
