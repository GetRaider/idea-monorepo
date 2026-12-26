"use client";

import {
  createContext,
  useContext,
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
} from "react";
import { createPortal } from "react-dom";

import { cn } from "../../lib/cn";
import { usePresence } from "../../lib/use-presence";
import type { UiProps } from "../../lib/ui-props";
import { Button } from "../Button/Button.component";
import { SpinnerRing } from "../Spinner";

function CloseIcon({
  size = 16,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      className={className}
    >
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function DialogCloseButton({
  className,
  type = "button",
  ref,
  ...props
}: UiProps<"button">) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        "flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-[28px] leading-none text-zinc-400 transition-all duration-200 hover:bg-zinc-800 hover:text-[color:var(--text-primary,#e5e5e5)] disabled:cursor-not-allowed disabled:opacity-50 hover:disabled:bg-transparent hover:disabled:text-zinc-400",
        className,
      )}
      {...props}
    />
  );
}

export function DialogOverlay({ className, ref, ...props }: UiProps<"div">) {
  return (
    <div
      ref={ref}
      className={cn(
        "fixed inset-0 z-[4000] flex items-center justify-center bg-black/40 p-5 backdrop-blur-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:ease-out-soft data-[state=closed]:ease-in-soft duration-base fill-mode-both sm:p-5 max-[600px]:p-2.5",
        className,
      )}
      {...props}
    />
  );
}

type DialogContainerProps = UiProps<"div"> & {
  maxWidth?: number;
  minHeight?: number;
};

export function DialogContainer({
  className,
  style,
  ref,
  maxWidth = 500,
  minHeight,
  ...props
}: DialogContainerProps) {
  return (
    <div
      ref={ref}
      style={{
        ...style,
        maxWidth,
        ...(minHeight !== undefined ? { minHeight } : {}),
      }}
      className={cn(
        "flex max-h-[90vh] w-full flex-col overflow-y-auto rounded-xl border border-white/10 bg-zinc-950/95 p-6 shadow-2xl backdrop-blur-xl data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95 data-[state=open]:slide-in-from-bottom-2 data-[state=closed]:slide-out-to-bottom-2 data-[state=open]:ease-out-soft data-[state=closed]:ease-in-soft duration-base fill-mode-both max-[600px]:max-h-[95vh] max-[600px]:rounded-lg",
        className,
      )}
      {...props}
    />
  );
}

export function DialogHeader({ className, ref, ...props }: UiProps<"div">) {
  return (
    <div
      ref={ref}
      className={cn("mb-6 flex items-start justify-between gap-4", className)}
      {...props}
    />
  );
}

export function DialogTitle({ className, ref, ...props }: UiProps<"h2">) {
  return (
    <h2
      ref={ref}
      className={cn(
        "m-0 text-xl font-semibold text-[color:var(--text-primary,#e5e5e5)]",
        className,
      )}
      {...props}
    />
  );
}

export function DialogSubtitle({ className, ref, ...props }: UiProps<"p">) {
  return (
    <p
      ref={ref}
      className={cn("m-0 mt-1 text-sm leading-normal text-zinc-400", className)}
      {...props}
    />
  );
}

export function DialogBody({ className, ref, ...props }: UiProps<"div">) {
  return (
    <div
      ref={ref}
      className={cn("flex flex-1 flex-col", className)}
      {...props}
    />
  );
}

export function DialogActions({ className, ref, ...props }: UiProps<"div">) {
  return (
    <div
      ref={ref}
      className={cn("mt-6 flex justify-end gap-3", className)}
      {...props}
    />
  );
}

export function ConfirmBody({ className, ref, ...props }: UiProps<"p">) {
  return (
    <p
      ref={ref}
      className={cn(
        "mx-0 mt-0 mb-6 text-sm leading-normal text-slate-300",
        className,
      )}
      {...props}
    />
  );
}

export function ConfirmActions({ className, ref, ...props }: UiProps<"div">) {
  return (
    <div
      ref={ref}
      className={cn("flex justify-end gap-3", className)}
      {...props}
    />
  );
}

export function ConfirmCancelBtn({
  className,
  type = "button",
  ref,
  ...props
}: UiProps<"button">) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        "cursor-pointer rounded-lg border border-zinc-600 bg-transparent px-5 py-2.5 text-sm font-medium text-zinc-400 transition-all duration-200 hover:bg-zinc-800 hover:text-[color:var(--text-primary,#e5e5e5)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-400 disabled:cursor-not-allowed disabled:opacity-60 hover:disabled:bg-transparent hover:disabled:text-zinc-400",
        className,
      )}
      {...props}
    />
  );
}

export function ConfirmDangerBtn({
  className,
  type = "button",
  pending = false,
  disabled,
  children,
  ref,
  ...props
}: ConfirmDangerBtnProps) {
  return (
    <button
      ref={ref}
      type={type}
      aria-busy={pending || undefined}
      disabled={disabled || pending}
      className={cn(
        "cursor-pointer rounded-lg border-0 bg-red-900 px-5 py-2.5 text-sm font-medium text-[color:var(--text-primary,#e5e5e5)] transition-colors duration-200 hover:bg-red-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-900/50 disabled:cursor-not-allowed disabled:opacity-60 hover:disabled:bg-red-900",
        className,
      )}
      {...props}
    >
      {pending ? (
        <span className="inline-grid [&>*]:col-start-1 [&>*]:row-start-1">
          <span className="invisible">{children}</span>
          <SpinnerRing className="size-4 self-center justify-self-center border-2" />
        </span>
      ) : (
        children
      )}
    </button>
  );
}

const DialogCloseContext = createContext<(() => void) | null>(null);

export function useDialogClose() {
  const requestClose = useContext(DialogCloseContext);
  if (!requestClose) {
    throw new Error("useDialogClose must be used within Dialog");
  }
  return requestClose;
}

export function DialogCancelButton({
  children = "Cancel",
  type = "button",
  variant = "ghost",
  onClick,
  ...props
}: DialogCancelButtonProps) {
  const requestClose = useDialogClose();
  return (
    <Button
      type={type}
      variant={variant}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) requestClose();
      }}
      {...props}
    >
      {children}
    </Button>
  );
}

export function Dialog({
  title,
  subtitle,
  onClose,
  children,
  showCloseButton = true,
  maxWidth = 500,
  minHeight,
  classNames = {},
}: DialogProps) {
  const titleId = useId();
  const subtitleId = useId();
  const dialogRef = useRef<{ node: HTMLDivElement | null }>({ node: null });
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const presence = usePresence({
    onExited: () => onCloseRef.current(),
    exitMs: DIALOG_EXIT_MS,
  });
  const { requestClose, ref: presenceRef, state } = presence;
  const requestCloseRef = useRef(requestClose);
  requestCloseRef.current = requestClose;

  const focusSelectors = useMemo(
    () =>
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    [],
  );

  const handleOverlayClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) requestClose();
  };

  useEffect(() => {
    const dialogEl = dialogRef.current.node;
    if (!dialogEl) return;

    const prevFocused = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusFirst = () => {
      // An autoFocus field already has the focus.
      if (dialogEl.contains(document.activeElement)) return;
      const focusables = Array.from(
        dialogEl.querySelectorAll<HTMLElement>(focusSelectors),
      ).filter(
        (el) =>
          !el.hasAttribute("disabled") &&
          el.getAttribute("aria-hidden") !== "true",
      );

      (focusables[0] ?? dialogEl).focus?.();
    };

    focusFirst();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        requestCloseRef.current();
        return;
      }

      if (e.key !== "Tab") return;

      const root = dialogRef.current.node;
      if (!root) return;

      const focusables = Array.from(
        root.querySelectorAll<HTMLElement>(focusSelectors),
      ).filter(
        (el) =>
          !el.hasAttribute("disabled") &&
          el.getAttribute("aria-hidden") !== "true",
      );

      if (focusables.length === 0) {
        e.preventDefault();
        root.focus?.();
        return;
      }

      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      const active = document.activeElement as HTMLElement | null;

      if (e.shiftKey) {
        if (!active || active === first) {
          e.preventDefault();
          last.focus();
        }
      } else if (!active || active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown, true);

    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      document.body.style.overflow = prevOverflow;
      prevFocused?.focus?.();
    };
  }, [focusSelectors]);

  const setDialogNode = useCallback(
    (node: HTMLDivElement | null) => {
      dialogRef.current.node = node;
      presenceRef(node);
    },
    [presenceRef],
  );

  const dialogTree = (
    <DialogCloseContext.Provider value={requestClose}>
      <DialogOverlay data-state={state} onClick={handleOverlayClick}>
        <DialogContainer
          ref={setDialogNode}
          data-state={state}
          className={classNames.container}
          onClick={(event) => event.stopPropagation()}
          maxWidth={maxWidth}
          minHeight={minHeight}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={subtitle ? subtitleId : undefined}
          tabIndex={-1}
        >
          <DialogHeader className={classNames.header}>
            <div className="min-w-0 flex-1">
              <DialogTitle id={titleId} className={classNames.title}>
                {title}
              </DialogTitle>
              {subtitle && (
                <DialogSubtitle id={subtitleId}>{subtitle}</DialogSubtitle>
              )}
            </div>
            {showCloseButton && (
              <DialogCloseButton
                className={classNames.close}
                onClick={requestClose}
                aria-label="Close"
              >
                <CloseIcon />
              </DialogCloseButton>
            )}
          </DialogHeader>
          <DialogBody className={classNames.body}>{children}</DialogBody>
        </DialogContainer>
      </DialogOverlay>
    </DialogCloseContext.Provider>
  );

  if (typeof document === "undefined") return null;

  return createPortal(dialogTree, document.body);
}

const DIALOG_EXIT_MS = 200;

interface DialogProps {
  title: string;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  showCloseButton?: boolean;
  maxWidth?: number;
  minHeight?: number;
  classNames?: Partial<
    Record<"container" | "header" | "title" | "close" | "body", string>
  >;
}

type DialogCancelButtonProps = ComponentProps<typeof Button>;

interface ConfirmDangerBtnProps extends UiProps<"button"> {
  pending?: boolean;
}
