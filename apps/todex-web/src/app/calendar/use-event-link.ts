"use client";

import { useEffect, useRef, type RefObject } from "react";
import type FullCalendar from "@fullcalendar/react";

import { toast } from "@lib/toast";

import type { CalendarBlock } from "./calendar-blocks";
import { deviceTimeZone } from "./calendar-datetime";
import {
  eventLinkBlock,
  eventLinkMove,
  eventLinkTime,
} from "./calendar-popover";
import { useCalendar } from "./calendar-provider";
import { calendarViewName } from "./calendar-view-state";

/** Opens the event in the address: moves the grid to its date, then hands over its block. */
export function useEventLink({
  calendarRef,
  blocked,
  onOpen,
  onLeave,
}: EventLinkOptions) {
  const {
    state: {
      eventLink,
      events,
      boards,
      range,
      dayCount,
      preferencesReady,
      isLoading,
      showingPrevious,
    },
    actions: { clearEventLink },
  } = useCalendar();
  const handledRef = useRef<string | null>(null);
  const callbacksRef = useRef({ blocked, onOpen, onLeave });
  callbacksRef.current = { blocked, onOpen, onLeave };

  useEffect(() => {
    if (!eventLink) {
      if (handledRef.current) callbacksRef.current.onLeave();
      handledRef.current = null;
      return;
    }
    const link = `${eventLink.eventId}@${eventLink.occurrence}`;
    if (handledRef.current === link) return;
    if (callbacksRef.current.blocked()) {
      handledRef.current = link;
      clearEventLink();
      return;
    }
    const fail = () => {
      handledRef.current = link;
      toast.error("This event could not be found");
      clearEventLink();
    };
    if (eventLink.failed) return fail();
    const event = eventLink.event;
    const calendar = calendarRef.current?.getApi();
    if (!event || !calendar || !preferencesReady) return;
    if (calendar.view.type !== calendarViewName(dayCount)) return;
    const visible = {
      from: calendar.view.activeStart,
      to: calendar.view.activeEnd,
    };
    const time = eventLinkTime(event, eventLink.occurrence, new Date());
    const move = eventLinkMove(time, visible);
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
    const block = eventLinkBlock({
      event,
      start: time.start,
      events,
      boards,
      visible,
      timeZone: deviceTimeZone(),
    });
    if (!block) return fail();
    handledRef.current = link;
    callbacksRef.current.onOpen(block);
  }, [
    eventLink,
    events,
    boards,
    range,
    dayCount,
    preferencesReady,
    isLoading,
    showingPrevious,
    calendarRef,
    clearEventLink,
  ]);
}

interface EventLinkOptions {
  calendarRef: RefObject<FullCalendar | null>;
  /** True when an open popover has unsaved changes, which the link must not discard. */
  blocked: () => boolean;
  onOpen: (block: CalendarBlock) => void;
  /** The address moved off the event, e.g. with Back. */
  onLeave: () => void;
}
