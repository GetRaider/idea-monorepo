"use client";

import {
  useEffect,
  type ComponentProps,
  type MutableRefObject,
  type ReactNode,
} from "react";
import { cn } from "@repo/ui";
import { usePresence } from "@repo/ui/lib/use-presence";

/** The frame that Search and Create share: a blurred page, a panel near the top, keys below. */
export function Palette({
  label,
  size = "md",
  closeRef,
  footer,
  onClose,
  onKeyDown,
  children,
  ...props
}: PaletteProps) {
  const { ref, state, requestClose } = usePresence({
    onExited: onClose,
    exitMs: EXIT_MS,
  });

  useEffect(() => {
    const handle = closeRef.current;
    handle.requestClose = requestClose;
    return () => {
      handle.requestClose = null;
    };
  }, [closeRef, requestClose]);

  return (
    <div
      data-state={state}
      className={cn(
        "fixed inset-0 z-[4000] flex items-start justify-center bg-black/50 px-3 pb-3 pt-[16vh] backdrop-blur-[2px]",
        MOTION,
      )}
      onMouseDown={requestClose}
    >
      <form
        ref={ref}
        data-state={state}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={cn(
          "flex max-h-full w-full flex-col rounded-2xl border border-[#26262b] bg-[#0b0b0d] bg-[linear-gradient(180deg,rgba(255,255,255,0.027),transparent_140px)] px-1.5 pb-1.5 text-[13px] text-[#dedee2] shadow-[0_30px_80px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.043)] data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
          SIZE_CLASS[size],
          MOTION,
        )}
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === "Escape") requestClose();
          onKeyDown?.(event);
        }}
        {...props}
      >
        {children}
        <div className="flex shrink-0 items-center gap-3.5 px-2 pb-[3px] pt-[9px] text-[11.5px] text-[#5b5b62]">
          {footer}
        </div>
      </form>
    </div>
  );
}

export function PaletteHint({ keys, children }: PaletteHintProps) {
  return (
    <span className="flex items-center gap-[5px]">
      {keys.map((key) => (
        <PaletteKey key={key}>{key}</PaletteKey>
      ))}
      {children}
    </span>
  );
}

export function PaletteKey({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded-[5px] border border-[#2e2e33] bg-white/[0.024] px-[5px] font-sans text-[11px] leading-[17px] text-[#8d8d93]">
      {children}
    </kbd>
  );
}

const EXIT_MS = 200;

const MOTION =
  "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 duration-base ease-out-soft data-[state=closed]:ease-in-soft fill-mode-both motion-reduce:animate-none";

const SIZE_CLASS = { md: "max-w-[640px]", lg: "max-w-[780px]" };

/** Set while the palette is open, so its shortcut and its actions can close it with the animation. */
export interface PaletteCloseHandle {
  requestClose: (() => void) | null;
}

interface PaletteProps extends ComponentProps<"form"> {
  label: string;
  size?: keyof typeof SIZE_CLASS;
  closeRef: MutableRefObject<PaletteCloseHandle>;
  footer: ReactNode;
  onClose: () => void;
}

interface PaletteHintProps {
  keys: string[];
  children: ReactNode;
}
