"use client";

import { useState } from "react";
import { Hourglass, LockKeyhole, MoveHorizontal } from "lucide-react";
import { Button, Input } from "@repo/ui";
import type { AutoscaleMode, CalendarEvent } from "@repo/api/todex";

import {
  AUTOSCALE_MODE_LABELS,
  describeLock,
  editorAutoscale,
  forcedLockMessage,
  formatLocalDate,
} from "./calendar-autoscale-helpers";
import { deviceTimeZone } from "./calendar-datetime";
import {
  AutoscaleSelect,
  Disclosure,
  LabelRow,
  TravelValue,
} from "./calendar-panel-ui";
import { useCalendar } from "./calendar-provider";

/** Autoscale, Travel and date-lock rows for the opened event; each change saves at once. */
export function CalendarAutoscaleRows({
  event,
  locked = false,
}: {
  event: CalendarEvent;
  locked?: boolean;
}) {
  const {
    state: { events, locks, occurrence, saving },
    actions: { updateEvent, createLock, removeLock },
  } = useCalendar();
  const [busy, setBusy] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [untilDate, setUntilDate] = useState("");
  const view = editorAutoscale({
    event,
    events,
    occurrence,
    locks,
    timeZone: deviceTimeZone(),
  });
  const forced = forcedLockMessage(view.resolved.reason);
  const occurrenceLocked = view.seriesLocks.some(
    (lock) => lock.fromDate === view.date && lock.untilDate === view.date,
  );
  const rangeValid = Boolean(fromDate) && (!untilDate || untilDate >= fromDate);
  const pending = busy || saving;

  function run(action: () => Promise<unknown>) {
    setBusy(true);
    void action()
      .catch(() => undefined)
      .finally(() => setBusy(false));
  }

  function changeMode(autoscaleMode: AutoscaleMode | null) {
    run(() => updateEvent(event.id, { autoscaleMode, scope: "series" }));
  }

  /** Buffers belong to the series, like the mode. */
  const bufferSource =
    events.find((candidate) => candidate.id === view.seriesId) ?? event;

  function saveBuffers(change: {
    bufferBeforeMinutes?: number;
    bufferAfterMinutes?: number;
  }) {
    run(() => updateEvent(bufferSource.id, { ...change, scope: "series" }));
  }

  function addRange() {
    if (!view.seriesId || !rangeValid) return;
    const seriesId = view.seriesId;
    run(async () => {
      await createLock(seriesId, fromDate, untilDate || null);
      setFromDate("");
      setUntilDate("");
    });
  }

  const status =
    forced ??
    `On ${formatLocalDate(view.date)}: ${AUTOSCALE_MODE_LABELS[view.resolved.mode]}${
      view.resolved.reason === "lock" ? " (date lock)" : ""
    }`;

  return (
    <>
      <LabelRow icon={MoveHorizontal} label="Autoscale">
        <AutoscaleSelect
          value={event.autoscaleMode}
          disabled={pending || Boolean(forced) || locked}
          inheritLabel={view.editsOccurrence ? "Same as series" : undefined}
          onChange={changeMode}
        />
        {forced || view.editsOccurrence ? (
          <span
            className="truncate px-1.5 text-xs text-muted-foreground"
            title={status}
          >
            {forced ?? "this occurrence"}
          </span>
        ) : null}
      </LabelRow>
      <LabelRow icon={Hourglass} label="Buffer">
        <TravelValue
          before={bufferSource.bufferBeforeMinutes}
          after={bufferSource.bufferAfterMinutes}
          disabled={pending || locked}
          onChange={saveBuffers}
        />
      </LabelRow>
      {view.seriesId && !forced && !locked ? (
        <Disclosure
          icon={LockKeyhole}
          title={locksTitle(view.seriesLocks.length)}
        >
          {occurrenceLocked ? null : (
            <Button
              type="button"
              size="sm"
              variant="soft"
              loading={pending}
              onClick={() =>
                run(() =>
                  createLock(view.seriesId as string, view.date, view.date),
                )
              }
            >
              Lock {formatLocalDate(view.date)}
            </Button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              From
              <Input
                type="date"
                aria-label="Lock from"
                value={fromDate}
                onChange={(input) => setFromDate(input.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              Until (optional)
              <Input
                type="date"
                aria-label="Lock until"
                value={untilDate}
                min={fromDate || undefined}
                onChange={(input) => setUntilDate(input.target.value)}
              />
            </label>
          </div>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            loading={pending}
            disabled={!rangeValid}
            onClick={addRange}
          >
            Add lock
          </Button>
          {view.seriesLocks.length > 0 ? (
            <ul className="flex flex-col gap-1" aria-label="Date locks">
              {view.seriesLocks.map((lock) => (
                <li
                  key={lock.id}
                  className="flex items-center justify-between text-sm"
                >
                  <span>{describeLock(lock)}</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    loading={pending}
                    aria-label={`Remove lock ${describeLock(lock)}`}
                    onClick={() => run(() => removeLock(lock.id))}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
        </Disclosure>
      ) : null}
    </>
  );
}

function locksTitle(count: number) {
  if (count === 0) return "Date locks";
  return count === 1 ? "Date locks · 1" : `Date locks · ${count}`;
}
