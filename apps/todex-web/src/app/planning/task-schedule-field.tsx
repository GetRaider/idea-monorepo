"use client";

import { useEffect, useRef, useState } from "react";

import { ScheduleTimes } from "./schedule-editor";
import {
  scheduleDraft,
  slotFromDraft,
  withFirstSlot,
  type ScheduleDraft,
} from "./schedule-slot";
import { firstActiveSlot } from "./task-helpers";
import { DatePicker } from "./task-pickers";
import type { TaskEditor } from "./use-task-editor";

export function TaskScheduleField({ editor }: { editor: TaskEditor }) {
  const { task } = editor;
  const saved = firstActiveSlot(task.scheduleSlots);
  const [draft, setDraft] = useState(() => scheduleDraft(saved));
  const isEditingTime = useRef(false);
  const savedRef = useRef(saved);
  savedRef.current = saved;

  useEffect(() => {
    if (isEditingTime.current || editor.isPending("scheduleSlots")) return;
    setDraft(scheduleDraft(saved));
  }, [saved?.startAt, saved?.endAt]);

  function change(next: ScheduleDraft) {
    const slot = slotFromDraft(next, task.estimation);
    setDraft(slot ? scheduleDraft(slot) : next);
    const scheduleSlots = withFirstSlot(task.scheduleSlots, slot);
    if (slot) {
      editor.queue({ scheduleSlots });
      return;
    }
    // A repeating task asks which ones to clear; the answer may be none.
    void editor
      .save({ scheduleSlots })
      .then(() => setDraft(scheduleDraft(savedRef.current)));
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-1">
      <DatePicker
        appearance="plain"
        emptyLabel="Empty"
        triggerClassName="h-7 whitespace-nowrap rounded-md text-[13px]"
        value={draft.date}
        onChange={(date) => change({ ...draft, date })}
      />
      {draft.date ? (
        <ScheduleTimes
          draft={draft}
          onChange={change}
          onFocus={() => {
            isEditingTime.current = true;
          }}
          onBlur={() => {
            isEditingTime.current = false;
            editor.flush();
          }}
        />
      ) : null}
    </div>
  );
}
