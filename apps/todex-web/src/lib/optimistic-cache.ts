import { DocType, GoalStatus, TaskPriority } from "@repo/api/todex";
import type {
  CalendarEvent,
  Doc,
  DocSummary,
  Epic,
  EpicDetail,
  GoalDoc,
  ProseDoc,
  UpdateEpicBody,
} from "@repo/api/todex";

export function applyCalendarEvents(
  events: CalendarEvent[],
  eventId: string,
  body: Record<string, unknown>,
): CalendarEvent[] {
  const patch = eventFields(body);
  const originalStart =
    typeof body.originalStart === "string" ? body.originalStart : null;
  const splitsOccurrence =
    (body.scope === "instance" || body.scope === "following") &&
    originalStart != null;
  if (!splitsOccurrence || !originalStart) {
    return events.map((event) =>
      event.id === eventId ? { ...event, ...patch } : event,
    );
  }
  const master = events.find((event) => event.id === eventId);
  if (!master) return events;
  const existing = events.find(
    (event) =>
      event.seriesEventId === master.id &&
      event.originalStart === originalStart,
  );
  const exception: CalendarEvent = {
    ...(existing ?? master),
    ...patch,
    id: existing?.id ?? `optimistic:${master.id}:${originalStart}`,
    seriesEventId: master.id,
    originalStart,
    recurrence: null,
    rawRrule: null,
    cancelled: false,
  };
  if (existing) {
    return events.map((event) =>
      event.id === existing.id ? exception : event,
    );
  }
  return [...events, exception];
}

export function applyCalendarQueryData(
  current: unknown,
  eventId: string,
  body: Record<string, unknown>,
): unknown {
  if (!Array.isArray(current) || !current.every(isCalendarEvent))
    return current;
  return applyCalendarEvents(current, eventId, body);
}

export function applyDocsQueryData(
  current: unknown,
  docId: string,
  change: DocCacheChange,
): unknown {
  if (Array.isArray(current)) {
    if (change.kind === "delete") {
      return current.filter((item) => !isDocSummary(item) || item.id !== docId);
    }
    return current.map((item) =>
      isDocSummary(item) && item.id === docId
        ? applyDocSummary(item, change.patch)
        : item,
    );
  }
  if (change.kind === "delete") return current;
  if (isDoc(current) && current.id === docId) {
    return applyDocDetail(current, change.patch);
  }
  return current;
}

export function applyEpicQueryData(
  current: unknown,
  epicId: string,
  patch: UpdateEpicBody,
): unknown {
  const fields = epicFields(patch);
  if (Array.isArray(current)) {
    return current.map((item) =>
      isEpic(item) && item.id === epicId ? { ...item, ...fields } : item,
    );
  }
  if (isEpicDetail(current) && current.epic.id === epicId) {
    return { ...current, epic: { ...current.epic, ...fields } };
  }
  return current;
}

function eventFields(body: Record<string, unknown>): Partial<CalendarEvent> {
  const patch: Partial<CalendarEvent> = {};
  for (const field of EVENT_FIELDS) {
    if (body[field] !== undefined) {
      patch[field] = body[field] as never;
    }
  }
  return patch;
}

function applyDocSummary(
  summary: DocSummary,
  patch: DocCachePatch,
): DocSummary {
  const goal = goalBodyFields(patch.body);
  return {
    ...summary,
    ...(patch.title !== undefined ? { title: patch.title } : {}),
    ...(patch.spaceId !== undefined ? { spaceId: patch.spaceId } : {}),
    ...(patch.folderId !== undefined ? { folderId: patch.folderId } : {}),
    ...(goal.status !== undefined ? { goalStatus: goal.status } : {}),
    ...(goal.priority !== undefined ? { goalPriority: goal.priority } : {}),
    ...(goal.deadline !== undefined ? { goalDeadline: goal.deadline } : {}),
    ...(goal.year !== undefined ? { goalYear: goal.year } : {}),
    ...(goal.quarter !== undefined ? { goalQuarter: goal.quarter } : {}),
  };
}

function applyDocDetail(doc: Doc, patch: DocCachePatch): Doc {
  const placed = {
    ...doc,
    ...(patch.title !== undefined ? { title: patch.title } : {}),
    ...(patch.spaceId !== undefined ? { spaceId: patch.spaceId } : {}),
    ...(patch.folderId !== undefined ? { folderId: patch.folderId } : {}),
  };
  if (placed.type === DocType.GOAL && patch.linkedTaskIds) {
    placed.linkedTaskIds = patch.linkedTaskIds;
  }
  if (!isRecord(patch.body)) return placed;
  if (placed.type === DocType.COMMON && "content" in patch.body) {
    return {
      ...placed,
      body: { content: patch.body.content as ProseDoc },
    };
  }
  if (placed.type === DocType.GOAL) {
    return {
      ...placed,
      body: { ...placed.body, ...goalBodyPatch(patch.body) },
    };
  }
  return placed;
}

function goalBodyFields(
  body: unknown,
): Partial<
  Pick<GoalDoc["body"], "status" | "priority" | "deadline" | "year" | "quarter">
> {
  if (!isRecord(body)) return {};
  const { deadline, year, quarter } = body;
  const status = Object.values(GoalStatus).find((item) => item === body.status);
  const priority = Object.values(TaskPriority).find(
    (item) => item === body.priority,
  );
  return {
    ...(status ? { status } : {}),
    ...(priority ? { priority } : {}),
    ...(typeof deadline === "string" || deadline === null ? { deadline } : {}),
    ...(typeof year === "number" || year === null ? { year } : {}),
    ...(typeof quarter === "number" || quarter === null ? { quarter } : {}),
  };
}

function goalBodyPatch(
  body: Record<string, unknown>,
): Partial<GoalDoc["body"]> {
  return {
    ...("why" in body ? { why: body.why as ProseDoc } : {}),
    ...("successCriteria" in body
      ? {
          successCriteria:
            body.successCriteria as GoalDoc["body"]["successCriteria"],
        }
      : {}),
    ...("preconditions" in body
      ? {
          preconditions: body.preconditions as GoalDoc["body"]["preconditions"],
        }
      : {}),
    ...("status" in body
      ? { status: body.status as GoalDoc["body"]["status"] }
      : {}),
    ...("priority" in body
      ? { priority: body.priority as GoalDoc["body"]["priority"] }
      : {}),
    ...("deadline" in body
      ? { deadline: body.deadline as GoalDoc["body"]["deadline"] }
      : {}),
    ...("year" in body ? { year: body.year as number | null } : {}),
    ...("quarter" in body ? { quarter: body.quarter as number | null } : {}),
  };
}

function epicFields(patch: UpdateEpicBody): Partial<Epic> {
  return {
    ...(patch.name !== undefined ? { name: patch.name } : {}),
    ...(patch.description !== undefined
      ? { description: patch.description }
      : {}),
    ...(patch.status !== undefined ? { status: patch.status } : {}),
    ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
    ...(patch.sectionId !== undefined ? { sectionId: patch.sectionId } : {}),
  };
}

function isCalendarEvent(value: unknown): value is CalendarEvent {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.start === "string" &&
    typeof value.end === "string" &&
    "organizerSelf" in value
  );
}

function isDocSummary(value: unknown): value is DocSummary {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.docKey === "string" &&
    !("body" in value)
  );
}

function isDoc(value: unknown): value is Doc {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    (value.type === DocType.COMMON || value.type === DocType.GOAL) &&
    isRecord(value.body)
  );
}

function isEpic(value: unknown): value is Epic {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    isRecord(value.progress) &&
    !("epic" in value)
  );
}

function isEpicDetail(value: unknown): value is EpicDetail {
  return isRecord(value) && isEpic(value.epic) && Array.isArray(value.tasks);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

const EVENT_FIELDS = [
  "title",
  "start",
  "end",
  "allDay",
  "timeZone",
  "description",
  "taskScope",
  "participants",
  "rsvpStatus",
  "spaceId",
  "autoscaleMode",
  "bufferBeforeMinutes",
  "bufferAfterMinutes",
  "recurrence",
] as const;

export interface DocCachePatch {
  title?: string;
  spaceId?: string;
  folderId?: string | null;
  body?: unknown;
  linkedTaskIds?: string[];
}

export type DocCacheChange =
  { kind: "update"; patch: DocCachePatch } | { kind: "delete" };
