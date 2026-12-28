"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import {
  Button,
  Dialog,
  DialogActions,
  DialogCancelButton,
  Field,
  TextField,
  TitleField,
} from "@components/ui";

import { templateHref } from "./template-actions";
import { useCreateTemplate } from "./use-templates";

/** Names a template, then opens it so its content can be written. */
export function NewTemplateDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const create = useCreateTemplate();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const trimmedName = name.trim();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!trimmedName) return;
    create.mutate(
      { name: trimmedName, description: description.trim() },
      { onSuccess: (template) => router.push(templateHref(template.id)) },
    );
  }

  return (
    <Dialog title="New template" maxWidth={460} onClose={onClose}>
      <form className="flex flex-col gap-3.5" onSubmit={submit}>
        <TitleField
          aria-label="Name"
          placeholder="Template name"
          maxLength={200}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Field label="Description" htmlFor="template-description">
          <TextField
            id="template-description"
            placeholder="What is this template for?"
            maxLength={500}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </Field>
        <DialogActions>
          <DialogCancelButton />
          <Button
            type="submit"
            size="lg"
            loading={create.isPending}
            disabled={!trimmedName}
          >
            Create and edit
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
