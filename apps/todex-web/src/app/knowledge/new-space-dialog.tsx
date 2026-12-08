"use client";

import { useState, type FormEvent } from "react";
import {
  DEFAULT_SPACE_COLOR,
  type Space,
  type SpaceColor,
} from "@repo/api/todex";
import {
  Button,
  Dialog,
  DialogActions,
  DialogCancelButton,
  Input,
  Label,
} from "@repo/ui";

import { SpaceColorPicker } from "@components/space-color-picker";

import { useDocs } from "./docs-provider";

export function NewSpaceDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (space: Space) => void;
}) {
  const {
    actions: { createSpace },
  } = useDocs();
  const [name, setName] = useState("");
  const [color, setColor] = useState<SpaceColor>(DEFAULT_SPACE_COLOR);
  const [pending, setPending] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    setPending(true);
    try {
      onCreated(await createSpace(name.trim(), color));
      onClose();
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog title="New Space" onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <div className="space-y-2">
          <Label className="text-muted-foreground">Name</Label>
          <Input
            autoFocus
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label className="text-muted-foreground">Color</Label>
          <SpaceColorPicker value={color} onChange={setColor} />
        </div>
        <DialogActions>
          <DialogCancelButton />
          <Button type="submit" loading={pending} disabled={!name.trim()}>
            Create
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
