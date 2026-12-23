"use client";

import {
  useState,
  type ComponentProps,
  type FormEvent,
  type ReactNode,
} from "react";
import { cn, Dialog as BaseDialog, useDialogClose } from "@repo/ui";

import { Button } from "./button";
import { Field, TextField } from "./field";

/** Two layers like the popups: a dark frame with the title and actions, a card between them. */
export function Dialog(
  props: Omit<ComponentProps<typeof BaseDialog>, "classNames">,
) {
  return <BaseDialog classNames={DIALOG_CLASS_NAMES} {...props} />;
}

/** The last thing in a dialog. It covers the bottom of the card, so the actions sit on the frame. */
export function DialogActions({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "relative -mx-[17px] -mb-[17px] flex items-center justify-end gap-2 bg-[#0b0b0d] pb-0.5 pr-0.5 pt-[26px] before:absolute before:inset-x-0 before:top-0 before:h-4 before:rounded-b-xl before:border before:border-t-0 before:border-[#222226] before:bg-[#141416]",
        className,
      )}
      {...props}
    />
  );
}

export function DialogCancelButton({
  children = "Cancel",
  ...props
}: ComponentProps<typeof Button>) {
  const close = useDialogClose();
  return (
    <Button variant="secondary" size="lg" onClick={close} {...props}>
      {children}
    </Button>
  );
}

export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Dialog title={title} maxWidth={440} onClose={onClose}>
      <ConfirmDialogBody
        description={description}
        confirmLabel={confirmLabel}
        onConfirm={onConfirm}
      />
    </Dialog>
  );
}

/** For what can't be undone: the button works after the exact phrase is typed. */
export function TypeToConfirmDialog({
  title,
  onClose,
  ...body
}: TypeToConfirmDialogProps) {
  return (
    <Dialog title={title} maxWidth={460} onClose={onClose}>
      <TypeToConfirmBody {...body} />
    </Dialog>
  );
}

function TypeToConfirmBody({
  description,
  phrase,
  confirmLabel,
  isReady = true,
  onConfirm,
}: Omit<TypeToConfirmDialogProps, "title" | "onClose">) {
  const close = useDialogClose();
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function confirm(event: FormEvent) {
    event.preventDefault();
    if (typed !== phrase || !isReady) return;
    setIsPending(true);
    setError(null);
    try {
      await onConfirm();
      close();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete");
      setIsPending(false);
    }
  }

  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={(event) => void confirm(event)}
    >
      <p className="text-[13px] leading-relaxed text-[#cfcfd3]">
        {description}
      </p>
      <label>
        <Field
          label={
            <>
              Type <b className="text-foreground">{phrase}</b> to confirm
            </>
          }
        >
          <TextField
            autoFocus
            autoComplete="off"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
        </Field>
      </label>
      {error ? (
        <p role="alert" className="text-xs text-[#f0a0a0]">
          {error}
        </p>
      ) : null}
      <DialogActions>
        <DialogCancelButton />
        <Button
          type="submit"
          variant="danger"
          size="lg"
          loading={isPending}
          disabled={typed !== phrase || !isReady}
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </form>
  );
}

function ConfirmDialogBody({
  description,
  confirmLabel,
  onConfirm,
}: Pick<ConfirmDialogProps, "description" | "confirmLabel" | "onConfirm">) {
  const close = useDialogClose();
  const [isPending, setIsPending] = useState(false);

  async function confirm() {
    setIsPending(true);
    try {
      await onConfirm();
    } finally {
      close();
    }
  }

  return (
    <>
      <p className="pb-2 text-[13px] leading-relaxed text-[#cfcfd3]">
        {description}
      </p>
      <DialogActions>
        <DialogCancelButton />
        <Button
          variant="danger"
          size="lg"
          loading={isPending}
          onClick={() => void confirm()}
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </>
  );
}

const DIALOG_CLASS_NAMES = {
  container:
    "rounded-2xl border-[#232327] bg-[#0b0b0d] bg-[linear-gradient(180deg,rgba(255,255,255,0.027),transparent_140px)] p-0 px-1.5 pb-1.5 text-[#dedee2] shadow-[0_18px_50px_rgba(0,0,0,0.73),0_0_0_1px_rgba(0,0,0,0.25),inset_0_1px_0_rgba(255,255,255,0.043)] outline-none backdrop-blur-none",
  header: "mb-0 items-center gap-2 py-3 pl-3 pr-1.5",
  title: "text-[15px] font-bold text-[#dedee2]",
  close: "size-[30px] rounded-lg text-[#8d8d93] hover:bg-white/[0.05]",
  body: "rounded-xl border border-[#222226] bg-[#141416] p-4",
};

interface ConfirmDialogProps {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}

interface TypeToConfirmDialogProps extends ConfirmDialogProps {
  phrase: string;
  /** False while what is deleted still loads. */
  isReady?: boolean;
}
