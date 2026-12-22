"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { Button, Input } from "@repo/ui";
import { formatWallDate } from "@repo/api/todex";

import { formatMinuteOfDay } from "@lib/time-format";
import { todexClient } from "@lib/todex-client";
import { useTimeFormat } from "@lib/use-time-format";

import { AnchorSelect, useAnchorSeries } from "./calendar-day-anchors";
import { deviceTimeZone } from "./calendar-datetime";
import { plannableBusinessHours } from "./calendar-plannable-shading";
import { useCalendar } from "./calendar-provider";
import { toolbarButtonClassName } from "./calendar-toolbar-button";
import { useUserPreferences } from "../settings/use-calendar-enabled";
import {
  DISTRIBUTION_QUERY_KEY,
  parseClock,
  sleepWarning,
} from "./time-distribution-helpers";

/** Today's start and end; saving can open a rescale preview. */
export function PlannableHoursForm({ onClose }: PlannableHoursFormProps) {
  const {
    actions: { previewRescale },
  } = useCalendar();
  const queryClient = useQueryClient();
  const timeFormat = useTimeFormat();
  const timeZone = deviceTimeZone();
  const today = formatWallDate(new Date(), timeZone);
  const day = usePlannableDay(today);
  const tomorrow = formatWallDate(
    new Date(Date.now() + 24 * 60 * 60 * 1000),
    timeZone,
  );
  const nextDay = usePlannableDay(tomorrow);
  const preferences = useUserPreferences();
  const series = useAnchorSeries();
  const distribution = useQuery({
    queryKey: DISTRIBUTION_QUERY_KEY,
    queryFn: () => todexClient.calendar.distribution.get(),
  });
  const anchors = distribution.data?.dayBounds[0];
  /** Same as the Time distribution page: an anchor applies to every weekday. */
  const saveAnchor = useMutation({
    mutationFn: async (change: {
      field: "startAnchorEventId" | "endAnchorEventId";
      eventId: string | null;
    }) => {
      const current = distribution.data;
      if (!current) throw new Error("Distribution not loaded");
      return todexClient.calendar.distribution.update({
        spaces: [],
        dayBounds: current.dayBounds.map((bounds) => ({
          ...bounds,
          [change.field]: change.eventId,
        })),
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: DISTRIBUTION_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: ["calendar-day"] });
      setEditedStart(null);
      setEditedEnd(null);
    },
  });
  const [editedStart, setEditedStart] = useState<string | null>(null);
  const [editedEnd, setEditedEnd] = useState<string | null>(null);
  const start =
    editedStart ??
    (day.data ? formatMinuteOfDay(day.data.startMinute, timeFormat) : "");
  const end =
    editedEnd ??
    (day.data ? formatMinuteOfDay(day.data.endMinute, timeFormat) : "");
  const startMinute = parseClock(start);
  const endMinute = startMinute === null ? null : parseClock(end, startMinute);
  const valid = startMinute !== null && endMinute !== null;
  const sleep =
    endMinute !== null && nextDay.data && preferences.data
      ? sleepWarning(
          endMinute,
          nextDay.data.startMinute,
          preferences.data.sleepMinMinutes,
        )
      : null;
  const save = useMutation({
    mutationFn: (body: { startMinute: number; endMinute: number }) =>
      todexClient.calendar.days.update(today, body, timeZone),
    onSuccess: (saved) => {
      queryClient.setQueryData(["calendar-day", today], saved);
      // Anchor events (Wake Up, Sleep) may have moved with the new bounds.
      return queryClient.invalidateQueries({ queryKey: ["calendar-events"] });
    },
  });

  async function submit(preview: boolean) {
    if (startMinute === null || endMinute === null) return;
    await save.mutateAsync({ startMinute, endMinute });
    onClose();
    if (preview)
      await previewRescale({ date: today, timeZone }).catch(() => undefined);
  }

  return (
    <form
      className="flex flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        void submit(true);
      }}
    >
      <div className="flex flex-col gap-0.5 px-4 pb-3 pt-4">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold">Plannable hours</h3>
          <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] text-muted-foreground">
            {day.data?.overridden ? "Today only" : "Weekday default"}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          Autoscale plans only inside these hours.
        </p>
      </div>
      <div className="flex flex-col gap-3 border-y border-border px-4 py-3">
        <div className="grid grid-cols-2 gap-3">
          <ClockField
            label="From"
            ariaLabel="Today's start"
            value={start}
            placeholder={formatMinuteOfDay(510, timeFormat)}
            onChange={setEditedStart}
          />
          <ClockField
            label="Until"
            ariaLabel="Today's end"
            value={end}
            placeholder={formatMinuteOfDay(0, timeFormat)}
            onChange={setEditedEnd}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 text-xs text-muted-foreground">
          <AnchorSelect
            label="Starts with"
            stacked
            className="w-full"
            value={anchors?.startAnchorEventId ?? null}
            series={series.data ?? []}
            onChange={(eventId) =>
              saveAnchor.mutate({ field: "startAnchorEventId", eventId })
            }
          />
          <AnchorSelect
            label="Ends with"
            stacked
            className="w-full"
            value={anchors?.endAnchorEventId ?? null}
            series={series.data ?? []}
            onChange={(eventId) =>
              saveAnchor.mutate({ field: "endAnchorEventId", eventId })
            }
          />
        </div>
        {valid ? null : (
          <p className="text-xs text-destructive">
            Use a time like {formatMinuteOfDay(510, timeFormat)}. Until may be
            after midnight, up to {formatMinuteOfDay(360, timeFormat)}.
          </p>
        )}
        {sleep ? (
          <p role="status" className="text-xs text-amber-500">
            {sleep}
          </p>
        ) : null}
        {saveAnchor.isError ? (
          <p className="text-xs text-destructive">
            Could not change what the day starts or ends with.
          </p>
        ) : null}
        {save.isError ? (
          <p className="text-xs text-destructive">
            Could not save today&apos;s hours.
          </p>
        ) : null}
      </div>
      <div className="flex items-center gap-1.5 border-t border-border px-3 py-2.5">
        <button
          type="button"
          className="mr-auto flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
          onClick={() => {
            onClose();
            void previewRescale({ date: today, timeZone }).catch(
              () => undefined,
            );
          }}
        >
          <RefreshCw size={13} aria-hidden />
          Rescale now
        </button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="whitespace-nowrap"
          loading={save.isPending}
          disabled={!valid}
          onClick={() => void submit(false)}
        >
          Save
        </Button>
        <Button
          type="submit"
          size="sm"
          variant="solid"
          className="whitespace-nowrap"
          loading={save.isPending}
          disabled={!valid}
        >
          Save &amp; rescale
        </Button>
      </div>
    </form>
  );
}

export function UndoRescaleButton() {
  const {
    state: { lastApplied },
    actions: { undoRescale },
  } = useCalendar();
  if (!lastApplied) return null;
  return (
    <button
      type="button"
      className={toolbarButtonClassName}
      onClick={() => void undoRescale()}
    >
      Undo rescale
    </button>
  );
}

/** "08:30–00:00" for today, for the options menu. */
export function usePlannableHoursLabel() {
  const timeFormat = useTimeFormat();
  const day = usePlannableDay(formatWallDate(new Date(), deviceTimeZone()));
  if (!day.data) return null;
  return `${formatMinuteOfDay(day.data.startMinute, timeFormat)}–${formatMinuteOfDay(day.data.endMinute, timeFormat)}`;
}

/** The hours outside the plannable ones, for the grid to shade; today may have its own. */
export function usePlannableShading(range: { from: string; to: string }) {
  const today = formatWallDate(new Date(), deviceTimeZone());
  const day = usePlannableDay(today).data;
  const distribution = useQuery({
    queryKey: DISTRIBUTION_QUERY_KEY,
    queryFn: () => todexClient.calendar.distribution.get(),
  });
  const dayBounds = distribution.data?.dayBounds;
  return useMemo(
    () =>
      plannableBusinessHours(
        new Date(range.from),
        new Date(range.to),
        dayBounds ?? [],
        day ? new Map([[today, day]]) : undefined,
      ),
    [range.from, range.to, dayBounds, day, today],
  );
}

function usePlannableDay(date: string) {
  return useQuery({
    queryKey: ["calendar-day", date],
    queryFn: () => todexClient.calendar.days.get(date, deviceTimeZone()),
  });
}

function ClockField({
  label,
  ariaLabel,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  ariaLabel: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted-foreground">
      {label}
      <Input
        aria-label={ariaLabel}
        value={value}
        placeholder={placeholder}
        className="h-9 text-base tabular-nums text-foreground"
        onChange={(input) => onChange(input.target.value)}
      />
    </label>
  );
}

interface PlannableHoursFormProps {
  onClose: () => void;
}
