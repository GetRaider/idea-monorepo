"use client";

import { useState } from "react";
import { Button, Input, Label } from "@repo/ui";
import {
  AUTOSCALE_MODES,
  type AutoscaleMode,
  type CalendarEvent,
} from "@repo/api/todex";

import {
  AUTOSCALE_MODE_LABELS,
  describeLock,
  editorAutoscale,
  forcedLockMessage,
  formatLocalDate,
  parseBufferMinutes,
} from "./calendar-autoscale-helpers";
import { deviceTimeZone } from "./calendar-datetime";
import { useCalendar } from "./calendar-provider";

const INHERIT = "inherit";

/** Autoscale mode and date locks for the opened event; saves on each change. */
export function CalendarAutoscaleSection({ event }: { event: CalendarEvent }) {
  const {
    state: { events, locks, occurrence },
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

  function run(action: () => Promise<unknown>) {
    setBusy(true);
    void action()
      .catch(() => undefined)
      .finally(() => setBusy(false));
  }

  function changeMode(value: string) {
    const autoscaleMode = value === INHERIT ? null : (value as AutoscaleMode);
    run(() => updateEvent(event.id, { autoscaleMode, scope: "series" }));
  }

  /** Buffers belong to the series, like the mode. */
  const bufferSource =
    events.find((candidate) => candidate.id === view.seriesId) ?? event;

  function saveBuffer(
    field: "bufferBeforeMinutes" | "bufferAfterMinutes",
    text: string,
  ) {
    const minutes = parseBufferMinutes(text);
    if (minutes === null || minutes === bufferSource[field]) return;
    run(() =>
      updateEvent(bufferSource.id, { [field]: minutes, scope: "series" }),
    );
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

  return (
    <section className="flex flex-col gap-2 rounded-md border border-border p-2">
      <Label className="text-xs text-muted-foreground" htmlFor="autoscale-mode">
        {modeLabel(view.editsOccurrence, view.seriesId)}
      </Label>
      <select
        id="autoscale-mode"
        disabled={busy || Boolean(forced)}
        value={
          event.autoscaleMode ?? (view.editsOccurrence ? INHERIT : "flexible")
        }
        className="h-9 w-full rounded-md border border-border bg-transparent px-2 text-sm"
        onChange={(input) => changeMode(input.target.value)}
      >
        {view.editsOccurrence ? (
          <option value={INHERIT}>Same as series</option>
        ) : null}
        {AUTOSCALE_MODES.map((mode) => (
          <option key={mode} value={mode}>
            {AUTOSCALE_MODE_LABELS[mode]}
          </option>
        ))}
      </select>
      <div className="grid grid-cols-2 gap-2">
        <Label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Travel before (min)
          <Input
            key={`before-${bufferSource.id}-${bufferSource.bufferBeforeMinutes}`}
            inputMode="numeric"
            aria-label="Travel before in minutes"
            defaultValue={String(bufferSource.bufferBeforeMinutes || "")}
            placeholder="0"
            disabled={busy}
            onBlur={(input) =>
              saveBuffer("bufferBeforeMinutes", input.target.value)
            }
          />
        </Label>
        <Label className="flex flex-col gap-1 text-xs text-muted-foreground">
          Travel after (min)
          <Input
            key={`after-${bufferSource.id}-${bufferSource.bufferAfterMinutes}`}
            inputMode="numeric"
            aria-label="Travel after in minutes"
            defaultValue={String(bufferSource.bufferAfterMinutes || "")}
            placeholder="0"
            disabled={busy}
            onBlur={(input) =>
              saveBuffer("bufferAfterMinutes", input.target.value)
            }
          />
        </Label>
      </div>
      <p className="text-xs text-muted-foreground">
        {forced ??
          `On ${formatLocalDate(view.date)}: ${AUTOSCALE_MODE_LABELS[view.resolved.mode]}${
            view.resolved.reason === "lock" ? " (date lock)" : ""
          }`}
      </p>
      {view.seriesId && !forced ? (
        <>
          {occurrenceLocked ? null : (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() =>
                run(() =>
                  createLock(view.seriesId as string, view.date, view.date),
                )
              }
            >
              Lock this occurrence
            </Button>
          )}
          <div className="flex flex-col gap-2">
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              Lock from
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
            disabled={busy || !rangeValid}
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
                    disabled={busy}
                    aria-label={`Remove lock ${describeLock(lock)}`}
                    onClick={() => run(() => removeLock(lock.id))}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

function modeLabel(editsOccurrence: boolean, seriesId: string | null) {
  if (editsOccurrence) return "Autoscale · this occurrence";
  if (seriesId) return "Autoscale · whole series";
  return "Autoscale";
}
