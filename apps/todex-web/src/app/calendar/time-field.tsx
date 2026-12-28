"use client";

import { useState } from "react";
import type { TimeFormat } from "@repo/api/todex";

import { formatMinuteOfDay, parseTimeOfDay } from "@lib/time-format";
import { useTimeFormat } from "@lib/use-time-format";

/**
 * A time as text, shown in the account's format and read in either one.
 * Native time inputs follow the browser's locale instead of the setting.
 */
export function TimeField({
  label,
  minutes,
  disabled,
  className,
  onChange,
}: TimeFieldProps) {
  const timeFormat = useTimeFormat();
  const [draft, setDraft] = useState<string | null>(null);

  /** Text that can't be read is dropped, so the last value shows again. */
  function commit() {
    if (draft === null) return;
    const parsed = parseTimeOfDay(draft);
    if (parsed !== null && parsed !== minutes) onChange(parsed);
    setDraft(null);
  }

  return (
    <input
      type="text"
      autoComplete="off"
      aria-label={label}
      disabled={disabled}
      placeholder="--:--"
      value={
        draft ??
        (minutes === null ? "" : formatMinuteOfDay(minutes, timeFormat))
      }
      className={className}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => {
        const text = event.target.value;
        setDraft(text);
        // Save is disabled until something changes, so it can't wait for blur.
        const parsed = parseTimeOfDay(text);
        if (parsed === null || !isComplete(text, parsed, timeFormat)) return;
        if (parsed !== minutes) onChange(parsed);
      }}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") commit();
      }}
    />
  );
}

/** In 12-hour time "2:30" may still get its "pm". */
function isComplete(text: string, minutes: number, timeFormat: TimeFormat) {
  return timeFormat === "24h" || minutes >= 13 * 60 || /m\s*$/i.test(text);
}

interface TimeFieldProps {
  label: string;
  /** Minutes from midnight; null shows an empty field. */
  minutes: number | null;
  disabled?: boolean;
  className?: string;
  onChange: (minutes: number) => void;
}
