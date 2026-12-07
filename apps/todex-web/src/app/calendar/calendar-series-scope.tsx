"use client";

import { Button, Dialog } from "@repo/ui";

/** Which occurrences of a repeating event an edit applies to. */
export type SeriesScope = "instance" | "following" | "series";

const OPTIONS: { scope: SeriesScope; label: string }[] = [
  { scope: "instance", label: "This event" },
  { scope: "following", label: "This and following events" },
  { scope: "series", label: "All events" },
];

/** Linking one-off tasks: anything past this event makes the task repeat with it. */
const TASK_OPTIONS: { scope: SeriesScope; label: string }[] = [
  { scope: "instance", label: "This event only" },
  { scope: "following", label: "This and following · task repeats" },
  { scope: "series", label: "All upcoming · task repeats" },
];

/** Asks which occurrences a change to a repeating event should touch. */
export function SeriesScopeDialog({
  canSplit,
  taskRepeat,
  onChoose,
}: {
  /** false for series only Google can expand: "This and following" isn't offered. */
  canSplit: boolean;
  /** The change only adds one-off tasks, which can repeat with the event. */
  taskRepeat?: boolean;
  onChoose: (scope: SeriesScope | null) => void;
}) {
  const options = taskRepeat ? TASK_OPTIONS : OPTIONS;
  return (
    <Dialog
      title={taskRepeat ? "Add task to repeating event" : "Edit repeating event"}
      onClose={() => onChoose(null)}
      showCloseButton
      maxWidth={360}
    >
      <div className="flex flex-col gap-2 p-1">
        {options.filter(
          (option) => canSplit || option.scope !== "following",
        ).map((option, index) => (
          <Button
            key={option.scope}
            type="button"
            variant={index === 0 ? "solid" : "outline"}
            autoFocus={index === 0}
            onClick={() => onChoose(option.scope)}
          >
            {option.label}
          </Button>
        ))}
      </div>
    </Dialog>
  );
}

/**
 * The request for an edit made on one occurrence (`originalStart`) of `master`.
 * For all events, new times move the series by the same amount the occurrence
 * moved, so the series keeps its own first date.
 */
export function seriesEditRequest(
  scope: SeriesScope,
  master: SeriesMaster,
  originalStart: string,
  body: EditBody,
) {
  if (scope !== "series") {
    return { eventId: master.id, body: { ...body, scope, originalStart } };
  }
  const occurrenceStart = Date.parse(originalStart);
  const duration = Date.parse(master.end) - Date.parse(master.start);
  const shifted = { ...body };
  if (body.start) {
    shifted.start = new Date(
      Date.parse(master.start) + (Date.parse(body.start) - occurrenceStart),
    ).toISOString();
  }
  if (body.end) {
    shifted.end = new Date(
      Date.parse(master.end) +
        (Date.parse(body.end) - (occurrenceStart + duration)),
    ).toISOString();
  }
  return { eventId: master.id, body: { ...shifted, scope } };
}

export interface SeriesMaster {
  id: string;
  start: string;
  end: string;
}

export type EditBody = { start?: string; end?: string } & Record<
  string,
  unknown
>;
