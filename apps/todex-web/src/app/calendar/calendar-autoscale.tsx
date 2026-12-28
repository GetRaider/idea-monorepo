"use client";

import { useState } from "react";
import { Hourglass, LockKeyhole, MoveHorizontal } from "lucide-react";
import type { CalendarEvent } from "@repo/api/todex";

import { Button } from "@components/ui";

import { DatePicker } from "../planning/task-pickers";
import {
  AUTOSCALE_MODE_LABELS,
  describeLock,
  editorAutoscale,
  forcedLockMessage,
  formatLocalDate,
} from "./calendar-autoscale-helpers";
import { deviceTimeZone } from "./calendar-datetime";
import type { EventFields, EventFieldsChange } from "./calendar-event-fields";
import {
  AutoscaleSelect,
  Disclosure,
  LabelRow,
  TravelValue,
} from "./calendar-panel-ui";
import { useCalendar } from "./calendar-provider";

/**
 * Autoscale row of an opened event; expanded, also Buffer and date locks. The
 * first two are saved with the event, a date lock is added or removed at once.
 */
export function CalendarAutoscaleRows({
  event,
  occurrence,
  fields,
  expanded,
  locked,
  onChange,
}: CalendarAutoscaleRowsProps) {
  const {
    state: { events, locks, saving },
    actions: { createLock, removeLock },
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
          value={fields.autoscaleMode}
          disabled={Boolean(forced) || locked}
          inheritLabel={view.editsOccurrence ? "Same as series" : undefined}
          onChange={(autoscaleMode) => onChange({ autoscaleMode })}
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
      {expanded ? (
        <LabelRow icon={Hourglass} label="Buffer">
          <TravelValue
            before={fields.bufferBeforeMinutes}
            after={fields.bufferAfterMinutes}
            disabled={locked}
            onChange={onChange}
          />
        </LabelRow>
      ) : null}
      {expanded && view.seriesId && !forced && !locked ? (
        <Disclosure
          icon={LockKeyhole}
          title={locksTitle(view.seriesLocks.length)}
        >
          {occurrenceLocked ? null : (
            <Button
              type="button"
              size="sm"
              variant="secondary"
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
            <LockDate label="From" value={fromDate} onChange={setFromDate} />
            <LockDate
              label="Until (optional)"
              value={untilDate}
              onChange={setUntilDate}
            />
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

function LockDate({ label, value, onChange }: LockDateProps) {
  return (
    <div className="flex flex-col gap-1 text-xs text-muted-foreground">
      {label}
      <DatePicker
        appearance="plain"
        emptyLabel="Pick a day"
        triggerClassName="h-9 rounded-md border border-border px-3"
        value={value}
        onChange={onChange}
      />
    </div>
  );
}

function locksTitle(count: number) {
  if (count === 0) return "Date locks";
  return count === 1 ? "Date locks · 1" : `Date locks · ${count}`;
}

interface CalendarAutoscaleRowsProps {
  event: CalendarEvent;
  /** Original start of the opened occurrence, when it belongs to a series. */
  occurrence: string | null;
  fields: EventFields;
  expanded: boolean;
  locked: boolean;
  onChange: EventFieldsChange;
}

interface LockDateProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}
