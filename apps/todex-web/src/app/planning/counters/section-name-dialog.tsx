"use client";

import { useState, type FormEvent } from "react";

import {
  Button,
  Dialog,
  DialogActions,
  DialogCancelButton,
  Field,
  TextField,
} from "@components/ui";

/** Names a new section or renames one. */
export function SectionNameDialog({
  initialName,
  placeholder = "Morning routine",
  isPending,
  onSubmit,
  onClose,
}: {
  /** Absent for a new section. */
  initialName?: string;
  placeholder?: string;
  isPending: boolean;
  onSubmit: (name: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(initialName ?? "");
  const isNew = initialName === undefined;
  const trimmed = name.trim();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (trimmed) onSubmit(trimmed);
  }

  return (
    <Dialog title={isNew ? "New section" : "Rename section"} onClose={onClose}>
      <form className="flex flex-col gap-3.5" onSubmit={submit}>
        <Field label="Name" htmlFor="counter-section-name">
          <TextField
            id="counter-section-name"
            autoFocus
            maxLength={100}
            placeholder={placeholder}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <DialogActions>
          <DialogCancelButton />
          <Button
            type="submit"
            size="lg"
            loading={isPending}
            disabled={!trimmed}
          >
            {isNew ? "Create" : "Save"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
