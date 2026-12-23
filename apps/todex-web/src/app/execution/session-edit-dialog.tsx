"use client";

import { useRef, useState } from "react";
import type { ExecutionSession } from "@repo/api/todex";
import { useDialogClose } from "@repo/ui";

import { Button, Dialog } from "@components/ui";
import { DateTimeField } from "../calendar/calendar-when";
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
    startedAt: session.startedAt,
    endedAt: session.endedAt ?? session.startedAt,
  };
  const [startedAt, setStartedAt] = useState(saved.startedAt);
  const [endedAt, setEndedAt] = useState(saved.endedAt);
  const [notes, setNotes] = useState(session.notes);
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
                startedAt,
                endedAt,
              }
            : {}),
        });
        requestClose();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <SessionTime label="Started" iso={startedAt} onChange={setStartedAt} />
        <SessionTime label="Ended" iso={endedAt} onChange={setEndedAt} />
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

function SessionTime({ label, iso, onChange }: SessionTimeProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <span aria-hidden className="text-xs text-muted-foreground">
        {label}
      </span>
      <div className="rounded-lg border border-[#26262b] bg-[#0b0b0d] px-2.5">
        <DateTimeField label={label} iso={iso} onChange={onChange} />
      </div>
    </div>
  );
}

interface SessionEditDialogProps {
  session: ExecutionSession;
  onClose: () => void;
}

interface SessionTimeProps {
  label: string;
  iso: string;
  onChange: (iso: string) => void;
}
