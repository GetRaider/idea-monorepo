import { httpClient } from "@repo/api/helpers";
import {
  findMeetingUrl,
  formatGoogleEventDescription,
  formatOccurrenceLocalKey,
  formatWallDate,
  formatWallDateTime,
  parseGoogleEventDescription,
  recurrenceToRrule,
  rruleToRecurrence,
  wallTimeToUtc,
  type AutoscaleMode,
  type GoogleScopeTask,
  type SpaceColor,
  type CalendarEvent,
  type CalendarRsvpStatus,
  type TaskRecurrence,
} from "@repo/api/todex";

const GOOGLE_CALENDAR = "https://www.googleapis.com/calendar/v3";

export async function googleCalendarRequest<T>(input: {
  method: "get" | "post" | "patch" | "put" | "delete";
  accessToken: string;
  path: string;
  query?: Record<string, string>;
  body?: unknown;
  etag?: string | null;
}): Promise<{ status: number; data: T; etag: string | null }> {
  const url = new URL(`${GOOGLE_CALENDAR}${input.path}`);
  for (const [key, value] of Object.entries(input.query ?? {})) {
    url.searchParams.set(key, value);
  }
  const headers: Record<string, string> = {
    Authorization: `Bearer ${input.accessToken}`,
    Accept: "application/json",
  };
  if (input.body !== undefined) headers["Content-Type"] = "application/json";
  if (input.etag) headers["If-Match"] = input.etag;
  const response = await httpClient[input.method]<T>({
    url: url.toString(),
    headers,
    body: input.body,
  });
  const headerEtag = headerValue(response.headers, "etag");
  return { status: response.status, data: response.data, etag: headerEtag };
}

export function googleEventBody(
  event: CalendarEvent,
  scopeTasks: GoogleScopeTask[],
  selfEmail: string,
  details: string[] = [],
  /** Null puts back the calendar's own color; undefined leaves the color alone. */
  colorId?: string | null,
): Record<string, unknown> {
  const description = formatGoogleEventDescription({
    details,
    tasks: scopeTasks,
    description: event.description,
  });
  const when = event.allDay
    ? {
        start: { date: formatWallDate(new Date(event.start), event.timeZone) },
        end: { date: formatWallDate(new Date(event.end), event.timeZone) },
      }
    : {
        start: {
          dateTime: formatWallDateTime(new Date(event.start), event.timeZone),
          timeZone: event.timeZone,
        },
        end: {
          dateTime: formatWallDateTime(new Date(event.end), event.timeZone),
          timeZone: event.timeZone,
        },
      };
  const recurrence = googleRecurrence(event);
  const attendees = googleAttendees(event, selfEmail);
  return {
    summary: event.title,
    description,
    colorId,
    ...when,
    ...(recurrence ? { recurrence } : {}),
    attendees,
    extendedProperties: {
      private: {
        todexEventId: event.seriesEventId ?? event.id,
        todexTaskIds: event.taskScope.join(","),
      },
    },
  };
}

/**
 * Scope rows for the Google description. One description covers every
 * occurrence of a repeating event, so a repeating task's status (each day has
 * its own task) is left out there instead of showing one day's for all.
 */
export function googleScopeTasks(
  tasks: {
    summary: string;
    status: string;
    priority: string;
    estimation: number | null;
    recurrence: unknown;
  }[],
  eventRepeats: boolean,
): GoogleScopeTask[] {
  return tasks.map(({ recurrence, status, ...task }) =>
    eventRepeats && recurrence ? task : { ...task, status },
  );
}

/** Todex-only props shown read-only at the top of the Google description. */
export function googleEventDetails(
  event: Pick<
    CalendarEvent,
    | "rsvpStatus"
    | "autoscaleMode"
    | "bufferBeforeMinutes"
    | "bufferAfterMinutes"
  >,
  spaceName: string | null,
): string[] {
  const buffers = [
    event.bufferBeforeMinutes > 0
      ? `${minutesLabel(event.bufferBeforeMinutes)} before`
      : null,
    event.bufferAfterMinutes > 0
      ? `${minutesLabel(event.bufferAfterMinutes)} after`
      : null,
  ].filter((part): part is string => part != null);
  return [
    ...(spaceName ? [`Space: ${spaceName}`] : []),
    `Going: ${RSVP_LABEL[event.rsvpStatus ?? "yes"]}`,
    `Autoscale: ${AUTOSCALE_LABEL[event.autoscaleMode ?? "flexible"]}`,
    ...(buffers.length > 0 ? [`Buffer: ${buffers.join(" · ")}`] : []),
  ];
}

/** Google events take only its own 11 colors, so each Space color has its closest one. */
export function googleColorId(spaceColor: string): string | undefined {
  return GOOGLE_COLOR_ID[spaceColor as SpaceColor];
}

const GOOGLE_COLOR_ID: Record<SpaceColor, string> = {
  "#B8A4D1": "3", // Grape
  "#AD8570": "6", // Tangerine
  "#93B7CC": "7", // Peacock
  "#A1B6A1": "2", // Sage
  "#C9A2AD": "4", // Flamingo
  "#CEBD8C": "5", // Banana
  "#8FBAB5": "10", // Basil
  "#A5A9B0": "8", // Graphite
};

const RSVP_LABEL: Record<CalendarRsvpStatus, string> = {
  yes: "Yes",
  no: "No",
  maybe: "Maybe",
};

const AUTOSCALE_LABEL: Record<AutoscaleMode, string> = {
  locked: "Locked",
  fixed_length: "Fixed length",
  flexible: "Flexible",
};

function minutesLabel(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

export function googleInstanceId(
  masterGoogleId: string,
  originalStart: Date,
  allDay: boolean,
  timeZone: string,
): string {
  if (allDay) {
    return `${masterGoogleId}_${formatWallDate(originalStart, timeZone).replace(/-/g, "")}`;
  }
  const stamp = originalStart
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
  return `${masterGoogleId}_${stamp}`;
}

export function readGoogleEvent(
  item: GoogleCalendarApiEvent,
): GoogleEventDraft | null {
  if (!item.id || !item.start) return null;
  const timeZone =
    item.start.timeZone ||
    item.end?.timeZone ||
    item.originalStartTime?.timeZone ||
    "UTC";
  const start = readGoogleEndpoint(item.start, timeZone);
  const end = item.end ? readGoogleEndpoint(item.end, timeZone) : null;
  if (!start || !end || end.getTime() <= start.getTime()) return null;
  const parsedDescription = parseGoogleEventDescription(item.description ?? "");
  const recurrence = item.recurrence?.filter((rule) =>
    rule.startsWith("RRULE:"),
  );
  const parsedRule = rruleToRecurrence(recurrence, timeZone);
  const rawRrule =
    recurrence && recurrence.length > 0 && !parsedRule
      ? (recurrence[0] ?? null)
      : null;
  const self = item.attendees?.find((attendee) => attendee.self);
  const original = item.originalStartTime
    ? readGoogleEndpoint(item.originalStartTime, timeZone)
    : null;
  return {
    googleEventId: item.id,
    cancelled: item.status === "cancelled",
    title: item.summary?.trim() || "(No title)",
    start,
    end,
    allDay: Boolean(item.start.date),
    timeZone,
    recurrence: parsedRule,
    rawRrule,
    description: parsedDescription.description,
    scopeLines: parsedDescription.scopeLines,
    taskIds: (item.extendedProperties?.private?.todexTaskIds ?? "")
      .split(",")
      .map((id) => id.trim())
      .filter((id) => id.length > 0),
    todexEventId: item.extendedProperties?.private?.todexEventId ?? null,
    participants: (item.attendees ?? [])
      .filter((attendee) => attendee.email && !attendee.self)
      .map((attendee) => attendee.email as string),
    rsvpStatus: readRsvp(self?.responseStatus),
    organizerSelf: item.organizer?.self !== false,
    recurringEventId: item.recurringEventId ?? null,
    originalStart: original,
    etag: item.etag ?? null,
    updated: item.updated ? new Date(item.updated) : new Date(),
    meetingUrl: readMeetingUrl(item),
  };
}

/** Google's own Meet link, else a video entry point, else a link in the location. */
function readMeetingUrl(item: GoogleCalendarApiEvent): string | null {
  const video = item.conferenceData?.entryPoints?.find(
    (entry) => entry.entryPointType === "video" && entry.uri,
  );
  return item.hangoutLink || video?.uri || findMeetingUrl(item.location);
}

function googleRecurrence(event: CalendarEvent): string[] | undefined {
  if (event.seriesEventId) return undefined;
  if (event.recurrence) return [recurrenceToRrule(event.recurrence)];
  if (!event.rawRrule) return undefined;
  return [
    event.rawRrule.startsWith("RRULE:")
      ? event.rawRrule
      : `RRULE:${event.rawRrule}`,
  ];
}

function googleAttendees(
  event: CalendarEvent,
  selfEmail: string,
): Array<{ email: string; self?: boolean; responseStatus: string }> {
  // Our own events count as accepted until we answer otherwise.
  const responseStatus = toGoogleRsvp(event.rsvpStatus ?? "yes");
  const attendees: Array<{
    email: string;
    self?: boolean;
    responseStatus: string;
  }> = [{ email: selfEmail, self: true, responseStatus }];
  for (const email of event.participants) {
    if (email.toLowerCase() === selfEmail.toLowerCase()) continue;
    attendees.push({ email, responseStatus: "needsAction" });
  }
  return attendees;
}

export function toGoogleRsvp(status: CalendarRsvpStatus | null): string {
  if (status === "yes") return "accepted";
  if (status === "no") return "declined";
  if (status === "maybe") return "tentative";
  return "needsAction";
}

function readRsvp(status: string | undefined): CalendarRsvpStatus | null {
  if (status === "accepted") return "yes";
  if (status === "declined") return "no";
  if (status === "tentative") return "maybe";
  return null;
}

/** A slot from midnight to midnight has no time, so Google shows it all day. */
export function googleTaskTimes(slot: TaskSlotTimes, timeZone: string) {
  const [start, end] = [slot.startAt, slot.endAt].map((instant) =>
    formatOccurrenceLocalKey(instant, timeZone).slice(0, 16).split("T"),
  );
  // A patch keeps the other kind of time unless it is cleared.
  return start?.[1] === "00:00" && end?.[1] === "00:00"
    ? {
        start: { date: start[0], dateTime: null },
        end: { date: end[0], dateTime: null },
      }
    : {
        start: { dateTime: slot.startAt.toISOString(), date: null },
        end: { dateTime: slot.endAt.toISOString(), date: null },
      };
}

/** Where a task mirror stands in Google, and where Todex last put it. */
export function readTaskMirror(
  item: GoogleCalendarApiEvent,
  timeZone: string,
): TaskMirror | null {
  const times = googleEventTimes(item, timeZone);
  const saved = item.extendedProperties?.private;
  if (!item.id || !saved?.todexTaskId || !times) return null;
  return {
    id: item.id,
    taskId: saved.todexTaskId,
    slotId: saved.todexSlotId ?? null,
    ...times,
    pushed:
      saved.todexStart && saved.todexEnd
        ? {
            startAt: new Date(saved.todexStart),
            endAt: new Date(saved.todexEnd),
          }
        : null,
    updated: item.updated ? new Date(item.updated) : new Date(),
  };
}

export function googleEventTimes(
  item: GoogleCalendarApiEvent,
  timeZone: string,
): TaskSlotTimes | null {
  const startAt = item.start && readGoogleEndpoint(item.start, timeZone);
  const endAt = item.end && readGoogleEndpoint(item.end, timeZone);
  return startAt && endAt ? { startAt, endAt } : null;
}

export function sameTimes(left: TaskSlotTimes, right: TaskSlotTimes) {
  return (
    left.startAt.getTime() === right.startAt.getTime() &&
    left.endAt.getTime() === right.endAt.getTime()
  );
}

function readGoogleEndpoint(
  endpoint: GoogleCalendarEndpoint,
  timeZone: string,
): Date | null {
  if (endpoint.dateTime) {
    const parsed = new Date(endpoint.dateTime);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (!endpoint.date) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(endpoint.date);
  if (!match) return null;
  return wallTimeToUtc({
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    timeZone: endpoint.timeZone || timeZone,
  });
}

function headerValue(headers: unknown, name: string): string | null {
  if (!headers || typeof headers !== "object") return null;
  const record = headers as Record<string, unknown>;
  const value = record[name] ?? record[name.toLowerCase()];
  return typeof value === "string" ? value : null;
}

export interface GoogleCalendarApiEvent {
  id?: string;
  etag?: string;
  status?: string;
  summary?: string;
  description?: string;
  updated?: string;
  start?: GoogleCalendarEndpoint;
  end?: GoogleCalendarEndpoint;
  recurrence?: string[];
  recurringEventId?: string;
  originalStartTime?: GoogleCalendarEndpoint;
  organizer?: { self?: boolean; email?: string };
  attendees?: Array<{
    email?: string;
    self?: boolean;
    responseStatus?: string;
  }>;
  extendedProperties?: { private?: Record<string, string> };
  location?: string;
  hangoutLink?: string;
  conferenceData?: {
    entryPoints?: Array<{ entryPointType?: string; uri?: string }>;
  };
}

export interface GoogleEventDraft {
  googleEventId: string;
  cancelled: boolean;
  title: string;
  start: Date;
  end: Date;
  allDay: boolean;
  timeZone: string;
  recurrence: TaskRecurrence | null;
  rawRrule: string | null;
  description: string;
  scopeLines: string[];
  taskIds: string[];
  todexEventId: string | null;
  participants: string[];
  rsvpStatus: CalendarRsvpStatus | null;
  organizerSelf: boolean;
  recurringEventId: string | null;
  originalStart: Date | null;
  etag: string | null;
  updated: Date;
  meetingUrl: string | null;
}

export interface TaskSlotTimes {
  startAt: Date;
  endAt: Date;
}

export interface TaskMirror extends TaskSlotTimes {
  id: string;
  taskId: string;
  slotId: string | null;
  /** Null on mirrors written before the times were kept. */
  pushed: TaskSlotTimes | null;
  updated: Date;
}

interface GoogleCalendarEndpoint {
  date?: string;
  dateTime?: string;
  timeZone?: string;
}
