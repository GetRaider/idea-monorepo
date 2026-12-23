"use client";

import { useEffect, useRef, useState } from "react";

import {
  combineLocalDateAndTime,
  DEFAULT_SCHEDULE_TIME,
  dateInputToLocalDayStartIso,
  dateInputToScheduleIso,
  isoToDateInput,
  isoToLocalTimeInput,
  nextScheduleSlots,
} from "./task-helpers";
import { DatePicker, TimePicker } from "./task-pickers";
import type { TaskEditor } from "./use-task-editor";

export function TaskScheduleField({ editor }: { editor: TaskEditor }) {
  const { task } = editor;
  const activeSlot = task.scheduleSlots
    .filter((slot) => slot.retiredAt == null)
    .toSorted((left, right) => left.startAt.localeCompare(right.startAt))[0];
  const savedStartTime = isoToLocalTimeInput(activeSlot?.startAt ?? null);
  const savedEndTime = isoToLocalTimeInput(activeSlot?.endAt ?? null);
  const [startTime, setStartTime] = useState(savedStartTime);
  const [endTime, setEndTime] = useState(savedEndTime);
  const startTimeRef = useRef(savedStartTime);
  const endTimeRef = useRef(savedEndTime);
  const isEditingTime = useRef(false);

  useEffect(() => {
    if (isEditingTime.current || editor.isPending("scheduleSlots")) return;
    startTimeRef.current = savedStartTime;
    endTimeRef.current = savedEndTime;
    setStartTime(savedStartTime);
    setEndTime(savedEndTime);
  }, [savedStartTime, savedEndTime]);

  function queueSlot(date: string, startAt: string | null) {
    if (!startAt) return;
    const endAt = endAfter(date, endTimeRef.current, startAt);
    editor.queue({
      scheduleSlots: nextScheduleSlots(task.scheduleSlots, startAt, endAt),
    });
  }

  function commitTime() {
    const date = isoToDateInput(activeSlot?.startAt ?? null);
    if (!date) return;
    queueSlot(
      date,
      startTimeRef.current
        ? combineLocalDateAndTime(date, startTimeRef.current)
        : dateInputToLocalDayStartIso(date),
    );
  }

  function changeDate(date: string) {
    if (date) {
      queueSlot(
        date,
        dateInputToScheduleIso(
          date,
          startTimeRef.current || DEFAULT_SCHEDULE_TIME,
        ),
      );
      return;
    }
    void editor.save({
      scheduleSlots: task.scheduleSlots
        .filter((slot) => slot.retiredAt != null)
        .map((slot) => ({
          id: slot.id,
          startAt: slot.startAt,
          endAt: slot.endAt,
          retiredAt: slot.retiredAt,
        })),
    });
  }

  function startEditing() {
    isEditingTime.current = true;
  }

  function stopEditing() {
    isEditingTime.current = false;
    editor.flush();
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-1">
      <DatePicker
        appearance="plain"
        emptyLabel="Empty"
        triggerClassName="h-7 whitespace-nowrap rounded-md text-[13px]"
        value={isoToDateInput(activeSlot?.startAt ?? null)}
        onChange={changeDate}
      />
      {activeSlot ? (
        <span className="-ml-0.5 flex items-center gap-x-1">
          <TimePicker
            id="schedule-start-time"
            label="Schedule time"
            value={startTime}
            onFocus={startEditing}
            onBlur={stopEditing}
            onChange={(next) => {
              startTimeRef.current = next;
              setStartTime(next);
              commitTime();
            }}
          />
          <span className="text-muted-foreground">–</span>
          <TimePicker
            id="schedule-end-time"
            label="Schedule end time"
            value={endTime}
            onFocus={startEditing}
            onBlur={stopEditing}
            onChange={(next) => {
              endTimeRef.current = next;
              setEndTime(next);
              commitTime();
            }}
          />
        </span>
      ) : null}
    </div>
  );
}

/** An end time not after the start belongs to the next day. */
function endAfter(date: string, time: string, startAt: string) {
  const sameDay = time ? combineLocalDateAndTime(date, time) : null;
  if (!sameDay || Date.parse(sameDay) > Date.parse(startAt))
    return sameDay ?? undefined;
  const nextDay = new Date(sameDay);
  nextDay.setDate(nextDay.getDate() + 1);
  return nextDay.toISOString();
}
