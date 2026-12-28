"use client";

import { useState } from "react";

import { CloseIcon } from "@components/icons";

import { DateSelect } from "../calendar/date-select";
import {
  scheduleDraft,
  slotFromDraft,
  withStartTime,
  type ScheduleDraft,
  type SlotTimes,
} from "./schedule-slot";
import { TimePicker } from "./task-pickers";

/** A day and, if the task needs one, a time. */
export function ScheduleEditor({
  slot,
  estimation,
  onChange,
}: ScheduleEditorProps) {
  const [draft, setDraft] = useState(() => scheduleDraft(slot));

  function change(next: ScheduleDraft) {
    setDraft(next);
    onChange(slotFromDraft(next, estimation));
  }

  return (
    <>
      <DateSelect
        value={draft.date}
        onChange={(date) => change({ ...draft, date })}
      />
      {draft.date ? (
        <div className="flex items-center gap-1 border-t border-[#222226] px-3.5 py-2 text-xs text-muted-foreground">
          <span className="mr-auto">Time</span>
          <ScheduleTimes draft={draft} onChange={change} />
        </div>
      ) : null}
    </>
  );
}

export function ScheduleTimes({
  draft,
  onChange,
  onFocus,
  onBlur,
}: ScheduleTimesProps) {
  return (
    <span className="flex items-center gap-x-1">
      <TimePicker
        label="Schedule time"
        value={draft.startTime}
        onFocus={onFocus}
        onBlur={onBlur}
        onChange={(startTime) => onChange(withStartTime(draft, startTime))}
      />
      {draft.startTime ? (
        <>
          <span className="text-muted-foreground">–</span>
          <TimePicker
            label="Schedule end time"
            value={draft.endTime}
            onFocus={onFocus}
            onBlur={onBlur}
            onChange={(endTime) => onChange({ ...draft, endTime })}
          />
          <button
            type="button"
            aria-label="Remove time"
            title="Remove time, keep the day"
            className="grid size-6 place-items-center rounded-md text-[#6f6f76] outline-none hover:bg-[#202023] hover:text-foreground focus-visible:ring-2 focus-visible:ring-white/30"
            onClick={() => onChange({ ...draft, startTime: "", endTime: "" })}
          >
            <CloseIcon size={15} />
          </button>
        </>
      ) : null}
    </span>
  );
}

interface ScheduleEditorProps {
  slot: SlotTimes | null;
  /** Minutes a time gets until an end is set. */
  estimation: number;
  /** Null when the day was cleared. */
  onChange: (slot: SlotTimes | null) => void;
}

interface ScheduleTimesProps {
  draft: ScheduleDraft;
  onChange: (draft: ScheduleDraft) => void;
  onFocus?: () => void;
  onBlur?: () => void;
}
