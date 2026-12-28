"use client";

import { useState, type ComponentProps } from "react";

import { SettingsInput } from "./settings.ui";

/** Saves on Enter and when focus leaves; an empty text goes back to the saved one. */
export function SavedTextInput({
  value,
  onSave,
  ...props
}: SavedTextInputProps) {
  const [draft, setDraft] = useState<string | null>(null);

  function save() {
    const text = draft?.trim();
    setDraft(null);
    if (text && text !== value) onSave(text);
  }

  return (
    <SettingsInput
      value={draft ?? value}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={save}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
      {...props}
    />
  );
}

interface SavedTextInputProps extends Omit<
  ComponentProps<"input">,
  "value" | "onChange" | "onBlur" | "onKeyDown"
> {
  value: string;
  onSave: (value: string) => void;
}
