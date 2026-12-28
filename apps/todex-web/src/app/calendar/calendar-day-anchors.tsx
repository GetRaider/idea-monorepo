"use client";

import { useQuery } from "@tanstack/react-query";
import { Select, SelectValue } from "@repo/ui";

import { SelectContent, SelectItem, SelectTrigger } from "@components/ui";
import { todexClient } from "@lib/todex-client";

/** Repeating events of the coming week that a day can start or end with. */
export function useAnchorSeries() {
  return useQuery({
    queryKey: ["calendar-series-for-anchors"],
    queryFn: async () => {
      const from = new Date();
      const to = new Date(from.getTime() + 7 * 24 * 60 * 60 * 1000);
      const events = await todexClient.calendar.events.list({
        from: from.toISOString(),
        to: to.toISOString(),
      });
      return events.filter(
        (event) => event.recurrence !== null && event.seriesEventId === null,
      );
    },
  });
}

/** "Day starts with" / "Day ends with": a repeating event, or the fixed time. */
export function AnchorSelect({
  label,
  value,
  series,
  className = "w-44",
  stacked = false,
  disabled = false,
  onChange,
}: AnchorSelectProps) {
  return (
    <label
      className={
        stacked
          ? "flex min-w-0 flex-col gap-1.5 text-xs font-medium text-[#8d8d93]"
          : "flex items-center gap-2"
      }
    >
      {label}
      <Select
        value={value ?? FIXED_TIME}
        disabled={disabled}
        onValueChange={(next) => onChange(next === FIXED_TIME ? null : next)}
      >
        <SelectTrigger
          aria-label={label}
          className={stacked ? undefined : className}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={FIXED_TIME}>Fixed time</SelectItem>
          {series.map((event) => (
            <SelectItem key={event.id} value={event.id}>
              {event.title}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  );
}

const FIXED_TIME = "fixed";

interface AnchorSelectProps {
  label: string;
  value: string | null;
  series: { id: string; title: string }[];
  className?: string;
  /** Label above the select instead of beside it. */
  stacked?: boolean;
  disabled?: boolean;
  onChange: (eventId: string | null) => void;
}
