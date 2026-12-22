"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Blocks,
  CalendarPlus,
  ClipboardPaste,
  Copy,
  CopyPlus,
  ExternalLink,
  FileText,
  Link2,
  ListPlus,
  PanelRight,
  Play,
  Scissors,
  SquareCheck,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import type { CalendarRsvpStatus } from "@repo/api/todex";
import { cn } from "@repo/ui";

import { useShell } from "@/components/shell";
import { tasksUrlHelper } from "@/helpers/tasks-url.helper";
import { formatTimeOfDay } from "@lib/time-format";
import { toast } from "@lib/toast";
import { useTimeFormat } from "@lib/use-time-format";

import { useExecutionCommands } from "../execution/execution-commands";
import type { CalendarBlock } from "./calendar-blocks";
import { fitCard, fitCardLeft } from "./calendar-card-fit";
import {
  reusableBlock,
  sessionTaskIds,
  sharedRsvp,
} from "./calendar-context-menu-helpers";
import { deviceTimeZone } from "./calendar-datetime";
import type { DraftKind } from "./calendar-draft";
import { popupMotionClassName, usePopupMotion } from "./calendar-panel-ui";
import { useCalendar } from "./calendar-provider";

/** Right-click menu for the selected blocks, or for an empty slot. */
export function CalendarContextMenu({
  menu,
  blocks,
  canPaste,
  onOpen,
  onNew,
  onRsvp,
  onCopy,
  onCut,
  onPaste,
  onDuplicate,
  onCopyLink,
  onDelete,
  onClose,
}: CalendarContextMenuProps) {
  const timeFormat = useTimeFormat();
  const {
    actions: { showSchedule },
  } = useCalendar();
  const menuNode = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState<MenuPosition>({
    left: menu.left,
    top: menu.top,
  });
  const motion = usePopupMotion();
  const single = blocks.length === 1 ? (blocks[0] ?? null) : null;
  const canCut = blocks.some((block) => !block.readOnly);
  const canRsvp = blocks.some((block) => block.kind === "event");
  const rsvp = sharedRsvp(blocks);
  const heading = menu.anchor
    ? `${slotDay(menu.anchor)} · ${formatTimeOfDay(menu.anchor, timeFormat)}`
    : (single?.title ?? `${blocks.length} selected`);

  useLayoutEffect(() => {
    const node = menuNode.current;
    const frame = node?.offsetParent;
    if (!node || !(frame instanceof HTMLElement)) return;
    const borders = node.offsetHeight - node.clientHeight;
    setPosition({
      left: fitCardLeft(menu.left, node.offsetWidth, frame.clientWidth),
      ...fitCard(
        { top: menu.top, maxHeight: frame.clientHeight },
        node.scrollHeight + borders,
        frame.clientHeight,
      ),
    });
  }, [menu]);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        menuNode.current?.contains(event.target)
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

  /** Every entry closes the menu, then acts. */
  function choose(action: () => void) {
    return () => {
      onClose();
      action();
    };
  }

  return (
    <div
      ref={(node) => {
        menuNode.current = node;
        motion?.ref(node);
      }}
      role="menu"
      aria-label={heading}
      data-state={motion?.state}
      className={cn(
        "calendar-context-menu absolute z-50 flex w-60 flex-col gap-0.5 overflow-y-auto rounded-xl border border-border bg-popover p-1 text-sm shadow-2xl",
        motion && popupMotionClassName,
      )}
      style={position}
      onContextMenu={(event) => event.preventDefault()}
    >
      <span className="shrink-0 truncate px-2 pb-0.5 pt-1 text-[11px] text-muted-foreground">
        {heading}
      </span>
      {menu.anchor ? (
        <>
          <MenuItem
            icon={SquareCheck}
            label="New task here"
            onClick={choose(() => onNew("task"))}
          />
          <MenuItem
            icon={CalendarPlus}
            label="New event here"
            onClick={choose(() => onNew("event"))}
          />
          <MenuItem
            icon={PanelRight}
            label="Place from To schedule"
            onClick={choose(() => showSchedule("tasks"))}
          />
          <MenuSeparator />
        </>
      ) : null}
      {single ? (
        <SingleBlockItems block={single} choose={choose} onOpen={onOpen} />
      ) : null}
      {canRsvp ? (
        <div className="flex shrink-0 items-center gap-1 px-1 py-1">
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
              onClick={choose(() => onRsvp(option.value))}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
      {single || canRsvp ? <MenuSeparator /> : null}
      {blocks.length > 0 ? (
        <>
          <MenuItem
            icon={Copy}
            label="Copy"
            shortcut="⌘C"
            onClick={choose(onCopy)}
          />
          <MenuItem
            icon={Scissors}
            label="Cut"
            shortcut="⌘X"
            disabled={!canCut}
            onClick={choose(onCut)}
          />
          <MenuItem
            icon={CopyPlus}
            label="Duplicate"
            shortcut="⌘D"
            onClick={choose(onDuplicate)}
          />
          {single ? (
            <MenuItem
              icon={Link2}
              label="Copy link"
              shortcut="⌘L"
              onClick={choose(onCopyLink)}
            />
          ) : null}
        </>
      ) : null}
      <MenuItem
        icon={ClipboardPaste}
        label="Paste here"
        shortcut="⌘V"
        disabled={!canPaste}
        onClick={choose(onPaste)}
      />
      {single?.kind === "event" ? (
        <SaveAsBlockItem block={single} choose={choose} />
      ) : null}
      {canCut ? (
        <>
          <MenuSeparator />
          <MenuItem
            icon={Trash2}
            label="Delete"
            shortcut="⌘⌫"
            onClick={choose(onDelete)}
          />
        </>
      ) : null}
    </div>
  );
}

function SingleBlockItems({ block, choose, onOpen }: SingleBlockItemsProps) {
  const {
    state: { events, tasks, boards },
  } = useCalendar();
  const {
    actions: { openInNewTab },
  } = useShell();
  const { execute } = useExecutionCommands();
  const task =
    block.kind === "task"
      ? tasks.find((item) => item.id === block.taskId)
      : undefined;
  const openTaskIds = sessionTaskIds(block, events, tasks, deviceTimeZone());

  return (
    <>
      <MenuItem
        icon={FileText}
        label="Open"
        onClick={choose(() => onOpen(block))}
      />
      {task ? (
        <MenuItem
          icon={ExternalLink}
          label="Open in a new tab"
          onClick={choose(() =>
            openInNewTab(
              {
                href: tasksUrlHelper.routing.buildBoardUrl(
                  task.spaceId,
                  task.taskKey,
                ),
                label: task.summary,
                spaceColor:
                  boards.find((board) => board.id === task.spaceId)?.color ??
                  null,
              },
              { activate: false },
            ),
          )}
        />
      ) : null}
      {openTaskIds.length > 0 ? (
        <MenuItem
          icon={Play}
          label="Start session"
          onClick={choose(() => void execute(openTaskIds))}
        />
      ) : null}
      {block.kind === "event" && block.spaceId && !block.readOnly ? (
        <MenuItem
          icon={ListPlus}
          label="Add tasks to block"
          onClick={choose(() => onOpen(block, { addTasks: true }))}
        />
      ) : null}
    </>
  );
}

function SaveAsBlockItem({ block, choose }: SaveAsBlockItemProps) {
  const {
    state: { events },
    actions: { createTemplate, showSchedule },
  } = useCalendar();

  function save() {
    void createTemplate(reusableBlock(block, events))
      .then(() => {
        showSchedule("blocks");
        toast(`“${block.title}” saved to To schedule → Blocks`);
      })
      .catch(() => undefined);
  }

  return (
    <MenuItem
      icon={Blocks}
      label="Save as reusable block"
      onClick={choose(save)}
    />
  );
}

function MenuSeparator() {
  return (
    <div role="separator" className="mx-1 my-0.5 h-px shrink-0 bg-border" />
  );
}

function MenuItem({
  icon: Icon,
  label,
  shortcut,
  disabled,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  shortcut?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      className={cn(
        "flex h-8 shrink-0 items-center gap-2 rounded-md px-2 text-left hover:bg-muted",
        disabled && "pointer-events-none opacity-40",
      )}
      onClick={onClick}
    >
      <Icon size={14} className="text-muted-foreground" />
      <span className="flex-1">{label}</span>
      {shortcut ? (
        <kbd className="font-sans text-[11px] text-muted-foreground">
          {shortcut}
        </kbd>
      ) : null}
    </button>
  );
}

const RSVP: { value: CalendarRsvpStatus; label: string }[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "maybe", label: "Maybe" },
];

function slotDay(date: Date) {
  return date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric" });
}

type Choose = (action: () => void) => () => void;

type OpenBlock = (
  block: CalendarBlock,
  options?: { addTasks?: boolean },
) => void;

interface MenuPosition {
  left: number;
  top: number;
  maxHeight?: number;
}

interface CalendarContextMenuProps {
  menu: {
    /** Where the pointer was, inside the grid's frame. */
    left: number;
    top: number;
    /** The empty slot that was right-clicked; null over a block. */
    anchor: Date | null;
  };
  /** What the menu acts on; none for an empty slot. */
  blocks: CalendarBlock[];
  canPaste: boolean;
  onOpen: OpenBlock;
  onNew: (kind: DraftKind) => void;
  onRsvp: (status: CalendarRsvpStatus) => void;
  onCopy: () => void;
  onCut: () => void;
  onPaste: () => void;
  onDuplicate: () => void;
  onCopyLink: () => void;
  onDelete: () => void;
  onClose: () => void;
}

interface SingleBlockItemsProps {
  block: CalendarBlock;
  choose: Choose;
  onOpen: OpenBlock;
}

interface SaveAsBlockItemProps {
  block: CalendarBlock;
  choose: Choose;
}
