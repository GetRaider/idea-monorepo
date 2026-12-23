"use client";

import { Button, ConfirmDialog, Dialog } from "@components/ui";

/** Confirms a delete; a repeating task also offers ending its whole series. */
export function DeleteTaskDialog({
  description,
  repeats,
  onDelete,
  onClose,
}: {
  description: string;
  repeats: boolean;
  onDelete: (scope: DeleteTaskScope) => void | Promise<void>;
  onClose: () => void;
}) {
  if (!repeats) {
    return (
      <ConfirmDialog
        title="Delete task"
        description={description}
        confirmLabel="Delete"
        onClose={onClose}
        onConfirm={() => onDelete("occurrence")}
      />
    );
  }
  const choose = (scope: DeleteTaskScope) => {
    onClose();
    void onDelete(scope);
  };
  return (
    <Dialog
      title="Delete repeating task"
      onClose={onClose}
      showCloseButton
      maxWidth={360}
    >
      <p className="px-1 pb-3 text-sm text-muted-foreground">{description}</p>
      <div className="flex flex-col gap-2 p-1">
        <Button type="button" autoFocus onClick={() => choose("occurrence")}>
          This task only
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => choose("series")}
        >
          All open tasks · stop repeating
        </Button>
        <p className="text-xs text-muted-foreground">
          Done tasks stay as history.
        </p>
      </div>
    </Dialog>
  );
}

export type DeleteTaskScope = "occurrence" | "series";
