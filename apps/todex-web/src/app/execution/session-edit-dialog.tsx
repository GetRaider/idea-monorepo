"use client";

import { useRef, useState } from "react";
import type { ExecutionSession } from "@repo/api/todex";
import { Input, Label, useDialogClose } from "@repo/ui";

import { Button, Dialog } from "@components/ui";
import {
  EditorTemplateButton,
  type TemplateTarget,
} from "../knowledge/templates/template-menu";
import { TaskDescriptionEditor } from "../planning/task-description-editor";
import { useExecution } from "./execution-provider";

export function SessionEditDialog({
  session,
  onClose,
}: SessionEditDialogProps) {
  return (
    <Dialog
      title="Edit session"
      subtitle={session.tasks.map((task) => task.summary).join(", ")}
      maxWidth={460}
      onClose={onClose}
    >
      <SessionForm session={session} />
    </Dialog>
  );
}

function SessionForm({ session }: { session: ExecutionSession }) {
  const noteRef = useRef<TemplateTarget>(null);
  const {
    actions: { updateSession },
  } = useExecution();
  const requestClose = useDialogClose();
  const saved = {
    startedAt: toLocalInput(session.startedAt),
    endedAt: toLocalInput(session.endedAt ?? session.startedAt),
  };
  const [startedAt, setStartedAt] = useState(saved.startedAt);
  const [endedAt, setEndedAt] = useState(saved.endedAt);
  const [notes, setNotes] = useState(session.notes);
  // The inputs drop seconds, so times are sent only when they were changed.
  const timeChanged =
    startedAt !== saved.startedAt || endedAt !== saved.endedAt;
  const timeIsValid = Date.parse(endedAt) > Date.parse(startedAt);
  const notesChanged = notes !== session.notes;

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        updateSession(session.id, {
          ...(notesChanged ? { notes } : {}),
          ...(timeChanged
            ? {
                startedAt: new Date(startedAt).toISOString(),
                endedAt: new Date(endedAt).toISOString(),
              }
            : {}),
        });
        requestClose();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <TimeField
          id="session-started"
          label="Started"
          value={startedAt}
          onChange={setStartedAt}
        />
        <TimeField
          id="session-ended"
          label="Ended"
          value={endedAt}
          onChange={setEndedAt}
        />
      </div>
      {timeChanged && !timeIsValid ? (
        <p role="alert" className="text-xs text-[#f0a0a0]">
          The end must be after the start.
        </p>
      ) : null}
      <div role="group" aria-label="Note">
        <div className="mb-1.5 flex items-center justify-between">
          <p className="text-xs text-muted-foreground">Note</p>
          <EditorTemplateButton editorRef={noteRef} />
        </div>
        <TaskDescriptionEditor
          ref={noteRef}
          content={session.notes}
          placeholder="How did it go?"
          onChange={setNotes}
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={requestClose}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={
            (!timeChanged && !notesChanged) || (timeChanged && !timeIsValid)
          }
        >
          Save
        </Button>
      </div>
    </form>
  );
}

function TimeField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-xs font-normal text-muted-foreground">
        {label}
      </Label>
      <Input
        id={id}
        type="datetime-local"
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function toLocalInput(iso: string) {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

interface SessionEditDialogProps {
  session: ExecutionSession;
  onClose: () => void;
}
