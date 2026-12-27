"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatWallDate } from "@repo/api/todex";

import { UndoIcon } from "@components/icons";
import { SegmentedControl } from "@components/segmented-control";
import { Button, Field, TextField } from "@components/ui";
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

/** The hours Autoscale may use: every week on this weekday, or only today. */
export function PlannableHoursForm({ onClose }: PlannableHoursFormProps) {
  const {
    actions: { previewRescale },
  } = useCalendar();
  const queryClient = useQueryClient();
  const timeFormat = useTimeFormat();
  const timeZone = deviceTimeZone();
  const today = formatWallDate(new Date(), timeZone);
  const day = usePlannableDay(today);
  const nextDay = usePlannableDay(
    formatWallDate(new Date(Date.now() + DAY_MS), timeZone),
  );
  const preferences = useUserPreferences();
  const series = useAnchorSeries();
  const distribution = useQuery({
    queryKey: DISTRIBUTION_QUERY_KEY,
    queryFn: () => todexClient.calendar.distribution.get(),
  });
  const [draft, setDraft] = useState<HoursDraft>({});
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const bounds = distribution.data?.dayBounds.find(
    (item) => item.weekday === weekday,
  );
  const scope = draft.scope ?? (day.data?.overridden ? "today" : "default");
  const saved = scope === "today" ? day.data : bounds;
  const isDefault = scope === "default";
  const startAnchor =
    draft.startAnchor === undefined
      ? (bounds?.startAnchorEventId ?? null)
      : draft.startAnchor;
  const endAnchor =
    draft.endAnchor === undefined
      ? (bounds?.endAnchorEventId ?? null)
      : draft.endAnchor;
  const clock = (minute: number | undefined) =>
    minute === undefined ? "" : formatMinuteOfDay(minute, timeFormat);
  const start = draft.start ?? clock(saved?.startMinute);
  const end = draft.end ?? clock(saved?.endMinute);
  const startMinute = parseClock(start);
  const endMinute = startMinute === null ? null : parseClock(end, startMinute);
  const isValid = startMinute !== null && endMinute !== null;
  const isLoaded = day.data !== undefined && bounds !== undefined;
  const sleep =
    endMinute !== null && nextDay.data && preferences.data
      ? sleepWarning(
          endMinute,
          nextDay.data.startMinute,
          preferences.data.sleepMinMinutes,
        )
      : null;
  const save = useMutation({
    mutationFn: async (hours: { startMinute: number; endMinute: number }) => {
      if (!isDefault) {
        return todexClient.calendar.days.update(today, hours, timeZone);
      }
      const current = distribution.data;
      if (!current) throw new Error("The hours are not loaded");
      await todexClient.calendar.distribution.update({
        spaces: [],
        // An event sets every weekday, like on the Time distribution page.
        dayBounds: current.dayBounds.map((item) => ({
          ...item,
          ...(item.weekday === weekday ? hours : {}),
          startAnchorEventId: startAnchor,
          endAnchorEventId: endAnchor,
        })),
      });
      if (day.data?.overridden) await todexClient.calendar.days.remove(today);
    },
    onSuccess: () =>
      Promise.all(
        // Anchor events (Wake Up, Sleep) may have moved with the new hours.
        [DISTRIBUTION_QUERY_KEY, ["calendar-day"], ["calendar-events"]].map(
          (queryKey) => queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });

  function rescale() {
    void previewRescale({ date: today, timeZone }).catch(() => undefined);
  }

  async function submit(thenRescale: boolean) {
    if (startMinute === null || endMinute === null) return;
    await save.mutateAsync({ startMinute, endMinute });
    onClose();
    if (thenRescale) rescale();
  }

  return (
    <form
      className="flex flex-col gap-3 px-1.5 pb-1 pt-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        void submit(true).catch(() => undefined);
      }}
    >
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-semibold">Plannable hours</h3>
        <span className="rounded-md border border-white/[0.06] bg-white/[0.03] px-2 py-0.5 text-[11px] text-[#8d8d93]">
          {SCOPE_OPTIONS.find(({ value }) => value === scope)?.label}
        </span>
      </div>
      <p className="-mt-1 text-xs leading-normal text-[#8d8d93]">
        Rescale moves and shrinks planned blocks so they fit inside these hours.
        Time outside them is shaded and never suggested.
      </p>
      <SegmentedControl
        label="Applies to"
        options={SCOPE_OPTIONS}
        value={scope}
        onChange={(next) =>
          // The two scopes have their own saved hours.
          setDraft({ scope: next })
        }
        className="flex"
      />
      <div className="grid grid-cols-2 gap-2.5">
        <AnchorSelect
          label="Starts with"
          stacked
          disabled={!isDefault}
          value={isDefault ? startAnchor : null}
          series={series.data ?? []}
          onChange={(eventId) => setDraft({ ...draft, startAnchor: eventId })}
        />
        <AnchorSelect
          label="Ends with"
          stacked
          disabled={!isDefault}
          value={isDefault ? endAnchor : null}
          series={series.data ?? []}
          onChange={(eventId) => setDraft({ ...draft, endAnchor: eventId })}
        />
        <ClockField
          label="From"
          value={start}
          disabled={isDefault && startAnchor !== null}
          placeholder={formatMinuteOfDay(510, timeFormat)}
          onChange={(value) => setDraft({ ...draft, start: value })}
        />
        <ClockField
          label="Until"
          value={end}
          disabled={isDefault && endAnchor !== null}
          placeholder={formatMinuteOfDay(0, timeFormat)}
          onChange={(value) => setDraft({ ...draft, end: value })}
        />
      </div>
      {isDefault ? (
        <p className="text-[11.5px] leading-normal text-[#6f6f76]">
          Saved for every {WEEKDAY_NAMES[weekday]}. Other weekdays are in{" "}
          <Link
            href="/calendar/distribution"
            className="text-[#8d8d93] underline underline-offset-2 hover:text-foreground"
          >
            Time distribution
          </Link>
          .
        </p>
      ) : null}
      {isLoaded && !isValid ? (
        <p role="alert" className="text-xs text-[#f08a84]">
          Use a time like {formatMinuteOfDay(510, timeFormat)}. Until may be
          after midnight, up to {formatMinuteOfDay(360, timeFormat)}.
        </p>
      ) : null}
      {sleep ? (
        <p role="status" className="text-xs text-amber-500">
          {sleep}
        </p>
      ) : null}
      {save.isError ? (
        <p role="alert" className="text-xs text-[#f08a84]">
          Could not save the hours.
        </p>
      ) : null}
      <div className="flex items-center gap-2 border-t border-[#222226] pt-2.5">
        <Button
          variant="ghost"
          className="mr-auto px-1.5 text-[12.5px]"
          onClick={() => {
            onClose();
            rescale();
          }}
        >
          <UndoIcon size={13} />
          Rescale now
        </Button>
        <Button
          variant="secondary"
          className="text-[12.5px]"
          disabled={!isLoaded || !isValid || save.isPending}
          onClick={() => void submit(false).catch(() => undefined)}
        >
          Save
        </Button>
        <Button
          type="submit"
          className="text-[12.5px] font-semibold"
          loading={save.isPending}
          disabled={!isLoaded || !isValid}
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

export function usePlannableDay(date: string, enabled = true) {
  return useQuery({
    queryKey: ["calendar-day", date],
    queryFn: () => todexClient.calendar.days.get(date, deviceTimeZone()),
    enabled,
  });
}

function ClockField({ label, onChange, ...input }: ClockFieldProps) {
  return (
    <label>
      <Field label={label}>
        <TextField
          className="tabular-nums"
          onChange={(event) => onChange(event.target.value)}
          {...input}
        />
      </Field>
    </label>
  );
}

const DAY_MS = 24 * 60 * 60 * 1000;

const SCOPE_OPTIONS: { value: HoursScope; label: string }[] = [
  { value: "default", label: "Weekday default" },
  { value: "today", label: "Only today" },
];

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

type HoursScope = "default" | "today";

/** What the user changed; the rest shows what is saved. */
interface HoursDraft {
  scope?: HoursScope;
  start?: string;
  end?: string;
  /** Null for a fixed time. */
  startAnchor?: string | null;
  endAnchor?: string | null;
}

interface ClockFieldProps {
  label: string;
  value: string;
  placeholder: string;
  disabled: boolean;
  onChange: (value: string) => void;
}

interface PlannableHoursFormProps {
  onClose: () => void;
}
