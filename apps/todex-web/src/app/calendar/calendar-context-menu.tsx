"use client";

import { useEffect, useRef } from "react";
import {
  ClipboardPaste,
  Copy,
  CopyPlus,
  Link2,
  Scissors,
  Trash2,
} from "lucide-react";
import type { CalendarRsvpStatus } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { popupMotionClassName, usePopupMotion } from "./calendar-panel-ui";

/** Right-click menu for the selected blocks, or for an empty slot (paste only). */
export function CalendarContextMenu({
  menu,
  count,
  canRsvp,
  rsvp,
  canCut,
  canPaste,
  onRsvp,
  onCopy,
  onCut,
  onPaste,
  onDuplicate,
  onCopyLink,
  onDelete,
  onClose,
}: {
  menu: { left: number; top: number };
  /** Blocks the menu acts on; 0 for an empty slot. */
  count: number;
  canRsvp: boolean;
  /** The answer the events share, highlighted; null when they differ. */
  rsvp: CalendarRsvpStatus | null;
  canCut: boolean;
  canPaste: boolean;
  onRsvp: (status: CalendarRsvpStatus) => void;
  onCopy: () => void;
  onCut: () => void;
  onPaste: () => void;
  onDuplicate: () => void;
  onCopyLink: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const menuNode = useRef<{ node: HTMLDivElement | null }>({ node: null });
  const motion = usePopupMotion();
  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        menuNode.current.node?.contains(event.target)
      )
        return;
      onClose();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div
      ref={(node) => {
        menuNode.current.node = node;
        motion?.ref(node);
      }}
      role="menu"
      data-state={motion?.state}
      className={cn(
        "calendar-context-menu absolute z-50 flex w-52 flex-col gap-0.5 rounded-xl border border-border bg-popover p-1 text-sm shadow-2xl",
        motion && popupMotionClassName,
      )}
      style={{ left: menu.left, top: menu.top }}
      onContextMenu={(event) => event.preventDefault()}
    >
      {count > 1 ? (
        <span className="px-2 pb-0.5 pt-1 text-[11px] text-muted-foreground">
          {count} selected
        </span>
      ) : null}
      {canRsvp ? (
        <div className="flex items-center gap-1 px-1 py-1">
          <span className="mr-auto pl-1 text-xs text-muted-foreground">
            Going?
          </span>
          {RSVP.map((option) => (
            <button
              key={option.value}
              type="button"
              role="menuitemradio"
              aria-checked={rsvp === option.value}
              className={cn(
                "h-6 rounded-md px-2 text-xs font-medium",
                rsvp === option.value
                  ? "bg-accent text-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
              onClick={() => onRsvp(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
      {canRsvp && count > 0 ? (
        <div className="mx-1 my-0.5 h-px bg-border" />
      ) : null}
      {count > 0 ? (
        <>
          <MenuItem icon={Copy} label="Copy" shortcut="⌘C" onClick={onCopy} />
          <MenuItem
            icon={Scissors}
            label="Cut"
            shortcut="⌘X"
            disabled={!canCut}
            onClick={onCut}
          />
          <MenuItem
            icon={CopyPlus}
            label="Duplicate"
            shortcut="⌘D"
            onClick={onDuplicate}
          />
          {count === 1 ? (
            <MenuItem
              icon={Link2}
              label="Copy link"
              shortcut="⌘L"
              onClick={onCopyLink}
            />
          ) : null}
        </>
      ) : null}
      <MenuItem
        icon={ClipboardPaste}
        label="Paste here"
        shortcut="⌘V"
        disabled={!canPaste}
        onClick={onPaste}
      />
      {count > 0 && canCut ? (
        <>
          <div className="mx-1 my-0.5 h-px bg-border" />
          <MenuItem
            icon={Trash2}
            label="Delete"
            shortcut="⌘⌫"
            onClick={onDelete}
          />
        </>
      ) : null}
    </div>
  );
}

function MenuItem({
  icon: Icon,
  label,
  shortcut,
  disabled,
  onClick,
}: {
  icon: typeof Copy;
  label: string;
  shortcut: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      className={cn(
        "flex h-8 items-center gap-2 rounded-md px-2 text-left hover:bg-muted",
        disabled && "pointer-events-none opacity-40",
      )}
      onClick={onClick}
    >
      <Icon size={14} className="text-muted-foreground" />
      <span className="flex-1">{label}</span>
      <kbd className="font-sans text-[11px] text-muted-foreground">
        {shortcut}
      </kbd>
    </button>
  );
}

const RSVP: { value: CalendarRsvpStatus; label: string }[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "maybe", label: "Maybe" },
];
