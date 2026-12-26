"use client";

import type { UpdateTaskBody } from "@repo/api/todex";

import { Button, Dialog } from "@components/ui";

const OPTIONS: { choice: ClearScheduleChoice; label: string }[] = [
  { choice: "occurrence", label: "This task only" },
  { choice: "following", label: "This and following tasks" },
  { choice: "stop", label: "Stop repeating" },
];

/** Asks which occurrences of a repeating task lose their schedule. */
export function ClearScheduleDialog({
  onChoose,
}: {
  onChoose: (choice: ClearScheduleChoice | null) => void;
}) {
  return (
    <Dialog
      title="Clear schedule of repeating task"
      onClose={() => onChoose(null)}
      showCloseButton
      maxWidth={360}
    >
      <div className="flex flex-col gap-2 p-1">
        {OPTIONS.map(({ choice, label }, index) => (
          <Button
            key={choice}
            type="button"
            variant={index === 0 ? "primary" : "secondary"}
            autoFocus={index === 0}
            onClick={() => onChoose(choice)}
          >
            {label}
          </Button>
        ))}
        <p className="text-xs text-muted-foreground">
          With “This and following” the task still repeats, without a day.
        </p>
      </div>
    </Dialog>
  );
}

/** The part of a task update that a choice stands for. */
export function clearSchedulePatch(
  choice: ClearScheduleChoice,
): Pick<UpdateTaskBody, "scheduleScope" | "recurrence"> {
  return choice === "stop"
    ? { scheduleScope: "occurrence", recurrence: null }
    : { scheduleScope: choice };
}

export type ClearScheduleChoice = "occurrence" | "following" | "stop";
