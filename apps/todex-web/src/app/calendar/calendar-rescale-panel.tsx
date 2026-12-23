"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@repo/ui";

import { Button } from "@components/ui";
import { formatMinuteOfDay } from "@lib/time-format";
import { todexClient } from "@lib/todex-client";
import { useTimeFormat } from "@lib/use-time-format";

import { formatSignedDuration } from "./calendar-day-panel-helpers";
import { useCalendar } from "./calendar-provider";
import {
  applyBlockedReason,
  deficitEndMinute,
  describeChange,
  rescaleWindowStart,
  spaceRowNote,
} from "./calendar-rescale-helpers";
import { formatDuration } from "./time-distribution-helpers";
import { PANEL_ASIDE, PanelHeader } from "./calendar-panel-ui";

/** What a rescale of the rest of the day would change; nothing is written. */
export function CalendarRescalePanel() {
  const {
    state: { rescale, boards },
    actions: { clearRescale, applyRescale, previewRescale },
  } = useCalendar();
  const queryClient = useQueryClient();
  const timeFormat = useTimeFormat();
  const [applying, setApplying] = useState(false);
  if (!rescale) return null;
  const spaceName = (spaceId: string) =>
    boards.find((board) => board.id === spaceId)?.name ?? "Unknown Space";
  const applyBlocked = applyBlockedReason(rescale);
  const fitEnd = deficitEndMinute(rescale);

  /** Saves the later end for the date and previews again. */
  async function extendDay(endMinute: number) {
    if (!rescale) return;
    const saved = await todexClient.calendar.days.update(
      rescale.date,
      { startMinute: rescale.window.start, endMinute },
      rescale.timeZone,
    );
    queryClient.setQueryData(["calendar-day", rescale.date], saved);
    await previewRescale({
      date: rescale.date,
      timeZone: rescale.timeZone,
    }).catch(() => undefined);
  }

  return (
    <aside className={PANEL_ASIDE} aria-label="Rescale preview">
      <PanelHeader
        title={`Rescale ${formatMinuteOfDay(rescaleWindowStart(rescale, new Date()), timeFormat)}–${formatMinuteOfDay(rescale.window.end, timeFormat)}`}
        closeLabel="Close rescale preview"
        onClose={clearRescale}
      />
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
        {rescale.deficit ? (
          <section
            className="rounded-md border border-destructive/40 p-2 text-sm"
            aria-label="Deficit"
          >
            <p className="font-medium text-destructive">
              Doesn&apos;t fit: {formatDuration(rescale.deficit.minutes)} short
            </p>
            <p className="text-xs text-muted-foreground">
              Even with every Space cut to its floor. Move the day&apos;s end,
              lock less or remove something.
            </p>
            <ul className="mt-1 flex flex-col gap-0.5 text-xs">
              {rescale.deficit.bySpace.map((row) => (
                <li key={row.spaceId} className="flex justify-between">
                  <span>{spaceName(row.spaceId)}</span>
                  <span className="tabular-nums">
                    {formatDuration(row.minutes)}
                  </span>
                </li>
              ))}
            </ul>
            {fitEnd !== null ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="mt-2"
                onClick={() => void extendDay(fitEnd)}
              >
                End at {formatMinuteOfDay(fitEnd, timeFormat)} instead
              </Button>
            ) : null}
          </section>
        ) : null}

        <section className="flex flex-col gap-1" aria-label="Changes">
          <h3 className="text-xs text-muted-foreground">Changes</h3>
          {rescale.changes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {rescale.deficit
                ? "None until the day fits."
                : "Nothing to change."}
            </p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {rescale.changes.map((change) => {
                const line = describeChange(change, rescale, timeFormat);
                return (
                  <li key={change.key} className="text-sm">
                    <span className="font-medium">{line.title}</span>
                    <span className="block text-xs text-muted-foreground">
                      {line.detail}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section
          className="flex flex-col gap-1"
          aria-label="Spaces before and after"
        >
          <h3 className="text-xs text-muted-foreground">
            Planned today: before → after
          </h3>
          <ul className="flex flex-col gap-1">
            {rescale.perSpace.map((row) => {
              const delta = row.after - row.before;
              return (
                <li key={row.spaceId} className="text-sm">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate">{spaceName(row.spaceId)}</span>
                    <span className="shrink-0 tabular-nums">
                      {formatDuration(row.before)} → {formatDuration(row.after)}
                      <span
                        className={cn(
                          "ml-1 text-xs",
                          delta < 0
                            ? "text-amber-500"
                            : "text-muted-foreground",
                        )}
                      >
                        {delta === 0
                          ? ""
                          : `${delta > 0 ? "+" : ""}${formatSignedDuration(delta)}`}
                      </span>
                    </span>
                  </div>
                  <span
                    className={cn(
                      "block text-xs",
                      row.after > row.allocated && row.allocated > 0
                        ? "text-amber-500"
                        : "text-muted-foreground",
                    )}
                  >
                    {spaceRowNote(row)}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      <div className="flex flex-col gap-1.5 border-t border-border px-3 py-2">
        {applyBlocked ? (
          <p id="rescale-apply-note" className="text-xs text-muted-foreground">
            {applyBlocked}
          </p>
        ) : null}
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={clearRescale}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            variant="primary"
            loading={applying}
            disabled={applyBlocked !== null}
            title={applyBlocked ?? undefined}
            aria-describedby={applyBlocked ? "rescale-apply-note" : undefined}
            onClick={() => {
              setApplying(true);
              void applyRescale().finally(() => setApplying(false));
            }}
          >
            Apply
          </Button>
        </div>
      </div>
    </aside>
  );
}
