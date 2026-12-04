import {
  formatWallDate,
  resolveAutoscaleMode,
  type AutoscaleLock,
  type AutoscaleMode,
  type CalendarEvent,
  type ResolvedAutoscaleMode,
} from "@repo/api/todex";

/**
 * What the event panel shows about autoscale: the mode this occurrence gets,
 * the series it belongs to and that series' locks.
 */
export function editorAutoscale(input: {
  event: CalendarEvent;
  events: CalendarEvent[];
  /** Original start of the opened occurrence of a series, if one is open. */
  occurrence: string | null;
  locks: AutoscaleLock[];
  timeZone: string;
}): EditorAutoscale {
  const { event, events, occurrence, locks, timeZone } = input;
  const master = event.seriesEventId
    ? (events.find((item) => item.id === event.seriesEventId) ?? null)
    : null;
  const repeats = Boolean(event.recurrence || event.rawRrule);
  const seriesId = event.seriesEventId ?? (repeats ? event.id : null);
  const date = formatWallDate(
    new Date(occurrence ?? event.originalStart ?? event.start),
    timeZone,
  );
  const seriesLocks = seriesId
    ? locks.filter((lock) => lock.eventId === seriesId)
    : [];
  return {
    seriesId,
    date,
    seriesLocks,
    resolved: resolveAutoscaleMode({
      event,
      master: event.seriesEventId
        ? { autoscaleMode: master?.autoscaleMode ?? null }
        : null,
      date,
      locks: seriesLocks,
    }),
    editsOccurrence: event.seriesEventId !== null,
  };
}

export function describeLock(
  lock: Pick<AutoscaleLock, "fromDate" | "untilDate">,
) {
  const from = formatLocalDate(lock.fromDate);
  if (lock.untilDate === null) return `From ${from}`;
  if (lock.untilDate === lock.fromDate) return from;
  return `${from} – ${formatLocalDate(lock.untilDate)}`;
}

export function forcedLockMessage(reason: ResolvedAutoscaleMode["reason"]) {
  if (reason === "no_space")
    return "Locked: events without a Space never move.";
  if (reason === "organizer")
    return "Locked: someone else organizes this event.";
  return null;
}

export const AUTOSCALE_MODE_LABELS: Record<AutoscaleMode, string> = {
  flexible: "Flexible",
  fixed_length: "Fixed length",
  locked: "Locked",
};

export function formatLocalDate(date: string) {
  return new Date(`${date}T00:00:00.000Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}


/** Travel minutes typed in the editor: empty is 0; whole minutes up to 4 hours. */
export function parseBufferMinutes(text: string) {
  const trimmed = text.trim();
  if (trimmed === "") return 0;
  if (!/^\d+$/.test(trimmed)) return null;
  const minutes = Number(trimmed);
  return minutes <= 240 ? minutes : null;
}

export interface EditorAutoscale {
  /** The series master's id; null for a one-off event. */
  seriesId: string | null;
  /** Local date of the occurrence, `YYYY-MM-DD`. */
  date: string;
  seriesLocks: AutoscaleLock[];
  resolved: ResolvedAutoscaleMode;
  /** True when the panel edits one changed occurrence, not a whole event. */
  editsOccurrence: boolean;
}
