"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Button,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  cn,
} from "@repo/ui";
import { formatWallDate } from "@repo/api/todex";

import { ClockIcon } from "@components/icons";
import { todexClient } from "@lib/todex-client";

import { AnchorSelect, useAnchorSeries } from "./calendar-day-anchors";
import { deviceTimeZone } from "./calendar-datetime";
import { useCalendar } from "./calendar-provider";
import { useUserPreferences } from "../settings/use-calendar-enabled";
import {
  DISTRIBUTION_QUERY_KEY,
  formatClock,
  parseClock,
  sleepWarning,
} from "./time-distribution-helpers";

/** Today's start and end in the toolbar; saving can open a rescale preview. */
export function CalendarDayBounds() {
  const {
    state: { lastApplied },
    actions: { previewRescale, undoRescale },
  } = useCalendar();
  const queryClient = useQueryClient();
  const timeZone = deviceTimeZone();
  const today = formatWallDate(new Date(), timeZone);
  const dayKey = ["calendar-day", today];
  const day = useQuery({
    queryKey: dayKey,
    queryFn: () => todexClient.calendar.days.get(today, timeZone),
  });
  const tomorrow = formatWallDate(
    new Date(Date.now() + 24 * 60 * 60 * 1000),
    timeZone,
  );
  const nextDay = useQuery({
    queryKey: ["calendar-day", tomorrow],
    queryFn: () => todexClient.calendar.days.get(tomorrow, timeZone),
  });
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
      const fresh = queryClient.getQueryData<{
        startMinute: number;
        endMinute: number;
      }>(dayKey);
      if (fresh) {
        setStart(formatClock(fresh.startMinute));
        setEnd(formatClock(fresh.endMinute));
      }
    },
  });
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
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
      todexClient.calendar.days.update(today, body),
    onSuccess: (saved) => queryClient.setQueryData(dayKey, saved),
  });

  async function submit(preview: boolean) {
    if (startMinute === null || endMinute === null) return;
    await save.mutateAsync({ startMinute, endMinute });
    setOpen(false);
    if (preview)
      await previewRescale({ date: today, timeZone }).catch(() => undefined);
  }

  const label = day.data
    ? `${formatClock(day.data.startMinute)}–${formatClock(day.data.endMinute)}`
    : "Today";

  return (
    <>
      {lastApplied ? (
        <button
          type="button"
          className="inline-flex h-8 items-center rounded-lg border border-border bg-surface px-2.5 text-sm"
          onClick={() => void undoRescale()}
        >
          Undo rescale
        </button>
      ) : null}
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next && day.data) {
            setStart(formatClock(day.data.startMinute));
            setEnd(formatClock(day.data.endMinute));
          }
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={`Today's day: ${label}`}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-sm tabular-nums",
              day.data?.overridden ? "bg-accent" : "bg-surface",
            )}
          >
            <ClockIcon size={14} />
            <span className="todex-cal-tight-label">{label}</span>
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-72 p-3">
          <form
            className="flex flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void submit(true);
            }}
          >
            <p className="text-xs text-muted-foreground">
              Today&apos;s day
              {day.data?.overridden ? " (changed)" : " (weekday default)"}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                Start
                <Input
                  aria-label="Today's start"
                  value={start}
                  placeholder="08:30"
                  onChange={(input) => setStart(input.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                End
                <Input
                  aria-label="Today's end"
                  value={end}
                  placeholder="00:00"
                  onChange={(input) => setEnd(input.target.value)}
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
              <AnchorSelect
                label="Day starts with"
                stacked
                className="w-full"
                value={anchors?.startAnchorEventId ?? null}
                series={series.data ?? []}
                onChange={(eventId) =>
                  saveAnchor.mutate({ field: "startAnchorEventId", eventId })
                }
              />
              <AnchorSelect
                label="Day ends with"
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
                Use HH:MM. The end may be after midnight, up to 06:00.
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
                Could not save today&apos;s day.
              </p>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setOpen(false);
                void previewRescale({ date: today, timeZone }).catch(
                  () => undefined,
                );
              }}
            >
              Rescale rest of today
            </Button>
            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                size="sm"
                variant="solid"
                disabled={!valid || save.isPending}
              >
                Save &amp; preview rescale
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={!valid || save.isPending}
                onClick={() => void submit(false)}
              >
                Save only
              </Button>
            </div>
          </form>
        </PopoverContent>
      </Popover>
    </>
  );
}
