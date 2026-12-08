"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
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
      todexClient.calendar.days.update(today, body, timeZone),
    onSuccess: (saved) => {
      queryClient.setQueryData(dayKey, saved);
      // Anchor events (Wake Up, Sleep) may have moved with the new bounds.
      return queryClient.invalidateQueries({ queryKey: ["calendar-events"] });
    },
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
            aria-label={`Plannable hours today: ${label}`}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-sm tabular-nums",
              day.data?.overridden ? "bg-accent" : "bg-surface",
            )}
          >
            <ClockIcon size={14} />
            <span className="todex-cal-tight-label">{label}</span>
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="w-[22rem] overflow-hidden rounded-2xl bg-popover p-0 shadow-2xl"
        >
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
                  placeholder="08:30"
                  onChange={setStart}
                />
                <ClockField
                  label="Until"
                  ariaLabel="Today's end"
                  value={end}
                  placeholder="00:00"
                  onChange={setEnd}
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
                  Use HH:MM. Until may be after midnight, up to 06:00.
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
                  setOpen(false);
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
        </PopoverContent>
      </Popover>
    </>
  );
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
        inputMode="numeric"
        className="h-9 text-base tabular-nums text-foreground"
        onChange={(input) => onChange(input.target.value)}
      />
    </label>
  );
}
