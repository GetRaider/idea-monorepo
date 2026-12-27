"use client";

import type { CSSProperties, ReactNode } from "react";
import { toast as sonner } from "sonner";

import { CloseIcon, InfoIcon, StatusDoneIcon } from "@components/icons";

const SHORT_MS = 2600;
const LONG_MS = 5000;

/** Todex toasts: status icon, text, optional action (Undo) and a timer bar. */
export const toast = Object.assign(
  (message: string, options?: ToastOptions) => show("info", message, options),
  {
    success: (message: string, options?: ToastOptions) =>
      show("success", message, options),
    error: (message: string, options?: ToastOptions) =>
      show("error", message, options),
    info: (message: string, options?: ToastOptions) =>
      show("info", message, options),
  },
);

function show(kind: ToastKind, message: string, options: ToastOptions = {}) {
  const action =
    options.action ??
    (options.undo ? { label: "Undo", onClick: options.undo } : undefined);
  const duration =
    options.duration ?? (action || kind === "error" ? LONG_MS : SHORT_MS);
  return sonner.custom(
    (id) => (
      <ToastCard
        kind={kind}
        message={message}
        description={options.description}
        action={action}
        duration={duration}
        onDismiss={() => sonner.dismiss(id)}
      />
    ),
    { duration },
  );
}

function ToastCard({
  kind,
  message,
  description,
  action,
  duration,
  onDismiss,
}: ToastCardProps) {
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className="group relative flex w-[356px] items-start gap-2.5 overflow-hidden rounded-xl border border-[#2a2a2f] bg-[#161618] px-3.5 py-3 text-[13px] text-[#e6e6e9] shadow-[0_12px_32px_-12px_rgba(0,0,0,0.9)]"
    >
      <span className="mt-px shrink-0">{STATUS_ICONS[kind]}</span>
      <div className="min-w-0 flex-1">
        <p className="leading-5">{message}</p>
        {description ? (
          <p className="mt-0.5 text-xs text-[#8d8d93]">{description}</p>
        ) : null}
      </div>
      {action ? (
        <button
          type="button"
          onClick={() => {
            action.onClick();
            onDismiss();
          }}
          className="-my-0.5 shrink-0 rounded-md px-2 py-0.5 text-[12.5px] font-medium text-white hover:bg-white/10"
        >
          {action.label}
        </button>
      ) : null}
      <button
        type="button"
        aria-label="Dismiss"
        onClick={onDismiss}
        className="-my-0.5 grid size-5 shrink-0 place-items-center rounded-md text-[#6f6f76] hover:bg-white/10 hover:text-white"
      >
        <CloseIcon size={11} />
      </button>
      <span
        aria-hidden
        className="absolute bottom-0 left-0 h-0.5 w-full origin-left animate-[toast-timer_var(--toast-duration)_linear_forwards] bg-white/25 group-hover:[animation-play-state:paused] motion-reduce:hidden"
        style={{ "--toast-duration": `${duration}ms` } as CSSProperties}
      />
    </div>
  );
}

const STATUS_ICONS: Record<ToastKind, ReactNode> = {
  success: <StatusDoneIcon size={16} className="text-emerald-400" />,
  error: <InfoIcon size={16} className="text-red-400" />,
  info: <InfoIcon size={16} className="text-[#8d8d93]" />,
};

type ToastKind = "success" | "error" | "info";

interface ToastOptions {
  description?: string;
  action?: { label: string; onClick: () => void };
  undo?: () => void;
  /** In milliseconds. */
  duration?: number;
}

interface ToastCardProps {
  kind: ToastKind;
  message: string;
  description?: string;
  action?: { label: string; onClick: () => void };
  duration: number;
  onDismiss: () => void;
}
