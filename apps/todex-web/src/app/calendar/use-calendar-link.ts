"use client";

import { useEffect, useRef, type RefObject } from "react";
import type FullCalendar from "@fullcalendar/react";
import type { Space } from "@repo/api/todex";

import { toast } from "@lib/toast";

import type { CalendarBlock } from "./calendar-blocks";
import { deviceTimeZone } from "./calendar-datetime";
import {
  eventLinkBlock,
  eventLinkMove,
  eventLinkTime,
  taskPopoverBlock,
} from "./calendar-popover";
import { useCalendar, type CalendarLink } from "./calendar-provider";
import { calendarViewName } from "./calendar-view-state";

/** Opens the event or task in the address: moves the grid to its date, then hands over its block. */
export function useCalendarLink({
  calendarRef,
  blocked,
  onOpen,
  onLeave,
}: CalendarLinkOptions) {
  const {
    state: {
      link,
      events,
      boards,
      range,
      dayCount,
      preferencesReady,
      isLoading,
      showingPrevious,
    },
    actions: { clearLink },
  } = useCalendar();
  const handledRef = useRef<string | null>(null);
  const callbacksRef = useRef({ blocked, onOpen, onLeave });
  callbacksRef.current = { blocked, onOpen, onLeave };

  useEffect(() => {
    if (!link) {
      if (handledRef.current) callbacksRef.current.onLeave();
      handledRef.current = null;
      return;
    }
    const linkKey = linkKeyOf(link);
    if (handledRef.current === linkKey) return;
    if (callbacksRef.current.blocked()) {
      handledRef.current = linkKey;
      clearLink();
      return;
    }
    const fail = () => {
      handledRef.current = linkKey;
      toast.error(`This ${link.kind} could not be found`);
      clearLink();
    };
    if (link.failed) return fail();
    const calendar = calendarRef.current?.getApi();
    if (!calendar || !preferencesReady) return;
    if (calendar.view.type !== calendarViewName(dayCount)) return;
    const visible = {
      from: calendar.view.activeStart,
      to: calendar.view.activeEnd,
    };
    const target = linkTarget(link, boards, visible);
    if (!target) return;
    const move = target.time ? eventLinkMove(target.time, visible) : null;
    if (move) {
      let cancelled = false;
      queueMicrotask(() => {
        if (!cancelled) calendar.gotoDate(move);
      });
      return () => {
        cancelled = true;
      };
    }
    const loaded =
      !isLoading &&
      !showingPrevious &&
      range.from === visible.from.toISOString() &&
      range.to === visible.to.toISOString();
    if (!loaded) return;
    const block =
      target.kind === "task"
        ? target.block
        : eventLinkBlock({
            event: target.event,
            start: target.time.start,
            events,
            boards,
            visible,
            timeZone: deviceTimeZone(),
          });
    if (!block) return fail();
    handledRef.current = linkKey;
    callbacksRef.current.onOpen(block);
  }, [
    link,
    events,
    boards,
    range,
    dayCount,
    preferencesReady,
    isLoading,
    showingPrevious,
    calendarRef,
    clearLink,
  ]);
}

function linkKeyOf(link: CalendarLink) {
  return link.kind === "event"
    ? `event:${link.id}@${link.occurrence}`
    : `task:${link.id}`;
}

/** What the link points at; null while it loads. An unscheduled task has no time. */
function linkTarget(
  link: CalendarLink,
  boards: Space[],
  visible: { from: Date; to: Date },
) {
  const now = new Date();
  if (link.kind === "event") {
    if (!link.event) return null;
    return {
      kind: "event" as const,
      event: link.event,
      time: eventLinkTime(link.event, link.occurrence, now),
    };
  }
  if (!link.task) return null;
  const block = taskPopoverBlock({ task: link.task, boards, visible, now });
  return { kind: "task" as const, block, time: block.slotId ? block : null };
}

interface CalendarLinkOptions {
  calendarRef: RefObject<FullCalendar | null>;
  /** True when an open popover has unsaved changes, which the link must not discard. */
  blocked: () => boolean;
  onOpen: (block: CalendarBlock) => void;
  /** The address moved off the event or task, e.g. with Back. */
  onLeave: () => void;
}
